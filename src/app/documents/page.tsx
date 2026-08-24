import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listAccessibleDocuments, type DocumentSummary } from "@/lib/repo";
import { TopBar } from "@/components/TopBar";
import { DashboardActions } from "@/components/DashboardActions";
import { DocIcon, EyeIcon, InboxIcon, ShareIcon } from "@/components/icons";

export const metadata: Metadata = { title: "Your documents" };

export const dynamic = "force-dynamic";

function formatWhen(iso: string): string {
  const date = new Date(iso);
  const diffMinutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes} min ago`;
  if (diffMinutes < 60 * 24) return `${Math.round(diffMinutes / 60)} h ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function DocumentRow({
  doc,
  showOwner,
  index,
}: {
  doc: DocumentSummary;
  showOwner: boolean;
  index: number;
}) {
  return (
    <Link
      href={`/documents/${doc.id}`}
      className="doc-row rise"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <span className="doc-mark" aria-hidden>
        <DocIcon />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="doc-title">{doc.title}</span>
        <span className="doc-meta" style={{ display: "block" }}>
          {showOwner ? `${doc.ownerName} · ` : ""}
          Edited {formatWhen(doc.updatedAt)}
          {!showOwner && doc.sharedWithCount > 0 ? ` · Shared with ${doc.sharedWithCount}` : ""}
        </span>
        {doc.preview && <span className="doc-preview">{doc.preview}</span>}
      </span>
      {doc.role !== "owner" && (
        <span className={doc.role === "viewer" ? "badge" : "badge badge-shared"}>
          {doc.role === "viewer" ? "View only" : "Can edit"}
        </span>
      )}
      <span className="row-cue" aria-hidden>
        Open →
      </span>
    </Link>
  );
}

export default async function DocumentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { owned, shared } = await listAccessibleDocuments(await getDb(), user.id);
  const firstName = user.name.split(" ")[0];

  return (
    <>
      <TopBar userName={user.name} />
      <main className="shell">
        <div className="list-head">
          <div>
            <p className="eyebrow" style={{ margin: 0 }}>
              Welcome back, {firstName}
            </p>
            <h1 style={{ fontSize: "1.875rem", margin: "0.3rem 0 0" }}>
              Owned by you
              {owned.length > 0 && <span className="count">{owned.length}</span>}
            </h1>
          </div>
          <DashboardActions />
        </div>

        {owned.length === 0 ? (
          <p className="empty">
            <DocIcon />
            <strong style={{ fontWeight: 600, color: "var(--ink)" }}>No documents yet</strong>
            Start a blank document, or upload a .txt, .md or .docx file to turn it into one.
          </p>
        ) : (
          owned.map((doc, i) => (
            <DocumentRow key={doc.id} doc={doc} showOwner={false} index={i} />
          ))
        )}

        <div className="list-head">
          <h2 style={{ fontSize: "1.25rem", margin: 0 }}>
            Shared with you
            {shared.length > 0 && <span className="count">{shared.length}</span>}
          </h2>
          {shared.length > 0 && (
            <span className="doc-meta" style={{ display: "inline-flex", gap: "0.9rem" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                <ShareIcon /> Can edit
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                <EyeIcon /> View only
              </span>
            </span>
          )}
        </div>

        {shared.length === 0 ? (
          <p className="empty">
            <InboxIcon />
            <strong style={{ fontWeight: 600, color: "var(--ink)" }}>Nothing shared yet</strong>
            Sign in as another seeded account and share a document with {user.email}.
          </p>
        ) : (
          shared.map((doc, i) => <DocumentRow key={doc.id} doc={doc} showOwner index={i} />)
        )}
      </main>
    </>
  );
}
