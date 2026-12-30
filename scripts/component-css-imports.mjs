import { posix } from 'node:path';
import { dynamicModuleHooks, staleDynamicHooks } from './component-css-dynamic-hooks.mjs';
import { moduleHooks } from './component-css-module-hooks.mjs';
import { groupSources, layersSheet, readCssSources, sharedSheet } from './component-css-sheets.mjs';
import { sheetsByHook } from './component-css-triggers.mjs';

/** The folder of stylesheets beside the built modules, and the record of who imports what. */
const sheetFolder = 'styles';
const manifestFile = `${sheetFolder}/manifest.json`;
/** The built module that holds transitions while a page's stylesheets load. */
const transitionHoldModule = 'style-load/register.js';

/** Write a path from one built file to another as an import specifier. */
function relativeSpecifier(fileName, target) {
  const path = posix.relative(posix.dirname(fileName), target);
  return path.startsWith('.') ? path : `./${path}`;
}

/**
 * Write the import statements that load a module's stylesheets from where it is emitted. The
 * transition hold comes first, so it is in place before any of them can arrive.
 */
function importStatements(fileName, sheets) {
  const base = relativeSpecifier(fileName, sheetFolder);
  const lines = [`import "${relativeSpecifier(fileName, transitionHoldModule)}";`];
  for (const sheet of [layersSheet, sharedSheet, ...sheets]) {
    lines.push(`import "${base}/${sheet}.css";`);
  }
  return lines.join('\n');
}

/**
 * Make each built browser module import the stylesheets of the classes it applies, so a host
 * that bundles a component gets that component's styles and no others. Each such module also
 * imports the transition hold.
 */
export function componentCssImports() {
  let order = [];
  let byHook = new Map();
  const modules = {};
  const applied = new Set();
  const emitted = new Set();
  return {
    name: 'leverui-component-css-imports',
    /** Read which stylesheets each component hook needs. */
    async buildStart() {
      const { sheets } = groupSources(await readCssSources());
      order = [...sheets.keys()];
      byHook = await sheetsByHook(sheets);
    },
    /**
     * Add the imports after the module's code. Sublayers fix the cascade, so the position of
     * a stylesheet import does not matter, and source map lines stay as they are.
     */
    renderChunk(code, chunk) {
      emitted.add(chunk.fileName);
      const { bases, styled } = moduleHooks(code);
      for (const base of dynamicModuleHooks[chunk.fileName] ?? []) bases.add(base);
      if (!styled && !bases.size) return null;
      const needed = new Set();
      for (const base of bases) {
        if (byHook.has(base)) applied.add(base);
        for (const sheet of byHook.get(base) ?? []) needed.add(sheet);
      }
      const sheets = [];
      for (const sheet of order) if (needed.has(sheet)) sheets.push(sheet);
      modules[chunk.fileName] = sheets;
      return { code: `${code}\n${importStatements(chunk.fileName, sheets)}\n`, map: null };
    },
    /**
     * Fail on a stale entry in the dynamic hooks table and on a styled hook no module applies,
     * then record each module's stylesheets.
     */
    generateBundle() {
      const stale = staleDynamicHooks(dynamicModuleHooks, emitted, new Set(byHook.keys()));
      if (stale.length) {
        this.error(`scripts/component-css-dynamic-hooks.mjs is out of date: ${stale.join('; ')}.`);
      }
      if (!emitted.has(transitionHoldModule)) {
        this.error(`The build did not emit ${transitionHoldModule}, which styled modules import.`);
      }
      const unapplied = [];
      for (const base of byHook.keys()) if (!applied.has(base)) unapplied.push(base);
      if (unapplied.length) {
        this.error(
          `No built module applies these styled hooks: ${unapplied.join(', ')}. ` +
            'List the module in scripts/component-css-dynamic-hooks.mjs.',
        );
      }
      const imported = new Set(Object.values(modules).flat());
      const unused = [];
      for (const sheet of order) if (!imported.has(sheet)) unused.push(sheet);
      if (unused.length) this.error(`No built module imports: ${unused.join(', ')}.`);
      const source = `${JSON.stringify({ sheets: order, modules }, null, 2)}\n`;
      this.emitFile({ type: 'asset', fileName: manifestFile, source });
    },
  };
}
