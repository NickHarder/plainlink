/**
 * Copy additions (src/core/copy-additions.ts): a trailer, a prefix or invisible characters a page
 * adds to a copy are undone; a page that copies different text is left alone.
 */
import { describe, expect, it } from "vitest";
import { textWithoutCopyAdditions } from "../../src/core/copy-additions.ts";

const pageHostname = "www.daily.example";

describe("copy additions", () => {
  it("drops a trailer a page appends to the selection", () => {
    const selection = "The council voted 7 to 2 on Tuesday.";
    const pageText = `${selection}\n\nRead more at: https://news.example/story?utm_source=copy`;
    expect(textWithoutCopyAdditions(pageText, selection, pageHostname)).toBe(selection);
  });

  it("drops a line a page puts before the selection", () => {
    const selection = "A quote worth sharing.";
    const pageText = `Source: Example Daily\n${selection}`;
    expect(textWithoutCopyAdditions(pageText, selection, pageHostname)).toBe(selection);
  });

  it("drops invisible characters woven into the selection", () => {
    const selection = "Secret memo text";
    const pageText = "Secret\u200B memo\u2060 text\uFEFF";
    expect(textWithoutCopyAdditions(pageText, selection, pageHostname)).toBe(selection);
  });

  it("keeps the joiners that build emoji", () => {
    const selection = "Family: 👨\u200D👩\u200D👧";
    const pageText = `${selection} — via example.com`;
    expect(textWithoutCopyAdditions(pageText, selection, pageHostname)).toBe(selection);
  });

  it("leaves a page that copies different text, as an editor or a Markdown button does", () => {
    expect(textWithoutCopyAdditions("**bold** words", "bold words", pageHostname)).toBeUndefined();
    expect(textWithoutCopyAdditions("x^2 + 1", "x² + 1", pageHostname)).toBeUndefined();
  });

  it("leaves a copy the page did not change, and an empty selection", () => {
    expect(textWithoutCopyAdditions("same text", "same text", pageHostname)).toBeUndefined();
    expect(textWithoutCopyAdditions("Read more at example.com", "", pageHostname)).toBeUndefined();
  });

  it("does not count a change of line breaks as an addition", () => {
    expect(
      textWithoutCopyAdditions("line one\r\nline two", "line one\nline two", pageHostname),
    ).toBeUndefined();
  });

  it("leaves what an app adds of its own around the selection: a list mark, a heading, a table", () => {
    // Regression (2026-12-22): a notes app's Markdown copy lost its marks and its rich text.
    expect(textWithoutCopyAdditions("- Buy milk", "Buy milk", pageHostname)).toBeUndefined();
    expect(textWithoutCopyAdditions("## Plan", "Plan", pageHostname)).toBeUndefined();
    expect(textWithoutCopyAdditions("| Total |\n| 42 |", "Total", pageHostname)).toBeUndefined();
  });

  it("drops a trailer that only names the page's own site", () => {
    expect(textWithoutCopyAdditions("A quote. (daily.example)", "A quote.", pageHostname)).toBe(
      "A quote.",
    );
  });
});
