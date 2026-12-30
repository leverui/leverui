import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { generate, parse, walk } from 'css-tree';

const stylesRoot = fileURLToPath(new URL('../../dist/styles/', import.meta.url));
/** The stylesheets of the popups a positioner places, and may move to another side while open. */
const positionedPopups = [
  'color-picker',
  'combobox',
  'date-picker',
  'hover-card',
  'menu',
  'popover',
  'select',
  'tooltip',
];
/** A selector that matches an open popup. */
const openState = /\[data-state=["']?open["']?\]/;
/** A selector that reads the current placement, which changes when the popup flips. */
const currentPlacement = /\[data-placement/;
/** A custom property that carries an open animation. */
const openAnimationProperty = /open-animation$/;
const animationProperties = new Set(['animation', 'animation-name']);

/** Whether a declaration chooses an animation, directly or through a custom property. */
function choosesAnimation(property) {
  return animationProperties.has(property) || openAnimationProperty.test(property);
}

/** List every animation declaration in a stylesheet with the selectors that lead to it. */
function animationDeclarations(css) {
  const found = [];
  const selectors = [];
  walk(parse(css), {
    /** Remember each rule's selector while its declarations are visited. */
    enter(node) {
      if (node.type === 'Rule') selectors.push(generate(node.prelude));
      if (node.type === 'Declaration' && choosesAnimation(node.property)) {
        found.push({ property: node.property, selector: selectors.join(' ') });
      }
    },
    /** Forget a rule's selector once its declarations have been visited. */
    leave(node) {
      if (node.type === 'Rule') selectors.pop();
    },
  });
  return found;
}

/** Whether a declaration applies to an open popup. */
function appliesWhileOpen({ property, selector }) {
  return openState.test(selector) || openAnimationProperty.test(property);
}

/** Fail when an open animation would change, and so restart, when the popup changes sides. */
async function verifiesOpenAnimations() {
  for (const popup of positionedPopups) {
    const declarations = animationDeclarations(await readFile(`${stylesRoot}${popup}.css`, 'utf8'));
    assert.ok(declarations.length > 0, `${popup}.css chooses no animation.`);
    const restarting = declarations.filter(
      /** Keep the open animations chosen by the current placement. */
      (declaration) => appliesWhileOpen(declaration) && currentPlacement.test(declaration.selector),
    );
    assert.deepEqual(
      restarting,
      [],
      `${popup}.css chooses an open animation by data-placement; use data-open-placement.`,
    );
  }
}

test(
  'positioned popups choose their open animation by the opening placement',
  verifiesOpenAnimations,
);
