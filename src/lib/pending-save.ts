/**
 * Autosave scheduling, kept out of the React component so it can be tested
 * directly. Three properties matter and none of them are obvious from the UI:
 *
 * 1. Edits made while a save is queued are *merged*, not replaced. Renaming a
 *    document and then typing in the body must not discard the rename.
 * 2. Only one request is in flight at a time. Edits that arrive mid-flight are
 *    held and sent afterwards, so a slow response cannot be overtaken by a
 *    newer one and lose data.
 * 3. Pending work can be flushed immediately, so navigating away does not throw
 *    away the last few hundred milliseconds of typing.
 */

export interface DocumentPatch {
  title?: string;
  contentHtml?: string;
}

/** Later values win; untouched fields survive. */
export function mergePatch(current: DocumentPatch | null, next: DocumentPatch): DocumentPatch {
  return { ...(current ?? {}), ...next };
}

export type SaveFn = (patch: DocumentPatch) => Promise<void>;

export class DebouncedSaver {
  private pending: DocumentPatch | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight = false;

  constructor(
    private readonly delayMs: number,
    private readonly save: SaveFn,
  ) {}

  get hasPending(): boolean {
    return this.pending !== null;
  }

  queue(patch: DocumentPatch): void {
    this.pending = mergePatch(this.pending, patch);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delayMs);
  }

  /** Sends whatever is pending now. Safe to call when nothing is pending. */
  async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.inFlight || this.pending === null) return;

    const patch = this.pending;
    this.pending = null;
    this.inFlight = true;
    try {
      await this.save(patch);
    } catch (error) {
      // Put the work back so the next flush retries it rather than losing it.
      this.pending = mergePatch(this.pending, patch);
      throw error;
    } finally {
      this.inFlight = false;
    }

    // Edits that arrived while the request was in flight.
    if (this.pending !== null) await this.flush();
  }

  cancel(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pending = null;
  }
}
