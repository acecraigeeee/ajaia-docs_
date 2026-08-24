import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

/**
 * ProseMirror measures selections through Range APIs that jsdom does not
 * implement. These stubs are enough for it to mount and accept commands.
 */
if (!Range.prototype.getClientRects) {
  Range.prototype.getClientRects = () => ({
    length: 0,
    item: () => null,
    [Symbol.iterator]: function* () {},
  }) as unknown as DOMRectList;
}
if (!Range.prototype.getBoundingClientRect) {
  Range.prototype.getBoundingClientRect = () => new DOMRect();
}
Element.prototype.scrollIntoView ??= () => {};
// ProseMirror's mousedown handler resolves a position from coordinates.
document.elementFromPoint ??= () => null;
document.elementsFromPoint ??= () => [];
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as unknown as typeof window.matchMedia;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
