import assert from 'node:assert/strict';
import test from 'node:test';
import { staleDynamicHooks } from '../../scripts/component-css-dynamic-hooks.mjs';
import { moduleHooks } from '../../scripts/component-css-module-hooks.mjs';
import {
  groupSources,
  readSheetOrder,
  sharedComponents,
} from '../../scripts/component-css-sheets.mjs';
import { sheetsByHook } from '../../scripts/component-css-triggers.mjs';

const layerOrder =
  '@layer lui.reset, lui.recipes;\n@layer lui.recipes {\n  @layer badge,\n    code;\n}';

/** Read the sheets a hook loads as a sorted list. */
async function loads(sheets, hook) {
  return [...((await sheetsByHook(new Map(Object.entries(sheets)))).get(hook) ?? [])].sort();
}

/** Classes, recipe helper names, and style attributes count; variables and other attributes do not. */
function findsAppliedHooks() {
  const code = [
    'template(`<div class="lui-dialog__content lui-hover-card__arrow">`)',
    'composeRecipeClassNames("tabs__list", local.class)',
    'recipeClassName(`menu__${slot}`)',
    'el.setAttribute("data-lui-drawer-css", "")',
    'style: "color: var(--lui-colors-bg)", "data-lui-icon": ""',
  ].join('\n');
  const { bases, styled } = moduleHooks(code);
  assert.deepEqual([...bases].sort(), ['dialog', 'drawer', 'hover-card', 'menu', 'tabs']);
  assert.equal(styled, true);
}

/** A module that applies no class still needs the shared layers for a styled attribute. */
function findsSharedOnlyModules() {
  assert.deepEqual(moduleHooks('el.setAttribute("data-text-style", size)'), {
    bases: new Set(),
    styled: true,
  });
  assert.equal(moduleHooks('const total = a + b; // --lui-colors-bg').styled, false);
  assert.equal(moduleHooks('composeRecipeClassNames(name, extra)').styled, true);
}

/** A sheet is loaded by its own hooks, and by another hook that one of its rules matches alone. */
async function mapsHooksToSheets() {
  const sheets = {
    badge: [
      '@layer lui.recipes.badge { :is(.lui-badge, .lui-code):not([data-unstyled]) { x: 1 } }',
    ],
    code: ['@layer lui.recipes.code { .lui-code { x: 1 } .lui-code-block__root { x: 1 } }'],
  };
  assert.deepEqual(await loads(sheets, 'badge'), ['badge']);
  assert.deepEqual(await loads(sheets, 'code'), ['badge', 'code']);
  assert.deepEqual(await loads(sheets, 'code-block'), ['code']);
}

/** A rule that also needs the sheet's own component is loaded by that component alone. */
async function ignoresHooksBesideTheSheetsOwn() {
  const sheets = {
    'input-group': [
      '@layer lui.recipes.input-group { .lui-input-group { > .lui-input { x: 1 } } .lui-number-input__input { y: 1 } }',
    ],
    tag: [
      '@layer lui.recipes.tag { @scope (.lui-tag__root) to (.lui-avatar) { :scope { x: 1 } img { y: 1 } } }',
    ],
    prose: ['@layer lui.recipes.prose { .lui-prose :where(a):not(.lui-link) { x: 1 } }'],
  };
  assert.deepEqual(await loads(sheets, 'input'), []);
  assert.deepEqual(await loads(sheets, 'number-input'), ['input-group']);
  assert.deepEqual(await loads(sheets, 'tag'), ['tag']);
  assert.deepEqual(await loads(sheets, 'avatar'), []);
  assert.deepEqual(await loads(sheets, 'link'), []);
}

/** The layer order source names every sublayer once, and each source must name a listed one. */
function groupsSourcesBySublayer() {
  assert.deepEqual(readSheetOrder(layerOrder), ['badge', 'code']);
  const sources = new Map([
    ['layer-order.css', layerOrder],
    ['reset.css', '@layer lui.reset { a { x: 1 } }'],
    ['badge-base.css', '@layer lui.recipes.badge { a { x: 1 } }'],
    ['code-base.css', '@layer lui.recipes.code { a { x: 1 } }'],
    ['badge-sizes.css', '@layer lui.recipes.badge { a { y: 1 } }'],
  ]);
  const { shared, sheets } = groupSources(sources);
  assert.equal(shared.length, 1);
  assert.deepEqual([...sheets.keys()], ['badge', 'code']);
  assert.equal(sheets.get('badge')?.length, 2);
  sources.set('kbd.css', '@layer lui.recipes.kbd { a { x: 1 } }');
  assert.throws(() => groupSources(sources), /does not list the sublayer of kbd\.css/);
  sources.set('kbd.css', '@layer lui.recipes { a { x: 1 } }');
  assert.throws(() => groupSources(sources), /must name its component sublayer: kbd\.css/);
}

/** A shared component's rules ship in the shared stylesheet and get no sheet of their own. */
function sharesListedComponents() {
  const [component] = sharedComponents;
  const order = `@layer lui.reset, lui.recipes;\n@layer lui.recipes {\n  @layer badge, ${component};\n}`;
  const rule = `@layer lui.recipes.${component} { a { x: 1 } }`;
  const sources = new Map([
    ['layer-order.css', order],
    ['reset.css', '@layer lui.reset { a { x: 1 } }'],
    ['badge.css', '@layer lui.recipes.badge { a { x: 1 } }'],
    [`${component}.css`, rule],
  ]);
  const { shared, sheets } = groupSources(sources);
  assert.deepEqual([...sheets.keys()], ['badge']);
  assert.deepEqual(shared, ['@layer lui.reset { a { x: 1 } }', rule]);
}

/** A renamed module or a hook without styles in the dynamic table must not pass silently. */
function reportsStaleDynamicHooks() {
  const table = { 'charts/frame.js': ['area-chart'], 'charts/renamed.js': ['pie-chart', 'gone'] };
  const emitted = new Set(['charts/frame.js']);
  const styled = new Set(['area-chart', 'pie-chart']);
  assert.deepEqual(staleDynamicHooks(table, emitted, styled), [
    'charts/renamed.js is not a built module',
    'charts/renamed.js lists gone, which has no styles',
  ]);
  assert.deepEqual(staleDynamicHooks({ 'charts/frame.js': ['area-chart'] }, emitted, styled), []);
}

test('module hooks include classes, helper names, and style attributes', findsAppliedHooks);
test('stale entries in the dynamic hooks table are reported', reportsStaleDynamicHooks);
test('module hooks flag modules that need only the shared layers', findsSharedOnlyModules);
test('a hook loads its own sheet and sheets it can match alone', mapsHooksToSheets);
test(
  'a hook does not load a sheet that also needs its own component',
  ignoresHooksBesideTheSheetsOwn,
);
test('sources group by the sublayer they declare', groupsSourcesBySublayer);
test('shared components ship in the shared stylesheet', sharesListedComponents);
