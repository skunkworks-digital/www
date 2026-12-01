import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../src/pages/api/send-email';

const { createTransport, sendMail } = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

// These tests must never open a connection or send real email.
vi.mock('nodemailer', () => ({ default: { createTransport } }));

const validForm = {
  name: 'Test Client',
  email: 'client@example.test',
  company: 'Example Company',
  message: 'Please contact me about training.\nThank you.',
};

function recordResponse() {
  const response = { status: vi.fn(), json: vi.fn() };
  response.status.mockReturnValue(response);
  return response;
}

beforeEach(() => {
  createTransport.mockReset().mockReturnValue({ sendMail });
  sendMail.mockReset().mockResolvedValue({ messageId: 'test-message' });
  vi.stubEnv('EMAIL_USER', 'sender@example.test');
  vi.stubEnv('EMAIL_PASSWORD', 'test-only-password');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('contact email handler', () => {
  it('rejects unsupported methods without creating a mail transport', async () => {
    const response = recordResponse();
    await handler({ method: 'GET', body: validForm }, response);
    expect(response.status).toHaveBeenCalledWith(405);
    expect(response.json).toHaveBeenCalledWith({ success: false, message: 'Method not allowed' });
    expect(createTransport).not.toHaveBeenCalled();
  });

  it.each([undefined, null, [], 'invalid', 42])('rejects malformed request body %j', async body => {
    const response = recordResponse();
    await handler({ method: 'POST', body }, response);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(createTransport).not.toHaveBeenCalled();
  });

  it.each(['name', 'email', 'company', 'message'])('requires a nonblank %s', async field => {
    const response = recordResponse();
    await handler({ method: 'POST', body: { ...validForm, [field]: '   ' } }, response);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith({ success: false, message: 'Missing required fields' });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it.each([
    { name: { path: '/etc/passwd' } },
    { email: ['client@example.test'] },
    { company: false },
    { message: { href: 'https://example.test/private' } },
    { phone: 1234567 },
    { service: ['Training'] },
    { message: 'x'.repeat(10001) },
    { name: 'Client\r\nBcc: other@example.test' },
  ])('rejects unsafe fields %j before contacting SMTP', async unsafeFields => {
    const response = recordResponse();
    await handler({ method: 'POST', body: { ...validForm, ...unsafeFields } }, response);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(createTransport).not.toHaveBeenCalled();
  });

  it.each([
    'not-an-email',
    'client@example.test,other@example.test',
    'Client<client@example.test>',
    'client@example.test\r\nBcc: other@example.test',
    'group:client@example.test;',
    'client(comment)@example.test',
    'client\uD800@example.test',
  ])('rejects address or header injection: %s', async email => {
    const response = recordResponse();
    await handler({ method: 'POST', body: { ...validForm, email } }, response);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('sends a valid submission using verified STARTTLS and the existing recipient', async () => {
    const response = recordResponse();
    const result: Promise<void> = handler({ method: 'POST', body: validForm }, response);
    await result;
    expect(createTransport).toHaveBeenCalledWith({
      host: 'mail.skunkworksdigital.co.za',
      port: 587,
      secure: false,
      auth: { user: 'sender@example.test', pass: 'test-only-password' },
      requireTLS: true,
      tls: { rejectUnauthorized: true },
    });
    expect(sendMail).toHaveBeenCalledOnce();
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: '"SkunkWorks Website Form" <sender@example.test>',
      to: 'info@skunkworksdigital.co.za',
      replyTo: 'client@example.test',
      subject: 'New Contact Form Submission from Test Client',
      text: expect.stringContaining(validForm.message),
    }));
    expect(sendMail.mock.calls[0][0].html).toContain('Not provided');
    expect(sendMail.mock.calls[0][0].html).toContain('Not specified');
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      success: true,
      message: 'Your message has been sent successfully!',
    });
  });

  it('encodes mailbox special characters without introducing mailto parameters or HTML', async () => {
    const response = recordResponse();
    const email = "sales+o'neal?subject=Offer&bcc=other@example.test";
    await handler({ method: 'POST', body: { ...validForm, email } }, response);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.replyTo).toBe(email);
    expect(mail.html).toContain('href="mailto:sales%2Bo\'neal%3Fsubject%3DOffer%26bcc%3Dother%40example.test"');
    expect(mail.html).toContain('sales+o&#39;neal?subject=Offer&amp;bcc=other@example.test</a>');
    expect(mail.html).not.toContain('href="mailto:sales+');
    expect(response.status).toHaveBeenCalledWith(200);
  });

  it('escapes untrusted HTML while retaining plain text content', async () => {
    const response = recordResponse();
    const body = {
      ...validForm,
      name: '<img src=x onerror=alert(1)>',
      company: 'Company & "Partners"',
      phone: '<strong>123</strong>',
      service: "Owner's <script>alert(1)</script>",
      message: '<a href="https://example.test">Click me</a>\nNext line',
    };
    await handler({ method: 'POST', body }, response);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(mail.html).toContain('Company &amp; &quot;Partners&quot;');
    expect(mail.html).toContain('&lt;strong&gt;123&lt;/strong&gt;');
    expect(mail.html).toContain('Owner&#39;s &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(mail.html).toContain('&lt;a href=&quot;https://example.test&quot;&gt;Click me&lt;/a&gt;');
    expect(mail.html).not.toContain('<script>');
    expect(mail.text).toContain(body.message);
    expect(response.status).toHaveBeenCalledWith(200);
  });

  it('returns the existing generic error without disclosing SMTP details', async () => {
    const response = recordResponse();
    const logger = vi.spyOn(console, 'error').mockImplementation(() => {});
    sendMail.mockRejectedValue(new Error('SMTP error containing sensitive connection details'));
    await handler({ method: 'POST', body: validForm }, response);
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      message: 'There was an error sending your message. Please try again later.',
    });
    expect(logger).toHaveBeenCalledWith('Error sending contact email');
  });

  it('handles mail transport construction failures', async () => {
    const response = recordResponse();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    createTransport.mockImplementation(() => { throw new Error('Invalid transport configuration'); });
    await handler({ method: 'POST', body: validForm }, response);
    expect(response.status).toHaveBeenCalledWith(500);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
