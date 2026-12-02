import nodemailer from 'nodemailer';

type FormData = {
  name: string;
  email: string;
  phone: string;
  company: string;
  service: string;
  message: string;
};

// A server adapter must supply this contract; Vite does not create API routes.
type ContactRequest = {
  method?: string;
  body?: unknown;
};

type ContactResponse = {
  status: (code: number) => ContactResponse;
  json: (body: { success: boolean; message: string }) => void;
};

const fieldLimits = {
  name: 200,
  email: 254,
  phone: 50,
  company: 200,
  service: 200,
  message: 10000,
} satisfies Record<keyof FormData, number>;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!);
}

export default async function handler(
  req: ContactRequest,
  res: ContactResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ success: false, message: 'Invalid form fields' });
  }

  const body = req.body as Record<string, unknown>;
  const requiredFields = ['name', 'email', 'company', 'message'] as const;
  if (requiredFields.some(field => body[field] === undefined || body[field] === '')) {
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  }

  // Validate every field before constructing mail headers or HTML content.
  const values = {} as FormData;
  for (const field of Object.keys(fieldLimits) as (keyof FormData)[]) {
    const value = body[field] ?? (field === 'phone' || field === 'service' ? '' : null);
    if (typeof value !== 'string' || value.length > fieldLimits[field]) {
      return res.status(400).json({ success: false, message: 'Invalid form fields' });
    }
    values[field] = value.trim();
    if (field !== 'message' && [...value].some(character => {
      const code = character.charCodeAt(0);
      return code < 32 || code === 127;
    })) {
      return res.status(400).json({ success: false, message: 'Invalid form fields' });
    }
  }

  if (requiredFields.some(field => !values[field])) {
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  }

  const { name, email, phone, company, service, message } = values;
  // Accept one bare mailbox, never a display name or an address list.
  const mailboxDelimiters = ['<', '>', '(', ')', '[', ']', ':', ';', ',', '"', '\\'];
  // Isolated UTF-16 surrogates cannot be encoded in the mailto URL.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      mailboxDelimiters.some(character => email.includes(character)) ||
      /[\uD800-\uDFFF]/u.test(email)) {
    return res.status(400).json({ success: false, message: 'Invalid email format' });
  }

  const html = {
    name: escapeHtml(name),
    email: escapeHtml(email),
    phone: escapeHtml(phone || 'Not provided'),
    company: escapeHtml(company),
    service: escapeHtml(service || 'Not specified'),
    message: escapeHtml(message),
  };

  // Email content
  const mailOptions = {
    from: `"SkunkWorks Website Form" <${process.env.EMAIL_USER}>`,
    to: 'info@skunkworksdigital.co.za',
    replyTo: email,
    subject: `New Contact Form Submission from ${name}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2d3748;">New Contact Form Submission</h1>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Name:</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${html.name}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Email:</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">
              <a href="mailto:${encodeURIComponent(email)}">${html.email}</a>
            </td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Phone:</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${html.phone}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Company:</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${html.company}</td>
          </tr>
          <tr>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0; font-weight: bold;">Service:</td>
            <td style="padding: 8px; border-bottom: 1px solid #e2e8f0;">${html.service}</td>
          </tr>
          <tr>
            <td colspan="2" style="padding: 8px; font-weight: bold;">Message:</td>
          </tr>
          <tr>
            <td colspan="2" style="padding: 8px; border-top: 1px solid #e2e8f0;">
              <p style="white-space: pre-line;">${html.message}</p>
            </td>
          </tr>
        </table>
        <p style="margin-top: 20px; color: #718096;">
          This message was sent from the contact form on the SkunkWorks Digital website.
        </p>
      </div>
    `,
    text: `New Contact Form Submission\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone || 'Not provided'}\nCompany: ${company}\nService: ${service || 'Not specified'}\n\nMessage:\n${message}`
  };

  try {
    const transporter = nodemailer.createTransport({
      host: 'mail.skunkworksdigital.co.za',
      port: 587,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
      requireTLS: true,
      tls: { rejectUnauthorized: true },
    });
    await transporter.sendMail(mailOptions);
    return res.status(200).json({ 
      success: true, 
      message: 'Your message has been sent successfully!' 
    });
  } catch {
    // SMTP errors can contain server details or credentials.
    console.error('Error sending contact email');
    return res.status(500).json({ 
      success: false, 
      message: 'There was an error sending your message. Please try again later.' 
    });
  }
}
