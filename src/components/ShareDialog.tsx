"use client";

import { useEffect, useState } from "react";
import { initials } from "@/lib/initials";
import { AlertIcon, ShareIcon } from "./icons";

interface ShareRecord {
  userId: string;
  role: "editor" | "viewer";
  user: { id: string; email: string; name: string };
}

export function ShareDialog({
  documentId,
  currentUserEmail,
  onClose,
}: {
  documentId: string;
  currentUserEmail: string;
  onClose: () => void;
}) {
  const [shares, setShares] = useState<ShareRecord[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/documents/${documentId}/shares`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Could not load access.");
        if (!cancelled) setShares(body.shares);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function grant() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not share this document.");
      setShares(body.shares);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share this document.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/documents/${documentId}/shares?userId=${userId}`, {
        method: "DELETE",
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not remove access.");
      setShares(body.shares);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove access.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="scrim" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Share this document"
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.7rem" }}>
          <span className="doc-mark" aria-hidden>
            <ShareIcon />
          </span>
          <span>
            <p className="eyebrow" style={{ margin: 0 }}>
              Share
            </p>
            <h2 style={{ fontSize: "1.1875rem", margin: "0.1rem 0 0" }}>
              Who can open this document
            </h2>
          </span>
        </div>

        <div style={{ display: "flex", gap: "0.45rem", marginTop: "1.25rem" }}>
          <input
            className="field"
            placeholder="name@folio.test"
            type="email"
            value={email}
            aria-label="Email address"
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && email && void grant()}
          />
          <select
            className="field"
            style={{ width: "8.5rem", flex: "none" }}
            value={role}
            aria-label="Access level"
            onChange={(e) => setRole(e.target.value as "editor" | "viewer")}
          >
            <option value="editor">Can edit</option>
            <option value="viewer">View only</option>
          </select>
          <button className="btn btn-primary" disabled={busy || !email} onClick={grant}>
            Share
          </button>
        </div>

        {error && (
          <p className="notice" style={{ marginTop: "0.75rem" }}>
            <AlertIcon />
            {error}
          </p>
        )}

        <div style={{ marginTop: "1.5rem" }}>
          <p className="eyebrow" style={{ marginBottom: "0.35rem" }}>
            People with access
          </p>
          <div className="share-row">
            <span className="avatar" aria-hidden>
              {initials(currentUserEmail)}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong>You</strong>
              <span className="doc-meta" style={{ display: "block" }}>
                {currentUserEmail}
              </span>
            </span>
            <span className="badge">Owner</span>
          </div>

          {shares === null && (
            <p className="doc-meta" style={{ paddingTop: "0.6rem" }}>
              Loading…
            </p>
          )}
          {shares?.length === 0 && (
            <p className="doc-meta" style={{ paddingTop: "0.6rem" }}>
              Nobody else yet. Try noah@folio.test or iris@folio.test.
            </p>
          )}
          {shares?.map((share) => (
            <div className="share-row" key={share.userId}>
              <span className="avatar" aria-hidden>
                {initials(share.user.name)}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <strong>{share.user.name}</strong>
                <span className="doc-meta" style={{ display: "block" }}>
                  {share.user.email}
                </span>
              </span>
              <span className={share.role === "editor" ? "badge badge-shared" : "badge"}>
                {share.role === "editor" ? "Can edit" : "View only"}
              </span>
              <button
                className="btn btn-quiet btn-danger"
                disabled={busy}
                onClick={() => revoke(share.userId)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <div className="dialog-foot">
          <button className="btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
