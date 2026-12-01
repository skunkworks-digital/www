# Skunkworks Digital website

The existing React and TypeScript website uses Vite, React Router and Tailwind CSS 3.

## Development

Use Node.js **24.22.3** (the version in `.nvmrc`) and npm **11.19.1**. With a compatible Node version manager, run `nvm use` before installing dependencies.

```sh
npm ci
npm run dev
```

## Validation

Run the same checks as the read-only GitHub Actions workflow:

```sh
npm ci
npm audit --audit-level=high
npm run lint
npm run typecheck
npm test
npm run build
```

Lint treats warnings as failures. Type checking covers application code, Vite tooling and tests. Tests cover public route rendering/navigation, theme persistence, case-study interactions, contact email validation and lockfile consistency. Email tests mock the transport and do not send email.

`npm run preview` serves the production build locally. Building and validation do not deploy the website. Production hosting must provide an SPA fallback for the existing client routes: `/`, `/case-studies`, `/process` and `/go-to-market`.

The validation workflow uploads the audit JSON, dependency tree and check logs as a `validation-<commit>` artifact, retained for 14 days.

## Dependency maintenance

Commit `package.json` and the npm-generated `package-lock.json` together. Do not use `--force` or `--legacy-peer-deps` to bypass compatibility errors. Keep Tailwind on version 3 until a separate styling migration is planned. The esbuild install script is approved for the exact locked version in `allowScripts`; review that entry when upgrading esbuild.

See [the security baseline findings](docs/security-baseline.md) for the dependency decisions and the nine Dependabot PRs reviewed.

## Existing integration boundaries

`src/pages/api/send-email.ts` is a server-adapter handler, not an automatically hosted Vite API route. The frontend posts to `/api/contact`; hosting must explicitly connect that route to its backend. `EMAIL_USER` and `EMAIL_PASSWORD` belong only in the server environment and must never use the public `VITE_` prefix. The handler requires STARTTLS with certificate verification. No live SMTP test is included in CI.

The former scheduled projects publisher referred to a missing `update-projects` script. Its schedule is paused. The manual **Projects sync readiness** workflow deliberately fails until a generator is implemented; it neither writes repository content nor publishes anything. Implementing that integration is a separate change.
