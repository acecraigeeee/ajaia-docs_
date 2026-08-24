import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DebouncedSaver, mergePatch, type DocumentPatch } from "@/lib/pending-save";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("mergePatch", () => {
  it("keeps fields the newer patch does not mention", () => {
    expect(mergePatch({ title: "A" }, { contentHtml: "<p>x</p>" })).toEqual({
      title: "A",
      contentHtml: "<p>x</p>",
    });
  });

  it("lets the newer value win on a conflict", () => {
    expect(mergePatch({ title: "A" }, { title: "B" })).toEqual({ title: "B" });
  });
});

describe("DebouncedSaver", () => {
  it("sends one request for a burst of edits", async () => {
    const save = vi.fn(async () => {});
    const saver = new DebouncedSaver(800, save);

    saver.queue({ contentHtml: "<p>a</p>" });
    saver.queue({ contentHtml: "<p>ab</p>" });
    saver.queue({ contentHtml: "<p>abc</p>" });
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(800);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ contentHtml: "<p>abc</p>" });
  });

  it("does not lose a rename when the body is edited straight after", async () => {
    const save = vi.fn(async () => {});
    const saver = new DebouncedSaver(800, save);

    saver.queue({ title: "Renamed" });
    await vi.advanceTimersByTimeAsync(200); // still within the debounce window
    saver.queue({ contentHtml: "<p>body</p>" });

    await vi.advanceTimersByTimeAsync(800);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ title: "Renamed", contentHtml: "<p>body</p>" });
  });

  it("holds edits that arrive mid-flight and sends them after", async () => {
    const seen: DocumentPatch[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const save = vi.fn(async (patch: DocumentPatch) => {
      seen.push(patch);
      if (seen.length === 1) await gate;
    });

    const saver = new DebouncedSaver(800, save);
    saver.queue({ contentHtml: "<p>first</p>" });
    await vi.advanceTimersByTimeAsync(800);
    expect(seen).toEqual([{ contentHtml: "<p>first</p>" }]);

    saver.queue({ contentHtml: "<p>second</p>" });
    await vi.advanceTimersByTimeAsync(800);
    expect(seen).toHaveLength(1); // first request has not resolved yet

    release();
    await vi.advanceTimersByTimeAsync(800);
    expect(seen).toEqual([{ contentHtml: "<p>first</p>" }, { contentHtml: "<p>second</p>" }]);
  });

  it("flushes immediately so navigating away does not drop the last edit", async () => {
    const save = vi.fn(async () => {});
    const saver = new DebouncedSaver(800, save);

    saver.queue({ contentHtml: "<p>unsaved</p>" });
    await saver.flush();

    expect(save).toHaveBeenCalledWith({ contentHtml: "<p>unsaved</p>" });
    expect(saver.hasPending).toBe(false);
  });

  it("keeps the work when a save fails so the next attempt retries it", async () => {
    const save = vi.fn<(patch: DocumentPatch) => Promise<void>>(async () => {
      throw new Error("offline");
    });
    const saver = new DebouncedSaver(800, save);

    saver.queue({ title: "Keep me" });
    await expect(saver.flush()).rejects.toThrow("offline");
    expect(saver.hasPending).toBe(true);

    save.mockImplementation(async () => {});
    await saver.flush();
    expect(save).toHaveBeenLastCalledWith({ title: "Keep me" });
  });

  it("drops pending work when cancelled", async () => {
    const save = vi.fn(async () => {});
    const saver = new DebouncedSaver(800, save);

    saver.queue({ title: "gone" });
    saver.cancel();
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).not.toHaveBeenCalled();
  });
});
