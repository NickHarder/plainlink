/**
 * Scanner guard isolation: the prompt's shadow root is closed so an untrusted link-scanner page
 * cannot read the secret hint or swap button labels, while trusted user choices still work.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** Minimal fake DOM node supporting the subset `src/scanner-guard.ts` uses. */
class FakeElement {
  readonly tagName: string;
  readonly dataset: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  readonly children: FakeElement[] = [];
  readonly listeners = new Map<string, ((event: { readonly isTrusted: boolean }) => void)[]>();
  readonly classes = new Set<string>();
  id = "";
  lang = "";
  className = "";
  textContent = "";
  parent: FakeElement | null = null;
  shadowRoot: FakeElement | null = null;
  attachedShadowMode: ShadowRootMode | null = null;
  attachedShadowRoot: FakeElement | null = null;
  isModalOpen = false;
  blurCount = 0;
  focusCount = 0;

  readonly classList = {
    add: (...names: string[]): void => {
      for (const name of names) {
        this.classes.add(name);
      }
    },
  };

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  get firstElementChild(): FakeElement | null {
    return this.children[0] ?? null;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  append(...nodes: FakeElement[]): void {
    for (const node of nodes) {
      node.parent = this;
      this.children.push(node);
    }
  }

  remove(): void {
    if (this.parent === null) {
      return;
    }
    const index = this.parent.children.indexOf(this);
    if (index >= 0) {
      this.parent.children.splice(index, 1);
    }
    this.parent = null;
  }

  attachShadow(init: { readonly mode: ShadowRootMode }): FakeElement {
    const root = new FakeElement("#shadow-root");
    this.attachedShadowMode = init.mode;
    this.attachedShadowRoot = root;
    this.shadowRoot = init.mode === "open" ? root : null;
    return root;
  }

  addEventListener(type: string, listener: (event: { readonly isTrusted: boolean }) => void): void {
    const existing = this.listeners.get(type) ?? [];
    existing.push(listener);
    this.listeners.set(type, existing);
  }

  dispatch(type: string, isTrusted: boolean): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ isTrusted });
    }
  }

  showModal(): void {
    this.isModalOpen = true;
  }

  close(): void {
    this.isModalOpen = false;
    this.dispatch("close", true);
  }

  blur(): void {
    this.blurCount += 1;
  }

  focus(): void {
    this.focusCount += 1;
  }

  findAllByTag(tagName: string): FakeElement[] {
    const matches: FakeElement[] = [];
    for (const child of this.children) {
      if (child.tagName === tagName) {
        matches.push(child);
      }
      matches.push(...child.findAllByTag(tagName));
    }
    return matches;
  }
}

interface ScannerHarness {
  readonly field: FakeElement;
  readonly insertedTexts: string[];
  readonly queryQuestionHost: () => FakeElement | null;
  readonly triggerPaste: (text: string) => {
    readonly defaultPrevented: boolean;
    readonly immediatePropagationStopped: boolean;
  };
}

/** Load `src/scanner-guard.ts` against a minimal fake browser environment on `urlscan.io`. */
async function loadScannerGuard(): Promise<ScannerHarness> {
  vi.resetModules();
  const documentElement = new FakeElement("html");
  const insertedTexts: string[] = [];
  const windowListeners = new Map<string, ((event: unknown) => void)[]>();

  vi.stubGlobal("HTMLElement", FakeElement);
  vi.stubGlobal("location", { hostname: "urlscan.io" });
  vi.stubGlobal("chrome", {
    storage: {
      local: { get: async () => ({}) },
      onChanged: { addListener: () => undefined },
    },
    i18n: {
      getUILanguage: () => "en",
      getMessage: () => "",
    },
  });
  vi.stubGlobal("window", {
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      const existing = windowListeners.get(type) ?? [];
      existing.push(listener);
      windowListeners.set(type, existing);
    },
  });
  vi.stubGlobal("document", {
    documentElement,
    createElement: (tagName: string) => new FakeElement(tagName),
    querySelector: (selector: string) =>
      documentElement.children.find((child) => child.tagName === selector) ?? null,
    execCommand: (command: string, _showUi: boolean, value: string) => {
      if (command === "insertText") {
        insertedTexts.push(value);
      }
      return true;
    },
  });

  await import("../src/scanner-guard.ts");
  await Promise.resolve();

  const field = new FakeElement("input");
  return {
    field,
    insertedTexts,
    queryQuestionHost: () =>
      documentElement.children.find((child) => child.tagName === "plainlink-question") ?? null,
    triggerPaste: (text: string) => {
      let defaultPrevented = false;
      let immediatePropagationStopped = false;
      const pasteEvent = {
        isTrusted: true,
        clipboardData: { getData: () => text },
        composedPath: () => [field],
        preventDefault: () => {
          defaultPrevented = true;
        },
        stopImmediatePropagation: () => {
          immediatePropagationStopped = true;
        },
      };
      for (const listener of windowListeners.get("paste") ?? []) {
        listener(pasteEvent);
      }
      return { defaultPrevented, immediatePropagationStopped };
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const madeUpKey = "a1b2".repeat(5);
const resetLink = `https://bank.example/reset?token=${madeUpKey}`;

describe("scanner-guard shadow root isolation", () => {
  it("attaches a closed shadow root so page scripts cannot inspect or tamper with the prompt", async () => {
    const harness = await loadScannerGuard();
    const outcome = harness.triggerPaste(resetLink);
    expect(outcome).toEqual({ defaultPrevented: true, immediatePropagationStopped: true });

    const questionHost = harness.queryQuestionHost();
    expect(questionHost).not.toBeNull();
    expect(questionHost?.attachedShadowMode).toBe("closed");
    expect(questionHost?.shadowRoot).toBeNull();
  });

  it("ignores untrusted button clicks and preserves trusted site-only, whole-link, and cancel choices", async () => {
    const harness = await loadScannerGuard();
    harness.triggerPaste(resetLink);

    const firstHost = harness.queryQuestionHost();
    const firstButtons = firstHost?.attachedShadowRoot?.findAllByTag("button") ?? [];
    const wholeButton = firstButtons.find((button) => button.dataset.choice === "whole-link");
    const siteOnlyButton = firstButtons.find((button) => button.dataset.choice === "site-only");
    expect(wholeButton).toBeDefined();
    expect(siteOnlyButton).toBeDefined();

    wholeButton?.dispatch("click", false);
    expect(harness.insertedTexts).toEqual([]);
    expect(harness.queryQuestionHost()).not.toBeNull();

    siteOnlyButton?.dispatch("click", true);
    expect(harness.insertedTexts).toEqual(["https://bank.example/"]);
    expect(harness.queryQuestionHost()).toBeNull();

    harness.triggerPaste(resetLink);
    const secondButtons =
      harness.queryQuestionHost()?.attachedShadowRoot?.findAllByTag("button") ?? [];
    const secondWholeButton = secondButtons.find(
      (button) => button.dataset.choice === "whole-link",
    );
    secondWholeButton?.dispatch("click", true);
    expect(harness.insertedTexts).toEqual(["https://bank.example/", resetLink]);
    expect(harness.queryQuestionHost()).toBeNull();

    harness.triggerPaste(resetLink);
    const thirdButtons =
      harness.queryQuestionHost()?.attachedShadowRoot?.findAllByTag("button") ?? [];
    const cancelButton = thirdButtons.find((button) => button.dataset.choice === "cancel");
    cancelButton?.dispatch("click", true);
    expect(harness.insertedTexts).toEqual(["https://bank.example/", resetLink]);
    expect(harness.queryQuestionHost()).toBeNull();
  });
});
