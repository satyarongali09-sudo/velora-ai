# Velora

Velora is a personal operating system built with Next.js and Supabase.

## Running the Project Locally

### Prerequisites

- Node.js 22 or later
- npm 10 or later
- A Supabase project configured for the environment variables below

### Start the app

1. Install dependencies (needed after cloning the project or when dependencies change):

   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example` and provide your Supabase project values.

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

The terminal running `npm run dev` must remain open while using the local app. It is independent of Codex and can be started from any terminal in this project folder.

### If port 3000 is busy

Either stop the other process using port 3000, or start Velora on another port:

```bash
npm run dev -- --port 3001
```

Then open [http://localhost:3001](http://localhost:3001). When using local OAuth on a different port, add the matching callback URL in Supabase and update `APP_URL` in `.env.local` for that session.

### Stop and restart

- Stop the local server with `Ctrl+C` in the terminal where it is running.
- To resume later, return to this project folder and run `npm run dev` again.
- `npm install` only needs to be repeated after a fresh clone or when `package.json` changes.

### Environment variables

Keep these values in `.env.local`; do not commit that file.

| Variable                               | Required             | Purpose                                                                                             |
| -------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Yes                  | Supabase project URL used by browser and server clients.                                            |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes                  | Supabase publishable key. This is safe to expose to the browser when Row Level Security is enabled. |
| `APP_URL`                              | Yes                  | Local application origin, normally `http://localhost:3000`; used for OAuth callback redirects.      |
| `GEMINI_API_KEY`                       | To enable Ask Velora | Server-only Gemini API key. Never prefix this variable with `NEXT_PUBLIC_`.                         |
| `GEMINI_MODEL`                         | No                   | Optional model override; defaults to `gemini-2.5-flash-lite`.                                       |
| `GOOGLE_GMAIL_CLIENT_ID`               | To enable Gmail      | Server-only OAuth client ID from a Google Cloud Web application.                                   |
| `GOOGLE_GMAIL_CLIENT_SECRET`           | To enable Gmail      | Server-only OAuth client secret. Never prefix this variable with `NEXT_PUBLIC_`.                   |
| `INTEGRATION_TOKEN_ENCRYPTION_KEY`     | To enable Gmail      | Base64-encoded random 32-byte key used only by the server to encrypt Gmail OAuth tokens at rest.   |

Weather uses Open-Meteo and does not require an API key. Velora stores only a
coarse, owner-bound weather location in an HTTP-only cookie. Browser location
access is requested only after the user selects **Use current location**.

Never add `SUPABASE_SERVICE_ROLE_KEY` to a `NEXT_PUBLIC_` variable or commit it to the repository. The current local workflow does not require a service-role key.

### Gmail OAuth setup

Enable the **Gmail API** in the Google Cloud project that owns the Gmail OAuth
client. Create a **Web application** OAuth client and add this exact authorized
redirect URI locally:

```text
http://localhost:3000/api/integrations/gmail/callback
```

For each deployed environment, add the matching HTTPS callback under the same
path and set `APP_URL` to that exact origin. Generate the encryption key with a
cryptographically secure 32-byte value encoded as base64; it must remain stable
for as long as existing Gmail connections need to be read. Gmail is read-only,
requests at most 25 recent messages per sync, and stores attachment metadata
without downloading attachment content.

### Production environment

Set `APP_URL` to the exact deployed HTTPS origin, for example
`https://app.example.com`. In Supabase Auth, add both
`https://app.example.com/auth/callback` and the active local callback URL to
the allowed redirect URLs. Configure `GEMINI_API_KEY` only in the hosting
provider's server-side environment when Ask Velora is part of the release.

### Useful checks

```bash
npm run lint
npm run typecheck
npm run build
```
