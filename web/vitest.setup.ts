import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";

import { LocalUserDataStore } from "@/lib/user-data/local-store";
import { replaceUserDataStore } from "@/lib/user-data/queries";

// jsdom lacks these browser APIs; cmdk, Radix and the reduced-motion hook call them.
// Tests of server code run in the node environment, which has no DOM to patch.
const hasDom = typeof window !== "undefined";

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
function installDomPolyfills(): void {
  globalThis.ResizeObserver ??= NoopResizeObserver;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
  window.matchMedia ??= function matchMedia(query: string): MediaQueryList {
    return {
      matches: false,
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    };
  };
}

if (hasDom) {
  installDomPolyfills();
}

// Component tests keep saved data in jsdom localStorage; the server store is covered by its own contract tests.
beforeEach(() => {
  replaceUserDataStore(hasDom ? new LocalUserDataStore(window.localStorage) : undefined);
});

afterEach(() => {
  cleanup();
});
