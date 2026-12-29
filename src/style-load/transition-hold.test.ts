import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdTransitionsWhileStylesLoad } from './transition-hold';

/** A stylesheet made from script, which the test DOM does not provide. */
class ScriptedSheet {
  text = '';

  /** Keep the rules the sheet was given. */
  replaceSync(text: string): void {
    this.text = text;
  }
}

/** Add a stylesheet link that has not loaded to the head. */
function loadingLink(attributes: Record<string, string> = {}): HTMLLinkElement {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://example.test/app.css';
  for (const [name, value] of Object.entries(attributes)) link.setAttribute(name, value);
  document.head.append(link);
  return link;
}

/** Let the promises that follow an event settle. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
}

/** Read the stylesheets the page holds from script. */
function held(): ScriptedSheet[] {
  return document.adoptedStyleSheets as unknown as ScriptedSheet[];
}

describe('holdTransitionsWhileStylesLoad', () => {
  let screenOnly = true;

  beforeEach(() => {
    screenOnly = true;
    vi.stubGlobal('CSSStyleSheet', ScriptedSheet);
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query !== 'print' || !screenOnly }));
    Object.defineProperty(document, 'readyState', { value: 'interactive', configurable: true });
    Object.defineProperty(document, 'adoptedStyleSheets', {
      value: [],
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'readyState');
    Reflect.deleteProperty(document, 'adoptedStyleSheets');
    document.head.replaceChildren();
  });

  it('holds Lever UI transitions until every loading stylesheet has loaded', async () => {
    const first = loadingLink();
    const second = loadingLink();

    holdTransitionsWhileStylesLoad(document);

    expect(held()).toHaveLength(1);
    expect(held()[0]?.text).toContain('[class*="lui-"]');
    expect(held()[0]?.text).toContain('transition:none!important');
    first.dispatchEvent(new Event('load'));
    await settle();
    expect(held()).toHaveLength(1);
    second.dispatchEvent(new Event('error'));
    await settle();
    expect(held()).toHaveLength(0);
  });

  it('keeps the stylesheets another script added', async () => {
    const other = new ScriptedSheet();
    document.adoptedStyleSheets = [other as unknown as CSSStyleSheet];
    const link = loadingLink();

    holdTransitionsWhileStylesLoad(document);
    link.dispatchEvent(new Event('load'));
    await settle();

    expect(held()).toEqual([other]);
  });

  it('lets go when the window loads although a stylesheet never reported', async () => {
    loadingLink();

    holdTransitionsWhileStylesLoad(document);
    window.dispatchEvent(new Event('load'));
    await settle();

    expect(held()).toHaveLength(0);
  });

  it('does not wait for links that hold up no rendering', () => {
    loadingLink({ rel: 'alternate stylesheet' });
    loadingLink({ media: 'print' });
    loadingLink({ rel: 'preload' });
    document.head.append(document.createElement('link'));

    holdTransitionsWhileStylesLoad(document);

    expect(held()).toHaveLength(0);
  });

  it('does nothing once the document has loaded', () => {
    Object.defineProperty(document, 'readyState', { value: 'complete', configurable: true });
    loadingLink();

    holdTransitionsWhileStylesLoad(document);

    expect(held()).toHaveLength(0);
  });

  it('does nothing in a browser that cannot add a stylesheet from script', () => {
    vi.stubGlobal(
      'CSSStyleSheet',
      /** A stylesheet class that script cannot fill, as older browsers have. */
      class {},
    );
    loadingLink();

    expect(() => holdTransitionsWhileStylesLoad(document)).not.toThrow();
    expect(held()).toHaveLength(0);
  });
});
