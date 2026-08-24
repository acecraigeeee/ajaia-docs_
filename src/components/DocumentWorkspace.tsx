"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Role } from "@/lib/permissions";
import { SUPPORTED_EXTENSIONS } from "@/lib/import";
import { DebouncedSaver, type DocumentPatch } from "@/lib/pending-save";
import { ShareDialog } from "./ShareDialog";
import {
  AlertIcon,
  BackIcon,
  BoldIcon,
  BulletListIcon,
  EyeIcon,
  ItalicIcon,
  OrderedListIcon,
  ParagraphIcon,
  QuoteIcon,
  RedoIcon,
  ShareIcon,
  StrikeIcon,
  TrashIcon,
  UnderlineIcon,
  UndoIcon,
  UploadIcon,
} from "./icons";

interface DocumentRecord {
  id: string;
  ownerId: string;
  title: string;
  contentHtml: string;
  updatedAt: string;
}

type SaveState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DELAY_MS = 800;

export function DocumentWorkspace({
  document: initial,
  role,
  currentUserEmail,
}: {
  document: DocumentRecord;
  role: Role;
  currentUserEmail: string;
}) {
  const router = useRouter();
  const editable = role === "owner" || role === "editor";

  const [title, setTitle] = useState(initial.title);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  /** Single write path for both title and body, so saves never race each other. */
  const save = useCallback(
    async (patch: DocumentPatch) => {
      const res = await fetch(`/api/documents/${initial.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Could not save your changes.");
      }
    },
    [initial.id],
  );

  // Merges pending edits and keeps one request in flight; see lib/pending-save.
  const saver = useMemo(
    () =>
      new DebouncedSaver(AUTOSAVE_DELAY_MS, async (patch) => {
        try {
          await save(patch);
          setSaveState("saved");
          setError(null);
        } catch (err) {
          setSaveState("error");
          setError(err instanceof Error ? err.message : "Could not save your changes.");
        }
      }),
    [save],
  );

  const queueSave = useCallback(
    (patch: DocumentPatch) => {
      if (!editable) return;
      setSaveState("saving");
      saver.queue(patch);
    },
    [editable, saver],
  );

  const editor = useEditor({
    extensions: [StarterKit],
    content: initial.contentHtml,
    editable,
    // Tiptap must not render during SSR in the app router.
    immediatelyRender: false,
    editorProps: { attributes: { "aria-label": "Document body", role: "textbox" } },
    onUpdate: ({ editor }) => queueSave({ contentHtml: editor.getHTML() }),
  });

  // Flush on unmount and when the tab is hidden, so the last edits are not lost
  // by navigating away inside the debounce window.
  useEffect(() => {
    const flush = () => void saver.flush();
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [saver]);

  async function importIntoDocument(file: File) {
    setSaveState("saving");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("documentId", initial.id);
      const res = await fetch("/api/import", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not import that file.");
      editor?.commands.setContent(body.document.contentHtml);
      setSaveState("saved");
      setError(null);
    } catch (err) {
      setSaveState("error");
      setError(err instanceof Error ? err.message : "Could not import that file.");
    }
  }

  async function deleteDocument() {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
    saver.cancel();
    const res = await fetch(`/api/documents/${initial.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/documents");
      router.refresh();
    } else {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Could not delete this document.");
    }
  }

  const saveLabel =
    saveState === "saving"
      ? "Saving…"
      : saveState === "saved"
        ? "All changes saved"
        : saveState === "error"
          ? "Not saved"
          : editable
            ? "Up to date"
            : "View only";

  return (
    <main className="shell">
      <div className="doc-header">
        <Link
          href="/documents"
          className="btn btn-quiet btn-icon"
          aria-label="Back to your documents"
        >
          <BackIcon />
        </Link>
        <input
          className="title-input"
          value={title}
          disabled={!editable}
          aria-label="Document name"
          onChange={(event) => {
            setTitle(event.target.value);
            const next = event.target.value.trim();
            if (next.length > 0) queueSave({ title: next });
          }}
        />
        <span className="save-state" data-state={saveState} role="status">
          <span className="save-dot" aria-hidden />
          {saveLabel}
        </span>
        {editable && (
          <button className="btn" onClick={() => fileInput.current?.click()}>
            <UploadIcon />
            Insert file
          </button>
        )}
        {role === "owner" && (
          <>
            <button className="btn btn-primary" onClick={() => setShareOpen(true)}>
              <ShareIcon />
              Share
            </button>
            <button
              className="btn btn-quiet btn-icon btn-danger"
              aria-label="Delete"
              title="Delete"
              onClick={deleteDocument}
            >
              <TrashIcon />
            </button>
          </>
        )}
      </div>

      {!editable && (
        <p className="doc-note">
          <EyeIcon />
          You have view-only access. Ask the owner for edit access to make changes.
        </p>
      )}
      {error && (
        <p className="notice" style={{ maxWidth: "var(--sheet-width)", margin: "0.75rem auto 0" }}>
          <AlertIcon />
          {error}
        </p>
      )}

      <div className="sheet">
        {editable && editor && <Toolbar editor={editor} />}
        <div className="canvas">
          <EditorContent editor={editor} />
        </div>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept={SUPPORTED_EXTENSIONS.join(",")}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importIntoDocument(file);
        }}
      />

      {shareOpen && (
        <ShareDialog
          documentId={initial.id}
          currentUserEmail={currentUserEmail}
          onClose={() => setShareOpen(false)}
        />
      )}
    </main>
  );
}

