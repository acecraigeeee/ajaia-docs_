"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SUPPORTED_EXTENSIONS } from "@/lib/import";
import { AlertIcon, PlusIcon, UploadIcon } from "./icons";

export function DashboardActions() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createBlank() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/documents", { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not create the document.");
      router.push(`/documents/${body.document.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the document.");
      setBusy(false);
    }
  }

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not import that file.");
      router.push(`/documents/${body.document.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import that file.");
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "0.45rem", justifyItems: "end" }}>
      <div style={{ display: "flex", gap: "0.45rem" }}>
        <button
          className="btn"
          onClick={() => fileInput.current?.click()}
          disabled={busy}
          title={`Supported: ${SUPPORTED_EXTENSIONS.join(", ")} up to 2 MB`}
        >
          <UploadIcon />
          Upload a file
        </button>
        <button className="btn btn-primary" onClick={createBlank} disabled={busy}>
          <PlusIcon />
          New document
        </button>
      </div>
      <span className="doc-meta">Imports {SUPPORTED_EXTENSIONS.join(", ")} · max 2 MB</span>
      {error && (
        <p className="notice">
          <AlertIcon />
          {error}
        </p>
      )}
      <input
        ref={fileInput}
        type="file"
        accept={SUPPORTED_EXTENSIONS.join(",")}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
    </div>
  );
}
