/**
 * Integration test over the real SQL, run against an in-memory SQLite database.
 * This is the test that would catch a broken join or a bad upsert, which the
 * pure unit tests above cannot.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { createSqliteDb, migrate, seed, toPostgresPlaceholders, type Db } from "@/lib/db";
import {
  createDocument,
  deleteDocument,
  getDocumentWithRole,
  listAccessibleDocuments,
  listSharesForDocument,
  removeShare,
  updateDocument,
  upsertShare,
} from "@/lib/repo";

const AVA = "usr_ava";
const NOAH = "usr_noah";
const IRIS = "usr_iris";

let db: Db;

beforeEach(async () => {
  db = await createSqliteDb(":memory:");
  await migrate(db);
  await seed(db);
});

describe("documents", () => {
  it("round-trips a document through create, update and read", async () => {
    const created = await createDocument(db, AVA, "Kickoff notes");
    const updated = await updateDocument(db, created.id, {
      contentHtml: "<h1>Kickoff</h1><p>Agenda</p>",
    });

    expect(updated?.title).toBe("Kickoff notes");
    expect(updated?.contentHtml).toContain("<h1>Kickoff</h1>");

    const read = await getDocumentWithRole(db, created.id, AVA);
    expect(read?.document.contentHtml).toBe("<h1>Kickoff</h1><p>Agenda</p>");
    expect(read?.role).toBe("owner");
  });

  it("returns null for a document that does not exist", async () => {
    expect(await getDocumentWithRole(db, "doc_missing", AVA)).toBeNull();
  });
});

describe("sharing", () => {
  it("gives the recipient access and leaves everyone else out", async () => {
    const doc = await createDocument(db, AVA, "Roadmap");
    await upsertShare(db, doc.id, NOAH, "viewer");

    expect((await getDocumentWithRole(db, doc.id, NOAH))?.role).toBe("viewer");
    expect((await getDocumentWithRole(db, doc.id, IRIS))?.role).toBeNull();
  });

  it("upgrades an existing share instead of duplicating it", async () => {
    const doc = await createDocument(db, AVA, "Roadmap");
    await upsertShare(db, doc.id, NOAH, "viewer");
    await upsertShare(db, doc.id, NOAH, "editor");

    const shares = await listSharesForDocument(db, doc.id);
    expect(shares).toHaveLength(1);
    expect(shares[0].role).toBe("editor");
    expect(shares[0].user.email).toBe("noah@folio.test");
  });

  it("revokes access", async () => {
    const doc = await createDocument(db, AVA, "Roadmap");
    await upsertShare(db, doc.id, NOAH, "editor");
    await removeShare(db, doc.id, NOAH);

    expect((await getDocumentWithRole(db, doc.id, NOAH))?.role).toBeNull();
    expect(await listSharesForDocument(db, doc.id)).toHaveLength(0);
  });
});

describe("listAccessibleDocuments", () => {
  it("separates owned documents from shared ones for each user", async () => {
    const avaDoc = await createDocument(db, AVA, "Ava's doc", "<p>hello world</p>");
    const noahDoc = await createDocument(db, NOAH, "Noah's doc");
    await upsertShare(db, avaDoc.id, NOAH, "editor");

    const ava = await listAccessibleDocuments(db, AVA);
    expect(ava.owned.map((d) => d.title)).toEqual(["Ava's doc"]);
    expect(ava.shared).toHaveLength(0);
    expect(ava.owned[0].sharedWithCount).toBe(1);
    expect(ava.owned[0].preview).toBe("hello world");

    const noah = await listAccessibleDocuments(db, NOAH);
    expect(noah.owned.map((d) => d.title)).toEqual(["Noah's doc"]);
    expect(noah.shared.map((d) => d.title)).toEqual(["Ava's doc"]);
    expect(noah.shared[0].role).toBe("editor");
    expect(noah.shared[0].ownerName).toBe("Ava Mercado");

    const iris = await listAccessibleDocuments(db, IRIS);
    expect(iris.owned).toHaveLength(0);
    expect(iris.shared).toHaveLength(0);
  });

  it("stops listing a document once it is deleted", async () => {
    const doc = await createDocument(db, AVA, "Temp");
    await upsertShare(db, doc.id, NOAH, "viewer");
    await deleteDocument(db, doc.id);

    expect((await listAccessibleDocuments(db, AVA)).owned).toHaveLength(0);
    expect((await listAccessibleDocuments(db, NOAH)).shared).toHaveLength(0);
  });
});

describe("postgres placeholder rewriting", () => {
  it("numbers placeholders in order", () => {
    expect(toPostgresPlaceholders("SELECT * FROM t WHERE a = ? AND b = ?")).toBe(
      "SELECT * FROM t WHERE a = $1 AND b = $2",
    );
  });

  it("leaves question marks inside string literals alone", () => {
    expect(toPostgresPlaceholders("SELECT '?' , ? FROM t")).toBe("SELECT '?' , $1 FROM t");
  });
});
