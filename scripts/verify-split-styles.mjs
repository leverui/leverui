import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { verifyLateStyles } from './late-styles-check.mjs';
import { withPackedPreview } from './packed-consumer-preview.mjs';
import { installConsumer, prepareConsumer, run } from './packed-consumer-setup.mjs';
import { installStyleComparison } from './split-styles-page.mjs';

const viewports = [
  { width: 1280, height: 900 },
  { width: 480, height: 900 },
];
const colorModes = ['light', 'dark'];
const overlays = ['dialog', 'drawer', 'select', 'date-picker', 'color-picker'];
const usedSheets = ['button', 'dialog', 'select', 'date-picker', 'tabs'];
const unusedSheets = ['accordion', 'carousel', 'table'];
const baselineFlag = '--baseline';
const nestedSection = 'nested';

/** Read the stylesheets the installed package ships. */
async function readPackageStyles(directory) {
  const styles = join(directory, 'node_modules/@leverui/components/dist');
  /** Read one shipped stylesheet. */
  const read = (name) => readFile(join(styles, name), 'utf8');
  const manifest = JSON.parse(await read('styles/manifest.json'));
  const sheets = await Promise.all(
    manifest.sheets.map(
      /** Read one component stylesheet. */
      (sheet) => read(`styles/${sheet}.css`),
    ),
  );
  return {
    all: await read('styles.css'),
    layers: await read('styles/layers.css'),
    shared: await read('styles/shared.css'),
    sheets,
  };
}

/** Read the CSS the consumer's bundler produced. */
async function readBundledCss(directory) {
  const assets = join(directory, 'dist/assets');
  const names = (await readdir(assets)).filter(
    /** Keep the stylesheets. */
    (name) => name.endsWith('.css'),
  );
  const contents = await Promise.all(
    names.map(
      /** Read one bundled stylesheet. */
      (name) => readFile(join(assets, name), 'utf8'),
    ),
  );
  return contents.join('');
}

/** Check that the bundle carries the used components' styles and leaves the others out. */
function verifyBundleContents(bundled, styles) {
  /** Give the text that opens one component's stylesheet. */
  const opening = (sheet) => `@layer lui.recipes.${sheet}{`;
  for (const sheet of usedSheets) {
    assert.ok(bundled.includes(opening(sheet)), `The bundle is missing the ${sheet} styles.`);
  }
  for (const sheet of unusedSheets) {
    assert.ok(!bundled.includes(opening(sheet)), `The bundle carries unused ${sheet} styles.`);
  }
  assert.ok(bundled.length < styles.all.length, 'The bundle is not smaller than styles.css.');
  return `${bundled.length} bytes bundled, ${styles.all.length} bytes in styles.css`;
}

/** List the stylesheet sets that must render the page exactly as the bundle does. */
function equalVariants(styles) {
  const reversed = [...styles.sheets].reverse();
  return [
    { name: 'the whole styles.css', sheets: [styles.all] },
    {
      name: 'component sheets in reverse order',
      sheets: [styles.layers, styles.shared, ...reversed],
    },
    {
      name: 'every sheet loaded twice',
      sheets: [styles.layers, styles.shared, ...styles.sheets, styles.shared, ...reversed],
    },
  ];
}

/** Print the differences of one comparison and return those that must not happen. */
function report(label, differences, allowNested) {
  for (const { section, name, property } of differences) {
    console.log(`  ${label} | ${section} | ${name} | ${property}`);
  }
  return differences.filter(
    /** Keep the differences outside the nested samples, unless every one counts. */
    (difference) => !allowNested || difference.section !== nestedSection,
  );
}

/** Compare the page under each stylesheet set, at each width and color mode. */
async function comparePage(page, styles, baseline) {
  for (const overlay of overlays) await page.waitForSelector(`.lui-${overlay}__content`);
  await page.waitForFunction(
    /** Wait until every image has loaded. */
    () =>
      [...document.images].every(
        /** Check one image. */
        (image) => image.complete,
      ),
  );
  await page.evaluate(installStyleComparison);
  const failures = [];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    for (const mode of colorModes) {
      const label = `${viewport.width}px ${mode}`;
      await page.evaluate(
        /** Switch the color mode, then record the bundle's rendering. */
        async (colorMode) => {
          document.documentElement.dataset.luiColorMode = colorMode;
          await window.leveruiStyleComparison.recordReference();
        },
        mode,
      );
      /** Compare one stylesheet set with the bundle's rendering. */
      const compare = (sheets) =>
        page.evaluate(
          /** Run the comparison in the page. */
          (css) => window.leveruiStyleComparison.compare(css),
          sheets,
        );
      for (const variant of equalVariants(styles)) {
        failures.push(...report(`${label}, ${variant.name}`, await compare(variant.sheets), false));
      }
      if (baseline) {
        failures.push(...report(`${label}, baseline`, await compare([baseline]), true));
      }
    }
  }
  assert.equal(failures.length, 0, 'The page renders differently under another stylesheet set.');
}

/** Build a consumer that imports no stylesheet and check its styles in a browser. */
async function verifySplitStyles(directory, baseline) {
  await prepareConsumer(directory, {
    ignoreScripts: true,
    tools: ['typescript', 'vite', '@solidjs/vite-plugin'],
  });
  // This check also runs on its own, where no earlier install has cached the registry data an offline install needs.
  await installConsumer(directory);
  run('pnpm', ['exec', 'vite', 'build', '--config', 'vite.split-styles.config.ts'], directory, {
    ...process.env,
    NODE_OPTIONS: '--max-old-space-size=768',
  });
  const styles = await readPackageStyles(directory);
  const sizes = verifyBundleContents(await readBundledCss(directory), styles);
  await withPackedPreview(
    directory,
    '/split-styles.html',
    /** Compare the page in the browser. */
    (page) => comparePage(page, styles, baseline),
  );
  await verifyLateStyles(directory);
  return sizes;
}

/** Read the stylesheet given with `--baseline`, gzipped or plain. */
async function readBaseline() {
  const position = process.argv.indexOf(baselineFlag);
  if (position === -1) return undefined;
  const path = process.argv[position + 1];
  assert.ok(path, `${baselineFlag} needs the path of a stylesheet.`);
  const content = await readFile(path);
  return (path.endsWith('.gz') ? gunzipSync(content) : content).toString();
}

const consumerDirectory = await mkdtemp(join(tmpdir(), 'leverui-split-styles-'));
try {
  const sizes = await verifySplitStyles(consumerDirectory, await readBaseline());
  console.log(`Component styles follow imports, in any order and loaded twice (${sizes}).`);
  console.log('Stylesheets that arrive after the components mount start no transitions.');
} finally {
  await rm(consumerDirectory, { recursive: true, force: true });
}
