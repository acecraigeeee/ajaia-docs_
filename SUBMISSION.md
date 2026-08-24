# Submission

**Live app:** `[ADD YOUR DEPLOYMENT URL]`
**Walkthrough video:** `[ADD YOUR UNLISTED LOOM / YOUTUBE URL]` (also in `VIDEO.txt`)

Sign in by picking an account — there are no passwords.
`ava@folio.test` · `noah@folio.test` · `iris@folio.test`
Open two browser profiles (or one private window) to review sharing from both sides.

## What is in this folder

| File | What it is |
| --- | --- |
| `README.md` | Setup, run instructions, demo accounts, deployment, supported file types |
| `ARCHITECTURE.md` | What I prioritised, what I cut, and why |
| `AI_WORKFLOW.md` | Tools used, what I changed or rejected, how I verified it |
| `VIDEO.txt` | Walkthrough video link |
| `src/` | Application source |
| `tests/` | 36 automated tests |
| `sample-files/` | `.md`, `.txt` and `.docx` files for trying the importer |
| `Dockerfile`, `docker-compose.yml` | Container deploy path, and app + Postgres locally |
| `screenshots/` | `[ADD SCREENSHOTS OR DELETE THIS ROW]` |

## Working end to end

- **Documents** — create, rename, edit, autosave (~800 ms debounce, with a visible save state),
  reopen, delete. Formatting survives reload.
- **Rich text** — bold, italic, underline, strikethrough, H1/H2/H3, body text, bulleted and
  numbered lists, blockquote, undo/redo.
- **File import** — `.txt`, `.md`, `.docx` up to 2 MB, either as a new document or appended into
  an open one. Unsupported types are rejected with a message naming what is supported.
- **Sharing** — owner grants **Can edit** or **View only** by email, changes a role, or revokes
  access. The dashboard splits **Owned by you** from **Shared with you** and badges the role.
- **Authorisation** — enforced server-side on every route, not just hidden in the UI. Viewers
  cannot write; editors cannot share or delete; non-recipients get a 403.
- **Persistence** — SQLite locally with zero setup, Postgres in production, one code path.
- **Tests** — `npm test` runs 62 tests: 44 covering permissions, sanitisation, the import
  pipeline, autosave scheduling and the real SQL against an in-memory database, plus 18 component
  tests that mount the real editor and drive the toolbar, autosave, share dialog and uploader.
- **Deployment** — Vercel + Neon Postgres, or any container host via the included `Dockerfile`.
  `/api/health` reports the active database driver so a deploy can be confirmed in one request.

## Deliberately not built

Real-time co-editing (**concurrent edits are last-write-wins**), passwords and signup, sharing
with people who do not already have an account, comments, version history, PDF export, and images
inside documents. Reasoning for each is in `ARCHITECTURE.md`.

## Verified, and not verified

Both database drivers were exercised end to end — the full API flow ran against SQLite and against
a real PostgreSQL 16 instance, with the resulting rows inspected. Every authorisation boundary was
checked against a running production build: `401` without a session or with a forged cookie, `403`
for a non-recipient, for a viewer attempting a write, and for an editor attempting to share or
delete. A `<script>` tag submitted straight to the API is stripped before storage.

Honest gap: the app was largely built and tested without a browser available, so the client layer
is covered by component tests rather than by an end-to-end browser run. Playwright over the
two-user sharing flow is the first thing I would add.

## Next, with another 2–4 hours

1. Optimistic-concurrency on save: send `updatedAt` with each PATCH, reject stale writes with a
   409 and prompt to reload. This is the largest correctness gap.
2. Live refresh for shared documents, starting with polling and presence dots.
3. Version history — an append-only versions table with restore.
4. Playwright coverage of the two-user sharing flow in a real browser.
