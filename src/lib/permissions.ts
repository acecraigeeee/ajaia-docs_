/**
 * Access resolution for documents.
 *
 * Kept as pure functions with no database or request dependencies so the rules
 * can be unit tested directly and reused by both API routes and server pages.
 */

export type Role = "owner" | "editor" | "viewer";

/** Roles that can be granted to somebody else. "owner" is not grantable. */
export const GRANTABLE_ROLES = ["editor", "viewer"] as const;
export type GrantableRole = (typeof GRANTABLE_ROLES)[number];

export interface DocumentRef {
  id: string;
  ownerId: string;
}

export interface ShareRef {
  documentId: string;
  userId: string;
  role: GrantableRole;
}

/**
 * Returns the effective role a user has on a document, or null if they have no
 * access at all. Ownership always wins over a share row, so a stale share can
 * never downgrade an owner.
 */
export function resolveRole(
  doc: DocumentRef,
  shares: ShareRef[],
  userId: string | null | undefined,
): Role | null {
  if (!userId) return null;
  if (doc.ownerId === userId) return "owner";

  const relevant = shares.filter(
    (s) => s.documentId === doc.id && s.userId === userId,
  );
  if (relevant.length === 0) return null;

  // If a user somehow has multiple share rows, the most permissive one applies.
  return relevant.some((s) => s.role === "editor") ? "editor" : "viewer";
}

export function canView(role: Role | null): boolean {
  return role !== null;
}

export function canEdit(role: Role | null): boolean {
  return role === "owner" || role === "editor";
}

/** Only the owner may add, change or revoke access, or delete the document. */
export function canManageShares(role: Role | null): boolean {
  return role === "owner";
}

export function canDelete(role: Role | null): boolean {
  return role === "owner";
}

export function isGrantableRole(value: unknown): value is GrantableRole {
  return value === "editor" || value === "viewer";
}