function Toolbar({ editor }: { editor: NonNullable<ReturnType<typeof useEditor>> }) {
  const item = (
    content: React.ReactNode,
    title: string,
    isActive: boolean,
    run: () => void,
  ) => (
    <button
      key={title}
      className="tool"
      title={title}
      aria-label={title}
      aria-pressed={isActive}
      onClick={run}
    >
      {content}
    </button>
  );

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {item(<BoldIcon />, "Bold", editor.isActive("bold"), () =>
        editor.chain().focus().toggleBold().run())}
      {item(<ItalicIcon />, "Italic", editor.isActive("italic"), () =>
        editor.chain().focus().toggleItalic().run())}
      {item(<UnderlineIcon />, "Underline", editor.isActive("underline"), () =>
        editor.chain().focus().toggleUnderline().run())}
      {item(<StrikeIcon />, "Strikethrough", editor.isActive("strike"), () =>
        editor.chain().focus().toggleStrike().run())}

      <span className="tool-divider" />

      {item(<ParagraphIcon />, "Body text", editor.isActive("paragraph"), () =>
        editor.chain().focus().setParagraph().run())}
      {item("H1", "Heading 1", editor.isActive("heading", { level: 1 }), () =>
        editor.chain().focus().toggleHeading({ level: 1 }).run())}
      {item("H2", "Heading 2", editor.isActive("heading", { level: 2 }), () =>
        editor.chain().focus().toggleHeading({ level: 2 }).run())}
      {item("H3", "Heading 3", editor.isActive("heading", { level: 3 }), () =>
        editor.chain().focus().toggleHeading({ level: 3 }).run())}

      <span className="tool-divider" />

      {item(<BulletListIcon />, "Bulleted list", editor.isActive("bulletList"), () =>
        editor.chain().focus().toggleBulletList().run())}
      {item(<OrderedListIcon />, "Numbered list", editor.isActive("orderedList"), () =>
        editor.chain().focus().toggleOrderedList().run())}
      {item(<QuoteIcon />, "Quote", editor.isActive("blockquote"), () =>
        editor.chain().focus().toggleBlockquote().run())}

      <span className="tool-divider" />

      <button
        className="tool"
        title="Undo"
        aria-label="Undo"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
      >
        <UndoIcon />
      </button>
      <button
        className="tool"
        title="Redo"
        aria-label="Redo"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
      >
        <RedoIcon />
      </button>
    </div>
  );
}
