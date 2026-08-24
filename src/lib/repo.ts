import { randomUUID } from "node:crypto";
import type { Db } from "./db";
import type { GrantableRole, Role } from "./permissions";
import { resolveRole } from "./permissions";
import { htmlToPlainText } from "./sanitize";

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  title: string;
  contentHtml: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentSummary extends Omit<DocumentRecord, "contentHtml"> {
  ownerName: string;
  role: Role;
  preview: string;
  sharedWithCount: number;
}

export interface ShareRecord {
  documentId: string;
  userId: string;
  role: GrantableRole;
  createdAt: string;
  user: User;
}

type UserRow = { id: string; email: string; name: string };
type DocRow = {
  id: string;
  owner_id: string;
  title: string;
  content_html: string;
  created_at: string;
  updated_at: string;
};

const toDoc = (r: DocRow): DocumentRecord => ({
  id: r.id,
  ownerId: r.owner_id,
  title: r.title,
  contentHtml: r.content_html,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function findUserByEmail(db: Db, email: string): Promise<User | null> {
  const row = await db.get<UserRow>(`SELECT id, email, name FROM users WHERE email = ?`, [
    email.toLowerCase(),
  ]);
  return row ?? null;
}

export async function findUserById(db: Db, id: string): Promise<User | null> {
  const row = await db.get<UserRow>(`SELECT id, email, name FROM users WHERE id = ?`, [id]);
  return row ?? null;
}

export async function listUsers(db: Db): Promise<User[]> {
  return db.all<UserRow>(`SELECT id, email, name FROM users ORDER BY name`);
}

export async function createDocument(
  db: Db,
  ownerId: string,
  title: string,
  contentHtml = "<p></p>",
): Promise<DocumentRecord> {
  const now = new Date().toISOString();
  const doc: DocumentRecord = {
    id: `doc_${randomUUID()}`,
    ownerId,
    title,
    contentHtml,
    createdAt: now,
    updatedAt: now,
  };
  await db.run(
    `INSERT INTO documents (id, owner_id, title, content_html, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [doc.id, doc.ownerId, doc.title, doc.contentHtml, doc.createdAt, doc.updatedAt],
  );
  return doc;
}

export async function getDocument(db: Db, id: string): Promise<DocumentRecord | null> {
  const row = await db.get<DocRow>(`SELECT * FROM documents WHERE id = ?`, [id]);
  return row ? toDoc(row) : null;
}

export async function updateDocument(
  db: Db,
  id: string,
  patch: { title?: string; contentHtml?: string },
): Promise<DocumentRecord | null> {
  const existing = await getDocument(db, id);
  if (!existing) return null;

  const next = {
    title: patch.title ?? existing.title,
    contentHtml: patch.contentHtml ?? existing.contentHtml,
    updatedAt: new Date().toISOString(),
  };
  await db.run(
    `UPDATE documents SET title = ?, content_html = ?, updated_at = ? WHERE id = ?`,
    [next.title, next.contentHtml, next.updatedAt, id],
  );
  return { ...existing, ...next };
}

export async function deleteDocument(db: Db, id: string): Promise<void> {
  await db.run(`DELETE FROM shares WHERE document_id = ?`, [id]);
  await db.run(`DELETE FROM documents WHERE id = ?`, [id]);
}

export async function listSharesForDocument(db: Db, documentId: string): Promise<ShareRecord[]> {
  const rows = await db.all<{
    document_id: string;
    user_id: string;
    role: GrantableRole;
    created_at: string;
    email: string;
    name: string;
  }>(
    `SELECT s.document_id, s.user_id, s.role, s.created_at, u.email, u.name
     FROM shares s JOIN users u ON u.id = s.user_id
     WHERE s.document_id = ?
     ORDER BY u.name`,
    [documentId],
  );
  return rows.map((r) => ({
    documentId: r.document_id,
    userId: r.user_id,
    role: r.role,
    createdAt: r.created_at,
    user: { id: r.user_id, email: r.email, name: r.name },
  }));
}

/** Grants or updates access. Re-sharing with a different role is an upsert. */
export async function upsertShare(
  db: Db,
  documentId: string,
  userId: string,
  role: GrantableRole,
): Promise<void> {
  await db.run(
    `INSERT INTO shares (document_id, user_id, role, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (document_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
    [documentId, userId, role, new Date().toISOString()],
  );
}

export async function removeShare(db: Db, documentId: string, userId: string): Promise<void> {
  await db.run(`DELETE FROM shares WHERE document_id = ? AND user_id = ?`, [documentId, userId]);
}

/**
 * Resolves the effective role for a user on a document in one place, so every
 * route can do a single authorisation call instead of re-deriving the rules.
 */
export async function getDocumentWithRole(
  db: Db,
  documentId: string,
  userId: string,
): Promise<{ document: DocumentRecord; role: Role | null } | null> {
  const document = await getDocument(db, documentId);
  if (!document) return null;

  const shares = await db.all<{ document_id: string; user_id: string; role: GrantableRole }>(
    `SELECT document_id, user_id, role FROM shares WHERE document_id = ?`,
    [documentId],
  );
  const role = resolveRole(
    document,
    shares.map((s) => ({ documentId: s.document_id, userId: s.user_id, role: s.role })),
    userId,
  );
  return { document, role };
}

/** Everything the dashboard needs: documents owned by the user and shared with them. */
export async function listAccessibleDocuments(
  db: Db,
  userId: string,
): Promise<{ owned: DocumentSummary[]; shared: DocumentSummary[] }> {
  const rows = await db.all<
    DocRow & { owner_name: string; shared_role: GrantableRole | null; share_count: number }
  >(
    `SELECT d.*, u.name AS owner_name, s.role AS shared_role,
            (SELECT COUNT(*) FROM shares x WHERE x.document_id = d.id) AS share_count
     FROM documents d
     JOIN users u ON u.id = d.owner_id
     LEFT JOIN shares s ON s.document_id = d.id AND s.user_id = ?
     WHERE d.owner_id = ? OR s.user_id = ?
     ORDER BY d.updated_at DESC`,
    [userId, userId, userId],
  );

  const owned: DocumentSummary[] = [];
  const shared: DocumentSummary[] = [];

  for (const row of rows) {
    const doc = toDoc(row);
    const isOwner = doc.ownerId === userId;
    const summary: DocumentSummary = {
      id: doc.id,
      ownerId: doc.ownerId,
      title: doc.title,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      ownerName: row.owner_name,
      role: isOwner ? "owner" : (row.shared_role ?? "viewer"),
      preview: htmlToPlainText(doc.contentHtml).slice(0, 140),
      sharedWithCount: Number(row.share_count ?? 0),
    };
    (isOwner ? owned : shared).push(summary);
  }

  return { owned, shared };
}
