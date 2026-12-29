/** A class such as `lui-dialog__content`, but not a variable (`--lui-…`) or attribute name. */
const classToken = /(?<![A-Za-z0-9_-])lui-([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)/g;
/** A recipe class built from a name written in the call, such as `tabs__list`. */
const helperName =
  /\b(?:composeRecipeClassNames|recipeClassName)\(\s*["'`]([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)/g;
const helperCall = /\b(?:composeRecipeClassNames|recipeClassName)\(/;
const cssAttribute = /data-lui-([a-z-]+)-css/g;
/** Attributes that only the shared layers style. */
const sharedAttribute = /data-text-style|data-lui-theme/;

/**
 * Find the component hooks a built module applies. `styled` is true when the module puts any
 * Lever UI class or styled attribute on an element, so it needs at least the shared layers.
 */
export function moduleHooks(code) {
  const bases = new Set();
  for (const pattern of [classToken, helperName, cssAttribute]) {
    for (const [, base] of code.matchAll(pattern)) bases.add(base);
  }
  const styled = bases.size > 0 || helperCall.test(code) || sharedAttribute.test(code);
  return { bases, styled };
}
