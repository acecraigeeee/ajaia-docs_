import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canView } from "@/lib/permissions";
import { getDocumentWithRole } from "@/lib/repo";
import { TopBar } from "@/components/TopBar";
import { DocumentWorkspace } from "@/components/DocumentWorkspace";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await getCurrentUser();
  if (!user) return { title: "Document" };

  const { id } = await params;
  const found = await getDocumentWithRole(await getDb(), id, user.id);
  if (!found || !canView(found.role)) return { title: "Document unavailable" };

  return { title: found.document.title || "Untitled document" };
}

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const found = await getDocumentWithRole(await getDb(), id, user.id);

  if (!found || !canView(found.role)) {
    return (
      <>
        <TopBar userName={user.name} />
        <main className="shell" style={{ paddingTop: "4rem", maxWidth: "34rem" }}>
          <h1 style={{ fontSize: "1.5rem", letterSpacing: "-0.02em" }}>
            {found ? "You do not have access to this document" : "That document does not exist"}
          </h1>
          <p style={{ color: "var(--ink-soft)" }}>
            {found
              ? "Ask the owner to share it with you, then reload this page."
              : "It may have been deleted by its owner."}
          </p>
          <Link href="/documents" className="btn">
            Back to your documents
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar userName={user.name} />
      <DocumentWorkspace
        document={found.document}
        role={found.role!}
        currentUserEmail={user.email}
      />
    </>
  );
}
