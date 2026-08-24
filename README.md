# Folio Docs

A small collaborative document editor: create rich-text documents, import `.txt` / `.md` / `.docx`
files, and share documents with other people as **editor** or **viewer**.

Built as a timeboxed take-home. It deliberately does a few things properly rather than
approximating all of Google Docs — see `ARCHITECTURE.md` for the scope reasoning.

---

## Quick start (no database setup required)

```bash
npm install
cp .env.example .env.local     # optional; sensible defaults are built in
npm run dev                    # http://localhost:3000
```

The app creates a SQLite file at `./data/docs.db` on first run, applies the schema and seeds
three demo accounts. Nothing else to install.

```bash
npm test         # 62 tests (server logic + React components)
npm run build    # production build
npm start        # serve the production build
```

### Demo accounts

There are no passwords. On `/login` you pick one of the seeded accounts:

| Name | Email |
| --- | --- |
| Ava Mercado | `ava@folio.test` |
| Noah Reyes | `noah@folio.test` |
| Iris Tan | `iris@folio.test` |

To see sharing from both sides at once, sign in as Ava in a normal window and as Noah in a
private window.

### Suggested 2-minute review path

1. Sign in as **Ava** → **New document** → type, use the toolbar (bold, italic, underline,
   H1–H3, lists, quote). The status next to the title shows saving state; autosave fires ~800 ms
   after you stop typing.
2. Reload the page — the content and formatting come back.
3. **Share** → `noah@folio.test` → *Can edit*. Share again with `iris@folio.test` → *View only*.
4. In a private window, sign in as **Noah**: the document appears under **Shared with you**, and
   he can edit it. Sign in as **Iris**: she sees it read-only, with no toolbar.
5. Back on the dashboard, **Upload a file** with one of the files in `sample-files/` — it becomes
   a new editable document. Inside a document, **Insert file** appends a file's content instead.

---

## Supported file types

`.txt`, `.md` / `.markdown`, `.docx`, up to **2 MB**. Anything else is rejected with a message
naming the supported types. `.docx` is converted with `mammoth`; markdown with `marked`. Every
import is run through the same HTML allow-list as editor content, so a file can never inject
markup or scripts.

Sample files to try are in [`sample-files/`](./sample-files).

---

## Deployment

The app runs on **SQLite by default and Postgres when `DATABASE_URL` is set**, using one SQL
dialect and a thin adapter. Serverless hosts have an ephemeral filesystem, so use Postgres there.

**Vercel + Neon (both free, no card):**

1. Create a Postgres database at [neon.tech](https://neon.tech) and copy the connection string.
2. Import the repo on [vercel.com](https://vercel.com).
3. Set environment variables:
   - `DATABASE_URL` = the Neon connection string
   - `SESSION_SECRET` = any long random string (`openssl rand -hex 32`)
4. Deploy, then open `/api/health`. It reports which database driver was selected and how many
   seed users exist — a fast way to confirm the deploy is wired up before clicking around.

> **If the live site 500s**, the usual cause is a missing `DATABASE_URL`. Serverless filesystems
> are read-only, so the SQLite fallback cannot write there. `/api/health` says so explicitly.

**Any container host** (Render, Fly, Railway, a VPS) — a `Dockerfile` is included.

To run the app against Postgres locally, exactly as it runs in production:

```bash
docker compose up --build     # app + Postgres on http://localhost:3000
```

### Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | no | unset → SQLite | Postgres connection string. Include `?sslmode=require` for hosted Postgres. |
| `SQLITE_PATH` | no | `./data/docs.db` | Where the SQLite file lives. |
| `SESSION_SECRET` | in production | dev fallback | HMAC key for the session cookie. |

---

## Project layout

```
src/lib/          permissions, sanitisation, file import, autosave, validation, db adapter, data access
src/app/api/      REST routes: auth, documents, shares, import, health
src/app/          login, dashboard, document pages (server components)
src/components/   editor workspace, toolbar, share dialog, dashboard actions
tests/            62 tests, split into two suites (see below)
sample-files/     files to try the importer with
```

## Tests

```bash
npm test                        # everything
npx vitest run --project node        # server logic and SQL
npx vitest run --project components  # React components in jsdom
```

**Server suite (44 tests)**

- `permissions.test.ts` — role resolution and capability rules, including that a stale share
  cannot downgrade an owner.
- `sanitize.test.ts` — scripts, event handlers and `javascript:` URLs are stripped; real
  formatting survives.
- `import.test.ts` — markdown/text/docx conversion and every rejection path.
- `pending-save.test.ts` — autosave: bursts collapse into one request, a rename is not lost when
  the body is edited straight after, edits arriving mid-request are held rather than dropped, and
  a failed save is retried rather than discarded.
- `repo.test.ts` — the real SQL against an in-memory SQLite database: sharing, upserts, revoking,
  and the owned-vs-shared dashboard split.

**Component suite (18 tests)** — mounts the real components and drives them with user events:

- The editor mounts, the toolbar renders, and clicking **Heading 2** or **Bold** actually changes
  the document (and toggling off removes the mark rather than nesting another).
- Autosave sends the expected `PATCH`, shows "All changes saved", and surfaces a failure as
  "Not saved" with the server's message rather than failing silently.
- A **viewer** gets no toolbar, no Share, no Insert file, a disabled title field, and sends no
  write requests. A shared **editor** gets the toolbar but no Share or Delete.
- The share dialog grants access, lists the recipient, shows the server's error when the
  recipient has no account, and closes on Escape.
- The uploader sends multipart form data, restricts the picker to the supported extensions, and
  shows the rejection message for an unsupported type.

## Verified

| Checked | How |
| --- | --- |
| Both database drivers | The full API flow was run against SQLite *and* a real PostgreSQL 16 instance, with the resulting rows inspected directly. |
| Authorisation | `401` without a session or with a forged cookie; `403` for a non-recipient, for a viewer writing, and for an editor sharing or deleting. |
| Sanitisation | `<script>` and `onclick=` submitted straight to the API are stripped before storage. |
| Import | `.docx` keeps headings and bold; `.csv` is rejected by name. |
| Client behaviour | 18 component tests driving the real editor, toolbar, share dialog and uploader. |

**Not verified:** the app has not been opened in a real browser during development (no browser was
available in the build environment), and the deployment steps above are written from
documentation. Run `npm run dev` and click through before relying on either.

## Known limits

Listed honestly in `ARCHITECTURE.md` under "What is not built". The short version: last write
wins on simultaneous edits, no real passwords, no comments or version history, and sharing is
limited to the three seeded accounts.
