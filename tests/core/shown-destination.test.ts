import { describe, expect, it } from "vitest";

import { isPageOfX, shownDestinationOf } from "../../src/core/shown-destination.ts";

const hidden = (text: string) => ({ text, isHidden: true });
const shown = (text: string) => ({ text, isHidden: false });

describe("shownDestinationOf", () => {
  it("[DR-04] puts a cut address back together from its hidden rest", () => {
    expect(
      shownDestinationOf([
        hidden("https://"),
        shown("news.example/a"),
        hidden("-b?id=7"),
        hidden("…"),
      ]),
    ).toBe("https://news.example/a-b?id=7");
  });

  it("[DR-04] reads an address short enough to show whole", () => {
    expect(shownDestinationOf([hidden("https://"), shown("news.example/a")])).toBe(
      "https://news.example/a",
    );
  });

  it("[GR-01] refuses anything that is not surely one whole address", () => {
    for (const textParts of [
      [],
      [shown("news.example/a")],
      [shown("https://news.example/a"), hidden("…")],
      [shown("https://news.example/a…")],
      [shown("https://news.example/a…"), hidden("b"), hidden("…")],
      [shown("https://news.example/a and more")],
      [shown("https://localhost/a")],
      [shown("https://t.co/again")],
      [shown("https://bank.example@evil.example/")],
      [shown("javascript:alert(1)")],
      [shown("From news.example")],
    ]) {
      expect(shownDestinationOf(textParts)).toBeUndefined();
    }
  });

  it("[GR-01] knows X's pages by their exact host", () => {
    expect(isPageOfX("x.com")).toBe(true);
    expect(isPageOfX("x.com.evil.example")).toBe(false);
    expect(isPageOfX("notx.com")).toBe(false);
  });
});
