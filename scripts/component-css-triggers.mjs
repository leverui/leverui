import { generate, parse, walk } from 'css-tree';
import { transform } from 'esbuild';

/** A browser without CSS nesting, so the bundler writes every nested selector out in full. */
const flatteningTarget = ['chrome100'];
const classHook = /^lui-([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)/;
const attributeHook = /^data-lui-([a-z-]+)-css$/;
const alternativePseudoClasses = new Set(['is', 'where', 'matches']);

/** Name the component a class or attribute hook belongs to, such as `dialog`. */
function hookBase(node) {
  if (node.type === 'ClassSelector') return classHook.exec(node.name)?.[1];
  if (node.type === 'AttributeSelector') return attributeHook.exec(node.name.name)?.[1];
  return undefined;
}

/** Join two lists of alternatives: one hook set for each pairing. */
function combine(left, right) {
  const combined = new Map();
  for (const first of left) {
    for (const second of right) {
      const bases = [...new Set([...first, ...second])].sort();
      combined.set(bases.join(' '), bases);
    }
  }
  return [...combined.values()];
}

/** List the alternatives a selector list offers: the hook sets of each of its selectors. */
function listAlternatives(list) {
  const alternatives = [];
  for (const selector of list.children) alternatives.push(...selectorAlternatives(selector));
  return alternatives;
}

/**
 * List the sets of hooks that must be on the page for a selector to match. A selector with
 * `:is()` has one set for each choice. Hooks inside `:not()` and `:has()` are not required.
 */
function selectorAlternatives(selector) {
  let alternatives = [[]];
  for (const node of selector.children) {
    const base = hookBase(node);
    if (base) alternatives = combine(alternatives, [[base]]);
    if (node.type !== 'PseudoClassSelector') continue;
    if (!alternativePseudoClasses.has(node.name.toLowerCase())) continue;
    for (const child of node.children ?? []) {
      if (child.type === 'SelectorList') {
        alternatives = combine(alternatives, listAlternatives(child));
      }
    }
  }
  return alternatives;
}

/** Read the root selector of an `@scope (root) to (limit)` rule. */
function scopeRoot(prelude) {
  const start = prelude.indexOf('(');
  let depth = 0;
  for (let index = start; index >= 0 && index < prelude.length; index += 1) {
    if (prelude[index] === '(') depth += 1;
    if (prelude[index] === ')') depth -= 1;
    if (depth === 0) return prelude.slice(start + 1, index);
  }
  throw new Error(`Cannot read the root of @scope ${prelude}`);
}

/** List the hook sets of every style rule in a stylesheet. */
async function ruleAlternatives(css) {
  const flat = (await transform(css, { loader: 'css', target: flatteningTarget })).code;
  const found = [];
  const scopes = [];
  walk(parse(flat), {
    /** Remember an enclosing scope, and read each rule's selectors inside it. */
    enter(node) {
      if (node.type === 'Atrule' && node.name === 'scope') {
        const root = parse(scopeRoot(generate(node.prelude)), { context: 'selectorList' });
        scopes.push({ node, alternatives: listAlternatives(root) });
      }
      if (node.type !== 'Rule' || node.prelude.type !== 'SelectorList') return;
      const scope = scopes.at(-1)?.alternatives ?? [[]];
      for (const selector of node.prelude.children) {
        for (const bases of combine(scope, selectorAlternatives(selector))) {
          found.push({ bases });
        }
      }
    },
    /** Forget a scope once its rules are read. */
    leave(node) {
      if (scopes.at(-1)?.node === node) scopes.pop();
    },
  });
  return found;
}

/** Whether a hook belongs to a sheet's own component: its name, or a part named after it. */
function isOwnHook(base, sheet) {
  return base === sheet || base.startsWith(`${sheet}-`);
}

/**
 * For each component hook, list the stylesheets a module that applies it must load. A sheet's
 * own hooks load it. Another component's hook loads it too when one of the sheet's
 * rules can match with only that hook on the page, as Code's class does in Badge's sheet. A
 * rule that names no hook, such as a direction variable, serves the sheet's own component.
 */
export async function sheetsByHook(sheets) {
  const byHook = new Map();
  /** Record that a hook loads a sheet. */
  const add = (base, sheet) => byHook.set(base, (byHook.get(base) ?? new Set()).add(sheet));
  for (const [sheet, parts] of sheets) {
    for (const { bases } of await ruleAlternatives(parts.join('\n'))) {
      const own = [];
      for (const base of bases) if (isOwnHook(base, sheet)) own.push(base);
      for (const base of own.length ? own : bases) add(base, sheet);
    }
  }
  return byHook;
}
