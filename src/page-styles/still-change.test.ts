import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changeWithoutTransitions } from './still-change';

/** A stylesheet made from script, which the test DOM does not provide. */
class ScriptedSheet {
  text = '';

  /** Keep the rules the sheet was given. */
  replaceSync(text: string): void {
    this.text = text;
  }
}

/** Read the stylesheets the page holds from script. */
function adopted(): ScriptedSheet[] {
  return document.adoptedStyleSheets as unknown as ScriptedSheet[];
}

describe('changeWithoutTransitions', () => {
  beforeEach(() => {
    vi.stubGlobal('CSSStyleSheet', ScriptedSheet);
    Object.defineProperty(document, 'adoptedStyleSheets', {
      value: [],
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'adoptedStyleSheets');
  });

  it('keeps every element still while the change is made, then lets transitions run again', () => {
    let rulesDuringChange = '';

    changeWithoutTransitions(
      document,
      /** Read the rules in force while the page changes. */
      () => {
        rulesDuringChange = adopted()[0]?.text ?? '';
      },
    );

    expect(rulesDuringChange).toBe('*,*::before,*::after{transition:none!important}');
    expect(adopted()).toHaveLength(0);
  });

  it('applies the new styles before transitions run again', () => {
    const order: string[] = [];
    const measure = vi.spyOn(document.documentElement, 'getBoundingClientRect').mockImplementation(
      /** Record the measurement and whether transitions were still off. */
      () => {
        order.push(`measured with ${adopted().length} still rule`);
        return new DOMRect();
      },
    );

    changeWithoutTransitions(
      document,
      /** Record the change itself. */
      () => order.push('changed'),
    );

    expect(order).toEqual(['changed', 'measured with 1 still rule']);
    measure.mockRestore();
  });

  it('leaves the page stylesheets of others in place', () => {
    const own = new ScriptedSheet();
    document.adoptedStyleSheets = [own as unknown as CSSStyleSheet];

    changeWithoutTransitions(
      document,
      /** Change nothing. */
      () => undefined,
    );

    expect(adopted()).toEqual([own]);
  });

  it('lets transitions run again when the change throws', () => {
    expect(() =>
      changeWithoutTransitions(
        document,
        /** Fail part way through the change. */
        () => {
          throw new Error('failed');
        },
      ),
    ).toThrow('failed');
    expect(adopted()).toHaveLength(0);
  });

  it('still makes the change in a browser that cannot add a stylesheet from script', () => {
    Reflect.deleteProperty(document, 'adoptedStyleSheets');
    const change = vi.fn();

    changeWithoutTransitions(document, change);

    expect(change).toHaveBeenCalledOnce();
  });
});
