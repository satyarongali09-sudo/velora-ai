# Velora Database Architecture

## Scope and source of truth

This document describes the database foundation. The executable source of truth is the ordered set of files in [supabase/migrations](../supabase/migrations/); the earlier profiles migration remains the identity anchor.

Supabase owns the canonical `auth.users` table. Every public record belongs directly to it through `user_id`. This makes tenant isolation explicit, allows fast user-scoped queries, and keeps Row Level Security (RLS) uniform. `profiles.id` is the one-to-one extension of `auth.users.id`; no duplicate `public.users` table is created.

All application tables include `id`, `created_at`, `updated_at`, and `deleted_at`. `deleted_at` is the soft-delete marker. Standard reads must include `deleted_at is null`; users may not issue hard deletes because no client DELETE grant or RLS policy exists.

## Entity relationship diagram

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : owns
  AUTH_USERS ||--o{ PROJECTS : owns
  AUTH_USERS ||--o{ TASKS : owns
  PROJECTS ||--o{ TASKS : groups
  TASKS ||--o{ TASKS : parents
  TASKS ||--o{ TASK_DEPENDENCIES : blocks
  TASKS ||--o{ TASK_LABEL_ASSIGNMENTS : labeled
  TASK_LABELS ||--o{ TASK_LABEL_ASSIGNMENTS : applies

  AUTH_USERS ||--o{ CALENDAR_CONNECTIONS : owns
  CALENDAR_CONNECTIONS ||--o{ CALENDAR_EVENTS : syncs
  CALENDAR_EVENTS ||--o{ CALENDAR_EVENT_TASK_LINKS : reserves
  TASKS ||--o{ CALENDAR_EVENT_TASK_LINKS : schedules

  AUTH_USERS ||--o{ KNOWLEDGE_ITEMS : owns
  KNOWLEDGE_ITEMS ||--o{ KNOWLEDGE_LINKS : source
  KNOWLEDGE_ITEMS ||--o{ KNOWLEDGE_LINKS : target
  KNOWLEDGE_ITEMS ||--o{ KNOWLEDGE_ITEM_TAGS : tagged
  KNOWLEDGE_TAGS ||--o{ KNOWLEDGE_ITEM_TAGS : applies
  AUTH_USERS ||--o{ MEMORIES : owns
  MEMORIES ||--o{ MEMORY_RELATIONS : source
  MEMORIES ||--o{ MEMORY_RELATIONS : target

  TASKS ||--o{ FOCUS_SESSIONS : focused
  FOCUS_SESSIONS ||--o{ FOCUS_DISTRACTIONS : captures
  AUTH_USERS ||--o{ HABITS : owns
  HABITS ||--o{ HABIT_CHECKINS : records

  AUTH_USERS ||--o{ HEALTH_METRICS : records
  AUTH_USERS ||--o{ HEALTH_CHECKINS : records
  AUTH_USERS ||--o{ FINANCE_ACCOUNTS : owns
  FINANCE_ACCOUNTS ||--o{ FINANCE_TRANSACTIONS : posts
  FINANCE_CATEGORIES ||--o{ FINANCE_TRANSACTIONS : classifies
  FINANCE_CATEGORIES ||--o{ FINANCE_BUDGETS : limits

  AUTH_USERS ||--o{ DAILY_METRICS : summarizes
  AUTH_USERS ||--o{ ACTIVITY_EVENTS : records
  AUTH_USERS ||--o{ NOTIFICATIONS : receives
  AUTH_USERS ||--o{ NOTIFICATION_PREFERENCES : configures
```

## Module map

| Module        | Tables                                                                              | Intent                                                                                                               |
| ------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Identity      | `profiles`                                                                          | User-facing profile and preferences, one row per Supabase user.                                                      |
| Core tables   | `notes`, `health_records`, `finance_records`, `settings`, `connections`             | Requested public names. `connections` contains a secret reference, never OAuth tokens.                               |
| Projects      | `projects`                                                                          | Project lifecycle and presentation metadata.                                                                         |
| Tasks         | `tasks`, `task_dependencies`, `task_labels`, `task_label_assignments`               | Action model, ordering, dependencies, hierarchy, and labels.                                                         |
| Calendar      | `calendar_connections`, `calendar_events`, `calendar_event_task_links`              | Synced/manual calendar data and explicit task scheduling. OAuth credentials are never stored in these public tables. |
| Knowledge     | `knowledge_items`, `knowledge_links`, `knowledge_tags`, `knowledge_item_tags`       | Notes and a user-owned knowledge graph.                                                                              |
| Memory        | `memories`, `memory_relations`                                                      | Durable user facts and a separate relationship graph.                                                                |
| Focus         | `focus_sessions`, `focus_distractions`                                              | Intentional work periods and captured interruptions.                                                                 |
| Habits        | `habits`, `habit_checkins`                                                          | Repeating practices and dated completion records.                                                                    |
| Health        | `health_metrics`, `health_checkins`                                                 | Timestamped measurements and subjective daily state.                                                                 |
| Finance       | `finance_accounts`, `finance_categories`, `finance_transactions`, `finance_budgets` | Ledger-ready personal finance records. Amounts are positive; transaction `kind` provides direction.                  |
| Analytics     | `daily_metrics`, `activity_events`                                                  | Daily aggregates and append-friendly raw events.                                                                     |
| Notifications | `notifications`, `notification_preferences`                                         | In-app/outbound notification state and channel preferences.                                                          |

## Ownership, foreign keys, and deletion

- Every domain table has a non-null `user_id` FK to `auth.users(id)` with account-cleanup cascade.
- Related records use composite `(id, user_id)` foreign keys. A task cannot point to a project, calendar event, focus session, or finance account owned by another user.
- Child records cascade only on an administrative hard delete or complete account deletion. Normal product deletion is always an `UPDATE` that writes `deleted_at`.
- Polymorphic links (`activity_events.entity_*` and `notifications.related_entity_*`) deliberately have no FK because they may point to any module; consumers must validate their target type.
- Calendar credential material is excluded. `calendar_connections.credential_reference` may point to server-side secret storage, such as Supabase Vault or an external secret manager.

## RLS and privilege model

Each public domain table has RLS enabled and follows the same audited policy shape:

| Operation | Allowed when                                                   |
| --------- | -------------------------------------------------------------- |
| `SELECT`  | `auth.uid() = user_id`                                         |
| `INSERT`  | the new row has `user_id = auth.uid()`                         |
| `UPDATE`  | the existing and proposed row both have `user_id = auth.uid()` |
| `DELETE`  | Never granted to browser clients.                              |

The `anon` role receives no table privileges. `authenticated` receives only `SELECT`, `INSERT`, and `UPDATE`. Service-role access is intentionally server-only and bypasses RLS; it must never reach the browser or Next.js client bundle.

## Index strategy

Every active table is indexed by ownership and its dominant retrieval path: tasks by status/due date and schedule, calendar events by start time, focus by session time, health and finance by recording time, and notifications by inbox status. Partial unique indexes preserve active-record uniqueness while allowing a soft-deleted historical row to remain in the database.

The knowledge and memory tables intentionally do not select a vector embedding dimension yet. Embeddings depend on the chosen model and should be added as a dedicated, versioned projection migration when the AI provider and dimensionality are frozen. This prevents the core schema from baking in an incompatible AI vendor decision.

## Migration and generated types

Apply the migration only to the Velora Supabase project after the project is linked or authenticated:

```powershell
npx supabase link --project-ref fwmgxvmjdeoawmwmmgwg
npx supabase db push
npx supabase gen types typescript --linked --schema public > src/types/supabase.ts
```

The project must be linked to the correct Supabase account first. The schema should not be pasted into a different project or manually split outside the migration history.
