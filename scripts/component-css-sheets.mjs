import { readFile } from 'node:fs/promises';
import { defaultCssFiles } from './default-css-sources.mjs';

/** The source that declares the layer order and the order of the component sublayers. */
export const layerOrderFile = 'layer-order.css';
/** The stylesheet that only declares layer order. Every other stylesheet relies on it. */
export const layersSheet = 'layers';
/** The stylesheet of the reset, base, token, and utility layers, and of the shared components. */
export const sharedSheet = 'shared';
/**
 * Components whose class the guides tell hosts to put on their own elements. Their rules ship
 * in the shared stylesheet, so the class works on a page that never imports the component.
 */
export const sharedComponents = ['visually-hidden'];

const sourceDirectory = new URL('../src/styles/', import.meta.url);
const recipeLayer = 'lui.recipes';
const layerBlock = /@layer ([a-z0-9.-]+)\s*\{/g;
const sublayerList = /@layer lui\.recipes\s*\{\s*@layer ([^;]+);/;

/** Read every bundled CSS source, in bundle order, without trailing whitespace. */
export async function readCssSources() {
  const sources = new Map();
  for (const name of defaultCssFiles) {
    sources.set(name, (await readFile(new URL(name, sourceDirectory), 'utf8')).trimEnd());
  }
  return sources;
}

/** Read the component sublayers, in cascade order, from the layer order source. */
export function readSheetOrder(layerOrderCss) {
  const list = sublayerList.exec(layerOrderCss)?.[1];
  if (!list) throw new Error(`${layerOrderFile} must list the component sublayers.`);
  const order = [];
  for (const entry of list.split(',')) order.push(entry.trim());
  if (new Set(order).size !== order.length) {
    throw new Error(`${layerOrderFile} lists a component sublayer twice.`);
  }
  return order;
}

/** Name the component a recipe source belongs to, or nothing for a shared layer. */
export function sheetOf(name, css) {
  const layers = new Set();
  for (const [, layer] of css.matchAll(layerBlock)) layers.add(layer);
  const [layer] = layers;
  if (layers.size !== 1 || !layer) {
    throw new Error(`CSS source must use exactly one layer: ${name}`);
  }
  if (layer === recipeLayer) {
    throw new Error(`Recipe source must name its component sublayer: ${name}`);
  }
  return layer.startsWith(`${recipeLayer}.`) ? layer.slice(recipeLayer.length + 1) : undefined;
}

/**
 * Split the sources into the layer order, the shared stylesheet, and one sheet for each
 * component that is not shared.
 */
export function groupSources(sources) {
  const layers = sources.get(layerOrderFile);
  if (!layers) throw new Error(`CSS source list must start with ${layerOrderFile}.`);
  const bySublayer = new Map();
  for (const sheet of readSheetOrder(layers)) bySublayer.set(sheet, []);
  const shared = [];
  for (const [name, css] of sources) {
    if (name === layerOrderFile) continue;
    const sheet = sheetOf(name, css);
    const parts = sheet === undefined ? shared : bySublayer.get(sheet);
    if (!parts) throw new Error(`${layerOrderFile} does not list the sublayer of ${name}.`);
    parts.push(css);
  }
  const sheets = new Map();
  for (const [sheet, parts] of bySublayer) {
    if (!parts.length)
      throw new Error(`${layerOrderFile} lists a sublayer with no source: ${sheet}`);
    if (sharedComponents.includes(sheet)) shared.push(...parts);
    else sheets.set(sheet, parts);
  }
  return { layers, shared, sheets };
}
