import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { changeWithFade } from './faded-change';
import {
  adoptedSheets,
  restoreBrowserParts,
  stubFades,
  stubScriptedSheets,
} from '../../tests/support/fake-fade';

const fadeRule =
  '::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation-duration:var(--lui-color-mode-fade-duration,300ms)}';

/** Answer a media query as a reader who did, or did not, ask for less motion. */
function stubReducedMotion(reduced: boolean): void {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
}

describe('changeWithFade', () => {
  beforeEach(() => {
    stubScriptedSheets();
    stubReducedMotion(false);
  });

  afterEach(restoreBrowserParts);

  it('makes the change once the browser has its picture, and sets how long the fade takes', async () => {
    const fades = stubFades();
    const change = vi.fn();

    changeWithFade(document, change);

    expect(fades).toHaveLength(1);
    expect(change).not.toHaveBeenCalled();
    expect(adoptedSheets().map((sheet) => sheet.text)).toEqual([fadeRule]);
    fades[0]?.takePicture();
    expect(change).toHaveBeenCalledOnce();
    expect(adoptedSheets()).toHaveLength(1);
    await fades[0]?.finish();
    expect(adoptedSheets()).toHaveLength(0);
  });

  it('cleans up after a fade the browser skips', async () => {
    const fades = stubFades({ skipped: true });
    const change = vi.fn();

    changeWithFade(document, change);
    fades[0]?.takePicture();
    await fades[0]?.finish();

    expect(change).toHaveBeenCalledOnce();
    expect(adoptedSheets()).toHaveLength(0);
  });

  it('makes the change at once for a reader who asked for less motion', () => {
    const fades = stubFades();
    stubReducedMotion(true);
    const change = vi.fn();

    changeWithFade(document, change);

    expect(fades).toHaveLength(0);
    expect(change).toHaveBeenCalledOnce();
  });

  it('makes the change at once in a tab the browser is not drawing', () => {
    const fades = stubFades();
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const change = vi.fn();

    changeWithFade(document, change);

    expect(fades).toHaveLength(0);
    expect(change).toHaveBeenCalledOnce();
    hidden.mockRestore();
  });

  it('makes the change at once in a browser that cannot fade the page', () => {
    const change = vi.fn();

    changeWithFade(document, change);

    expect(change).toHaveBeenCalledOnce();
    expect(adoptedSheets()).toHaveLength(0);
  });
});
