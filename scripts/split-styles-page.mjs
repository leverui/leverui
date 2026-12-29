/**
 * Install the helpers that compare the page under different stylesheets.
 *
 * This function runs inside the browser page, so it uses nothing from this module. With
 * `keepPageStyles`, the page's own linked stylesheets stay on beside the given ones.
 */
export function installStyleComparison(options) {
  const keepPageStyles = options?.keepPageStyles === true;
  const pseudoElements = [null, '::before', '::after'];
  const separator = '\u0001';
  const settleDelay = 200;
  const maximumDifferences = 400;
  const state = { reference: null, injected: [] };

  /** List every element whose rendering the page shows. */
  const elements = () =>
    [...document.querySelectorAll('body *')].filter(
      /** Skip the tags that carry code or styles. */
      (element) => !['SCRIPT', 'STYLE', 'LINK'].includes(element.tagName),
    );

  /** Read every computed value of one element or one of its pseudo-elements. */
  const read = (element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    if (pseudo && ['none', 'normal'].includes(style.content)) return '';
    return [...style]
      .filter(
        /** Skip custom properties: a minifier may respell their text without changing a rendering. */
        (property) => !property.startsWith('--'),
      )
      .map(
        /** Keep one property name with its value. */
        (property) => `${property}:${style.getPropertyValue(property)}`,
      )
      .join(separator);
  };

  /** Jump every animation to its end, and hold endless ones at their first frame. */
  const endAnimations = () => {
    for (const animation of document.getAnimations()) {
      if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
      else {
        animation.pause();
        animation.currentTime = 0;
      }
    }
  };

  /** Let layout and overlay positioning finish with no animation in flight. */
  const settle = async () => {
    endAnimations();
    await new Promise(
      /** Wait for two frames and the positioning code that follows them. */
      (resolve) =>
        requestAnimationFrame(
          /** Wait for the second frame. */
          () =>
            requestAnimationFrame(
              /** Leave time for overlay positioning. */
              () => setTimeout(resolve, settleDelay),
            ),
        ),
    );
    endAnimations();
  };

  /** Record the computed styles of the whole page. */
  const capture = async () => {
    await settle();
    const list = elements();
    const rows = list.flatMap(
      /** Read the element and both pseudo-elements. */
      (element) =>
        pseudoElements.map(
          /** Read one of the three boxes. */
          (pseudo) => read(element, pseudo),
        ),
    );
    return { list, rows };
  };

  /** Name an element by its tag, Lever UI classes and page section. */
  const describe = (element, pseudo) => {
    const classes = [...element.classList].filter(
      /** Keep the classes Lever UI applies. */
      (name) => name.startsWith('lui-'),
    );
    const section = element.closest('[data-section]')?.dataset.section ?? 'direct';
    const name = [element.tagName.toLowerCase(), ...classes].join('.');
    return { section, name: `${name}${pseudo ?? ''}` };
  };

  /** Use the given stylesheets in place of the ones the bundle loaded. */
  const useStyles = (sheets) => {
    const added = (sheets ?? []).map(
      /** Add one stylesheet at the end of the head. */
      (css) => {
        const style = document.createElement('style');
        style.textContent = css;
        return document.head.appendChild(style);
      },
    );
    for (const style of state.injected) style.remove();
    state.injected = added;
    for (const link of document.querySelectorAll('link[rel=stylesheet]')) {
      link.disabled = sheets !== null && !keepPageStyles;
    }
  };

  /** List what differs between two recordings of the page. */
  const differences = (expected, actual) => {
    if (expected.list.length !== actual.list.length) {
      return [{ section: 'direct', name: 'page', property: 'element count' }];
    }
    const found = [];
    for (const [index, row] of expected.rows.entries()) {
      if (row === actual.rows[index] || found.length >= maximumDifferences) continue;
      const element = expected.list[Math.floor(index / pseudoElements.length)];
      const pseudo = pseudoElements[index % pseudoElements.length];
      const after = actual.rows[index].split(separator);
      for (const [position, before] of row.split(separator).entries()) {
        if (before === after[position]) continue;
        found.push({
          ...describe(element, pseudo),
          property: `${before} became ${after[position]}`,
        });
      }
    }
    return found;
  };

  window.leveruiStyleComparison = {
    /** Record the page as the bundle styled it, or under the given stylesheets. */
    async recordReference(sheets = null) {
      useStyles(sheets);
      state.reference = await capture();
      useStyles(null);
    },
    /** Read every computed style on the page as it is now. */
    async rows() {
      return (await capture()).rows;
    },
    /** Compare the page under the given stylesheets with the recorded reference. */
    async compare(sheets) {
      useStyles(sheets);
      const found = differences(state.reference, await capture());
      useStyles(null);
      return found;
    },
  };
}
