import { describe, expect, it } from "vitest";
import {
  canDelete,
  canEdit,
  canManageShares,
  canView,
  resolveRole,
  type ShareRef,
} from "@/lib/permissions";

const doc = { id: "doc_1", ownerId: "usr_ava" };
const share = (userId: string, role: "editor" | "viewer"): ShareRef => ({
  documentId: "doc_1",
  userId,
  role,
});

describe("resolveRole", () => {
  it("treats the owner as owner even with no share rows", () => {
    expect(resolveRole(doc, [], "usr_ava")).toBe("owner");
  });

  it("returns null for a signed-out visitor", () => {
    expect(resolveRole(doc, [share("usr_noah", "editor")], null)).toBeNull();
  });

  it("returns null for a user with no share on this document", () => {
    expect(resolveRole(doc, [share("usr_noah", "editor")], "usr_iris")).toBeNull();
  });

  it("ignores shares that belong to a different document", () => {
    const otherDoc: ShareRef = { documentId: "doc_2", userId: "usr_noah", role: "editor" };
    expect(resolveRole(doc, [otherDoc], "usr_noah")).toBeNull();
  });

  it("grants the shared role to the recipient", () => {
    expect(resolveRole(doc, [share("usr_noah", "viewer")], "usr_noah")).toBe("viewer");
    expect(resolveRole(doc, [share("usr_noah", "editor")], "usr_noah")).toBe("editor");
  });

  it("never lets a stale share downgrade the owner", () => {
    expect(resolveRole(doc, [share("usr_ava", "viewer")], "usr_ava")).toBe("owner");
  });

  it("applies the most permissive role when duplicate shares exist", () => {
    const shares = [share("usr_noah", "viewer"), share("usr_noah", "editor")];
    expect(resolveRole(doc, shares, "usr_noah")).toBe("editor");
  });
});

describe("capability checks", () => {
  it("lets owners and editors write, but not viewers", () => {
    expect(canEdit("owner")).toBe(true);
    expect(canEdit("editor")).toBe(true);
    expect(canEdit("viewer")).toBe(false);
    expect(canEdit(null)).toBe(false);
  });

  it("lets anyone with a role read", () => {
    expect(canView("viewer")).toBe(true);
    expect(canView(null)).toBe(false);
  });

  it("restricts sharing and deleting to the owner", () => {
    for (const check of [canManageShares, canDelete]) {
      expect(check("owner")).toBe(true);
      expect(check("editor")).toBe(false);
      expect(check("viewer")).toBe(false);
      expect(check(null)).toBe(false);
    }
  });
});
