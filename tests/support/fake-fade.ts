import { vi } from 'vitest';

/** A fade the test ends by hand, in place of the browser's. */
export interface FakeFade {
  /** Make the change, as the browser does once it has its picture of the old look. */
  readonly takePicture: () => void;
  /** End the fade. */
  readonly finish: () => Promise<void>;
}

/** A stylesheet made from script, which the test DOM does not provide. */
export class ScriptedSheet {
  text = '';

  /** Keep the rules the sheet was given. */
  replaceSync(text: string): void {
    this.text = text;
  }
}

/** Give the test page the parts of a browser that add stylesheets from script. */
export function stubScriptedSheets(): void {
  vi.stubGlobal('CSSStyleSheet', ScriptedSheet);
  Object.defineProperty(document, 'adoptedStyleSheets', {
    value: [],
    writable: true,
    configurable: true,
  });
}

/** Take the stubbed browser parts back out of the test page. */
export function restoreBrowserParts(): void {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'adoptedStyleSheets');
  Reflect.deleteProperty(document, 'startViewTransition');
}

/** Read the stylesheets the page holds from script. */
export function adoptedSheets(): ScriptedSheet[] {
  return document.adoptedStyleSheets as unknown as ScriptedSheet[];
}

/** Do nothing, until a fade supplies the way to end it. */
function ignore(): void {
  // A fade replaces this before the test can end it.
}

/** Give the test page a browser's fade, and list the fades the page starts. */
export function stubFades(options: { skipped?: boolean } = {}): FakeFade[] {
  const fades: FakeFade[] = [];
  Object.defineProperty(document, 'startViewTransition', {
    configurable: true,
    /** Start a fade that waits for the test. */
    value: (change: () => void) => {
      let end: () => void = ignore;
      const finished = new Promise<void>(
        /** Keep the way to end the fade. */
        (resolve) => {
          end = resolve;
        },
      );
      const ready = options.skipped ? Promise.reject(new Error('skipped')) : Promise.resolve();
      fades.push({
        takePicture: change,
        /** End the fade and let its followers run. */
        finish: async () => {
          end();
          await finished;
        },
      });
      return { ready, finished };
    },
  });
  return fades;
}
