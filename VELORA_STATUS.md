# Velora Status

Last audited: 2026-08-18

## Current Working Features

- Next.js App Router application with protected app layout, Supabase SSR clients,
  session-refresh middleware, and profile creation/lookup.
- Authentication routes and UI: login, sign-up, password recovery, OAuth callback,
  and sign-out. Google OAuth is implemented in application code; provider-dashboard
  configuration was not verified during this audit.
- Owner-scoped CRUD architecture for tasks, projects, calendar events, focus
  sessions, habits/check-ins, notes/knowledge, memories, finance records, and
  health records: UI -> Server Action -> Service -> Repository -> Supabase/RLS.
- Ask Velora has a server-only Gemini provider, structured-output validation,
  bounded contextual retrieval, and a reviewable action-proposal flow. Existing
  proposal actions create tasks, calendar events, notes, or memories only after
  user approval.
- Weather uses the existing Open-Meteo service and a user-selected location.
- Integrations UI and connection-state service exist. Gmail uses OAuth with PKCE,
  CSRF state validation, encrypted server-side credentials, bounded Gmail sync,
  normalized email storage, connection-aware diagnostics, and explicit sync
  recovery states. Weather is factual and operational; other providers do not
  claim a connection unless one exists.
- Manual subscription persistence is implemented locally with price history,
  soft deletion, user ownership, indexes, and RLS in the latest migration.

## Partially Implemented Features

- Today/Home uses real task and weather data, but legacy Today components and
  dashboard overview defaults remain in the codebase as mock/static material.
- Integrations has definitions, availability, connection-state, OAuth contract,
  sync contract, and UI boundaries. Spotify only exposes a server-side provider
  contract; no OAuth callback or encrypted third-party token storage exists.
- Google Calendar, YouTube, and Google Drive are intentionally shown as
  unavailable. They have no OAuth flow, sync worker, or context collector yet.
- Gmail has a real OAuth and explicit sync flow, but Velora does not yet expose a
  dedicated email-context reading workspace or use synced Gmail messages in the
  assistant context collector.
- Netflix is intentionally manual tracking because no personal Netflix account
  API is integrated.
- Subscription UI is complete locally, but its hosted-table availability is not
  verified in this audit.
- The context engine collects tasks, projects, calendar, focus, habits, finance,
  health, knowledge, memories, and weather. It does not yet ingest integration
  or subscription context.

## Missing Features

- A configured Gemini key for real Ask Velora responses in this checkout.
- Hosted application of the subscription migration and verification of its RLS.
- Current live verification of the hosted Gmail email_messages migration and its
  RLS policies. The local migration exists, but this checkout has no linked
  Supabase management connection.
- Real OAuth, secure credential storage, sync, and explicit consent flows for
  third-party integrations beyond Gmail.
- Integration/subscription context collectors and recommendation logic that use
  those sources.
- Background or scheduled sync infrastructure. No autonomous agents are present.
- Current live verification of hosted authentication, database access, RLS, and
  action-proposal execution.

## Known Blockers

1. `.env.local` contains Supabase and app URL settings, but no `GEMINI_API_KEY`.
   Ask Velora will return its controlled "not configured" state.
2. `supabase/migrations/20260815180517_create_integrations_subscriptions_foundation.sql`
   exists locally, but no linked Supabase project is configured in this checkout.
   Hosted migration status is unknown and must be verified before subscription
   CRUD is considered live.
3. This folder is not a Git repository, so there is no local checkpoint or
   change history to inspect. Initialize Git before the next implementation step.
4. Gmail foundation tests cover connection state, PKCE, normalized messages,
   bounded pagination, token failure, and revocation. Integration and
   subscription coverage beyond Gmail remains incomplete.

## Current Routes

- `/` protected application shell and module workspace
- `/login`, `/sign-up`, `/signup`, `/forgot-password`
- `/auth/callback`, `/auth/sign-out`
- `/mcqueen` separate visual route

## Database Foundation

Local migrations define profiles, projects, tasks, calendar data, knowledge,
memory, focus, habits, health, finance, notifications, settings, connections,
action proposals, subscriptions, and subscription price history. Ownership and
RLS are expressed in migrations; remote application was not tested here.

## Verification Commands

- `npm run dev`
- `npm run lint`
- `npm run typecheck`
- `npm run build`
- `npm run test:ai`
- `npm run test:context`
- `npm run test:proposals`
- `npm run test:weather`

## Recommended Implementation Order

1. Create a Git repository and commit this checkpoint.
2. Link the correct hosted Supabase project, apply and verify the pending
   subscriptions migration, including RLS for anonymous and cross-user access.
3. Add `GEMINI_API_KEY` server-side and run one real authenticated Ask Velora
   request.
4. Finish the Gmail product loop: verify the hosted email_messages migration,
   add an owner-scoped email-context reading surface, then admit only bounded,
   relevant Gmail context to the assistant.
5. Build the next external connector end to end (Google Calendar): consent,
   OAuth callback, encrypted token storage, explicit sync, owner-scoped
   persistence, and a bounded context collector.
6. Feed only verified connector data into recommendations, then keep every
   mutation behind the existing action-proposal approval flow.
