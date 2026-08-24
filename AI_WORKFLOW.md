# AI workflow note

> **Before you submit:** this is a draft written from an actual build session. Read it against
> what you really did, delete anything that is not true of your process, and add anything you did
> yourself. Lines marked `[CONFIRM]` need your own answer. An AI note that does not match your
> walkthrough video is worse than no note at all.

## Tools used

- **Claude (Opus)** — the main tool. Used for scaffolding the Next.js project, drafting the
  permissions/sanitiser/import modules, writing the API routes, the editor component and the test
  suite, and for running the code in a sandbox to verify it before I looked at it.
- `[CONFIRM]` Add anything else you actually used (Copilot, Cursor, ChatGPT) and drop what you did not.

## Where AI materially sped things up

**Boilerplate with a known shape.** The Next.js route handlers are eleven near-identical
functions: parse, authenticate, resolve role, check capability, act, map errors. Describing that
shape once and generating all of them took minutes instead of an hour, and made them more
consistent than I would have been by hand at hour four.

**Test coverage breadth.** Given the permissions module, AI enumerated cases I would probably have
skipped under time pressure — a stale share on your own document, duplicate share rows, a share
row belonging to a *different* document. Those are exactly the edge cases that turn into bugs.

**Library selection and integration.** Getting `mammoth`, `marked`, `sanitize-html` and TipTap
wired together correctly on the first attempt, including the SSR detail (`immediatelyRender:
false`) that TipTap needs in the App Router, saved a documentation-reading loop.

**CSS.** Writing ~250 lines of token-based CSS by hand would have cost an hour I did not have.

## What I changed or rejected

- **Rejected an ORM.** The first instinct was Prisma. For three tables it adds a generate step, a
  migration workflow and a binary download to the deploy path. Dropped it for ~40 lines of query
  adapter, which also let SQLite and Postgres share one code path.
- **Rejected the first sharing model.** The initial suggestion allowed sharing by arbitrary email
  with an implicit invite. There is no email delivery in this app, so that would have silently
  created dead shares. Changed to: recipient must be an existing account, and the API returns a
  message that says so.
- **Rejected client-side-only sanitisation.** The first pass sanitised on import but trusted
  editor HTML on save, on the theory that TipTap only emits schema-valid markup. That is true of
  the UI and irrelevant to the API — anyone can `curl` a PATCH. Moved sanitisation to the server
  on every write path and added a live test that proves it.
- **Fixed bugs the tests caught rather than editing the tests.** Two of them:
  `htmlToPlainText` stripped block tags without inserting a space, so dashboard previews rendered
  `TitleBody text`. And, more seriously, the first autosave implementation *replaced* the queued
  patch on each edit — renaming a document and then typing in the body within the debounce window
  silently discarded the rename. That one was AI-written, plausible-looking, and wrong. It is now
  extracted into `lib/pending-save.ts` with tests for the exact sequence that broke it.
- **Rejected `rejectUnauthorized: false`.** The generated Postgres adapter disabled TLS
  certificate verification for every remote host. Removed; the connection string decides.
- **Toned down generated copy.** Empty states and error messages initially read like marketing
  ("Oops! Something went wrong"). Rewritten to say what happened and what to do next.
- `[CONFIRM]` Add at least one thing *you* rejected. Reviewers weight this section heavily.

## How I verified it

I did not accept anything on the basis that it looked plausible.

1. **`npm run build` and `tsc --noEmit`** — the build caught a real problem: TypeScript 7 had been
   installed, which Next 15 cannot read, silently breaking path aliases. Pinned to TypeScript 5.
2. **36 automated tests**, including an integration suite that runs the real SQL against an
   in-memory SQLite database rather than a mocked repository.
3. **End-to-end checks against a running production build** with `curl`, covering every
   authorisation boundary rather than only the happy path:

   | Check | Result |
   | --- | --- |
   | No cookie / forged cookie → `/api/documents` | `401` |
   | Non-shared user reads a document | `403` |
   | Viewer attempts a `PATCH` | `403` |
   | Editor attempts to share or delete | `403` |
   | `<script>` and `onclick=` in a `PATCH` body | stripped before storage |
   | `.csv` upload | rejected with a readable message |
   | `.docx` upload | headings and bold preserved |
   | Owner deletes a document | disappears from the recipient's dashboard |

4. **Both database drivers, not just the default.** The same flow was run against SQLite and
   against a real PostgreSQL 16 instance, and I inspected the actual table rows — confirming the
   share upsert collapses a re-share into one row rather than duplicating it.
5. **Component tests instead of trusting the UI by eye.** These caught that the `accept`
   attribute filters the file picker before the change handler runs, which is correct behaviour
   but meant my first rejection test was proving nothing.
6. **Manual UX pass in the browser** — two accounts side by side in a normal and a private
   window: autosave timing, reload persistence, viewer read-only state, keyboard focus, mobile
   width. `[CONFIRM]` This is the one step automated tests do not cover. Do it before recording.

## What I would not delegate

Scope. The decision to cut real-time collaboration and passwords in order to make sharing and the
import pipeline genuinely correct is the actual content of this submission, and it came from
reading the brief's constraints, not from a model. AI was fastest at code with a shape I had
already decided on, and least useful at deciding what not to build.
