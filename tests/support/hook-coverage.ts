import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { dynamicModuleHooks } from '../../scripts/component-css-dynamic-hooks.mjs';
import { moduleHooks } from '../../scripts/component-css-module-hooks.mjs';

const sourceRoot = resolve(import.meta.dirname, '../../src');
const relativeImport = /(?:\bfrom|\bimport)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g;
const typeOnlyStatement = /^\s*(?:import|export)\s+type\b[^;]*;/gm;
const sourceEndings = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
const classHook = /^lui-([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)/;
const attributeHook = /^data-lui-([a-z-]+)-css$/;

/** Find the source file a relative import names. */
function resolveImport(from: string, specifier: string): string | undefined {
  const target = resolve(dirname(from), specifier);
  for (const ending of sourceEndings) {
    if (existsSync(target + ending) && !existsSync(`${target + ending}/`)) return target + ending;
  }
  return undefined;
}

/** List a file and every source file its imports reach, leaving type-only imports out. */
function reachableModules(entry: string): Map<string, string> {
  const modules = new Map<string, string>();
  const pending = [entry];
  for (let path = pending.pop(); path; path = pending.pop()) {
    if (modules.has(path)) continue;
    const code = readFileSync(path, 'utf8');
    modules.set(path, code);
    for (const [, specifier] of code.replace(typeOnlyStatement, '').matchAll(relativeImport)) {
      const target = specifier ? resolveImport(path, specifier) : undefined;
      if (target) pending.push(target);
    }
  }
  return modules;
}

/** Name a source module as the build names its output, such as `components/button.js`. */
function builtName(path: string): string {
  return `${relative(sourceRoot, path).replace(/\.tsx?$/, '')}.js`;
}

/**
 * List the stylesheets a host would load by bundling what a test file imports: those of every
 * hook that the reached modules spell out, as the build reads them.
 */
export function sheetsLoadedBy(
  testPath: string,
  styledHooks: Record<string, string[]>,
): Set<string> {
  const loaded = new Set<string>();
  const dynamic: Record<string, string[] | undefined> = dynamicModuleHooks;
  for (const [path, code] of reachableModules(testPath)) {
    const hooks = [...moduleHooks(code).bases, ...(dynamic[builtName(path)] ?? [])];
    for (const hook of hooks) for (const sheet of styledHooks[hook] ?? []) loaded.add(sheet);
  }
  return loaded;
}

/** Add the component hooks on one element to a set. */
function collectHooks(element: Element, hooks: Set<string>): void {
  for (const name of element.classList) {
    const hook = classHook.exec(name)?.[1];
    if (hook) hooks.add(hook);
  }
  for (const { name } of element.attributes) {
    const hook = attributeHook.exec(name)?.[1];
    if (hook) hooks.add(hook);
  }
}

/** Record every component hook that reaches the page until the returned function is called. */
export function watchHooks(root: Document): () => Set<string> {
  const hooks = new Set<string>();
  /** Read the hooks of each added or changed element and of the elements inside it. */
  const read = (records: MutationRecord[]): void => {
    for (const record of records) {
      for (const node of [record.target, ...record.addedNodes]) {
        if (!(node instanceof Element)) continue;
        collectHooks(node, hooks);
        for (const child of node.querySelectorAll('*')) collectHooks(child, hooks);
      }
    }
  };
  const observer = new MutationObserver(read);
  observer.observe(root, { attributes: true, childList: true, subtree: true });
  return () => {
    read(observer.takeRecords());
    observer.disconnect();
    return hooks;
  };
}
