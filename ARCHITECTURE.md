# Architecture note

## The bet

The brief lists five surfaces (editing, upload, sharing, persistence, engineering quality) and a
4–6 hour budget. Trying to do all five at 60% quality produces a demo that falls over the moment
a reviewer clicks something unexpected. So I picked **two things to get genuinely right** and
kept everything else deliberately thin:

1. **The document is one well-defined thing end to end.** A document is sanitised HTML. It has
   exactly one representation in the editor, the database, the import pipeline and the API. There
   is no lossy conversion anywhere in the loop.
2. **Access control is a single, tested function.** Every route asks the same question in the same
   place, so "who can do what" cannot drift between the API, the page and the UI.

Everything else — auth, real-time, styling scope — was cut to protect those two.

## Stack

| Choice | Why |
| --- | --- |
| Next.js 15 (App Router) | One deployable unit for UI and API. Server components read the database directly, so the dashboard and document pages need no client fetch on load. |
| TipTap (ProseMirror) | A schema-backed editor. `document.execCommand` is deprecated and produces unpredictable markup; ProseMirror guarantees the HTML matches a schema I control, which is what makes server-side sanitisation reliable rather than hopeful. |
| SQLite by default, Postgres when `DATABASE_URL` is set | Reviewers get zero-setup local install; the deployment gets a real database. One SQL dialect, ~40 lines of adapter, no ORM. |
| `sanitize-html` | One allow-list, applied on every write path. |
| `mammoth` + `marked` | Both pure JS with no system dependencies, so the deployment stays buildable anywhere. |
| Zod | Request validation at the boundary, with messages written for humans rather than for logs. |

I did not use an ORM. The schema is three tables and about a dozen queries; Prisma would have
added a generate step and a migration workflow for no gain at this size.

## Data model

```
users     (id, email, name)
documents (id, owner_id → users, title, content_html, created_at, updated_at)
shares    (document_id → documents, user_id → users, role, created_at)
           PRIMARY KEY (document_id, user_id)
```

Ownership lives on the document; every other grant is a row in `shares`. That composite primary
key is doing real work: re-sharing with a different role is an upsert, not a duplicate row, so
"who has access" can never become ambiguous.

## How authorisation works

`resolveRole(document, shares, userId)` in `src/lib/permissions.ts` is pure — no database, no
request object — and returns `owner | editor | viewer | null`. Every API route and page resolves
the role once and then asks `canView` / `canEdit` / `canManageShares` / `canDelete`.

Two rules are enforced there rather than at the call sites, because they are exactly the kind of
thing that rots when duplicated:

- **Ownership always wins.** A leftover `viewer` share on your own document cannot lock you out.
- **The most permissive share wins** if duplicate rows ever appear.

The UI hides the toolbar for viewers, but that is a courtesy, not the control. The server
re-checks on every request, which is what the integration tests assert.

## Security decisions

- **All HTML is re-sanitised server-side on every write**, including content that just came from
  the editor. The client is never trusted, so a hand-rolled `PATCH` with a `<script>` tag in it
  stores nothing dangerous. Verified against a live server, not just in unit tests.
- **The session cookie is HMAC-signed** and `httpOnly`. There are no passwords, but a reviewer
  cannot become another user by editing a cookie in devtools — which matters, because otherwise
  the entire sharing demo would be theatre.
- **Uploads are capped at 2 MB** and dispatched on extension, with the converted output passing
  through the same sanitiser. A `.txt` file containing `<script>` is escaped, not executed.

## Saving

Autosave debounces 800 ms after typing stops and PATCHes the whole document. The scheduling lives
in `src/lib/pending-save.ts` rather than inside the component, because it has three properties
that are invisible in the UI and easy to get wrong:

- **Pending edits merge instead of replacing.** The first version of this replaced the queued
  patch, so renaming a document and then typing in the body within the debounce window silently
  discarded the rename. There is now a test for exactly that sequence.
- **One request in flight at a time.** Edits arriving mid-request are held and sent afterwards, so
  a slow response cannot be overtaken by a newer one.
- **Pending work is flushed on unmount and on tab hide**, so navigating away inside the debounce
  window does not throw away the last few hundred milliseconds of typing. A failed save keeps its
  patch for the next attempt rather than dropping it.

The status indicator next to the title reports saving / saved / not saved, because silent failure
is the worst outcome for an editor.

## What is not built, and why

| Cut | Reasoning |
| --- | --- |
| **Real-time collaboration** | The honest version needs CRDTs or OT plus a websocket server — that is the whole budget. Concurrent edits are **last-write-wins**, and I would rather state that plainly than fake presence indicators. |
| **Passwords / real identity** | Adds hashing, sessions, reset flows and a signup UI, none of which the brief evaluates. Seeded accounts with a signed cookie demonstrate the sharing model in a tenth of the time. |
| **Sharing with arbitrary emails** | Sharing requires an existing account; an invite flow needs email delivery, which reviewers cannot test anyway. The error message says so explicitly instead of failing silently. |
| **Comments, version history, PDF export** | Listed as optional stretch. Skipped in favour of the core paths actually working. |
| **Images in documents** | Would need blob storage and a second upload path with its own security surface. Out of scope. |
| **A component library** | ~250 lines of hand-written CSS with a small token set was faster than configuring one and gave a more coherent result. |

## What I would build next, in order

1. **Conflict handling** — send `updatedAt` with each PATCH and reject stale writes with a 409,
   so two editors cannot silently overwrite each other. This is the largest correctness gap.
2. **Presence + live updates** — poll or subscribe so a shared document refreshes without a
   manual reload. Presence dots first, real co-editing much later.
3. **Version history** — an append-only `document_versions` row per save, with restore. The data
   model already supports it.
4. **End-to-end tests** — Playwright over the two-user sharing flow. The API layer is covered;
   the browser flow is currently verified by hand.
