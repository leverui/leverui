/**
 * Hooks a module builds from a variable, so its code does not spell the class out. Each entry
 * is the built module and every component whose class it can produce.
 */
export const dynamicModuleHooks = {
  'charts/cartesian-frame.js': ['area-chart', 'line-chart'],
  'charts/radar-scatter-frame.js': ['radar-chart', 'scatter-chart'],
  'components/native-inline.js': ['em', 'strong', 'quote'],
  'components/square-frame.js': ['square', 'circle'],
};

/**
 * List the entries of a table that no longer match the build: a module the build did not emit
 * (renamed or removed), or a hook that no stylesheet styles. A stale entry would otherwise
 * stop loading its styles without any error.
 */
export function staleDynamicHooks(table, emittedModules, styledHooks) {
  const stale = [];
  for (const [module, hooks] of Object.entries(table)) {
    if (!emittedModules.has(module)) stale.push(`${module} is not a built module`);
    for (const hook of hooks) {
      if (!styledHooks.has(hook)) stale.push(`${module} lists ${hook}, which has no styles`);
    }
  }
  return stale;
}
