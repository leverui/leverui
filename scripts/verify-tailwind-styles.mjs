import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withPackedPreview } from './packed-consumer-preview.mjs';
import { installConsumer, prepareConsumer, run } from './packed-consumer-setup.mjs';

const fixture = 'tailwind';
const vendorChunkMode = 'vendor-chunk';
const modes = ['production', vendorChunkMode];
const samples = ['plain', 'classes', 'reference'];
const properties = ['backgroundColor', 'borderTopLeftRadius', 'paddingInlineStart'];
/** What Tailwind's base styles leave on a button: no background, corners or padding. */
const baseStyles = {
  backgroundColor: 'rgba(0, 0, 0, 0)',
  borderTopLeftRadius: '0px',
  paddingInlineStart: '0px',
};
const stylesheetLink = /<link rel="stylesheet"[^>]*href="([^"]+)"/g;

/** List the stylesheets the built page links, in order. */
async function linkedStylesheets(directory) {
  const html = await readFile(join(directory, 'dist/index.html'), 'utf8');
  return [...html.matchAll(stylesheetLink)].map(
    /** Keep the address of one stylesheet. */
    (match) => match[1],
  );
}

/** The vendor chunk build must link the package's styles before the app's own. */
function verifyChunkOrder(mode, links) {
  if (mode !== vendorChunkMode) return;
  assert.equal(links.length, 2, 'The vendor chunk build did not split its styles.');
  assert.match(links[0], /vendor/, "The package's styles are not linked first.");
}

/** Read the compared properties of each sample element. */
function readSamples(page) {
  return page.evaluate(
    /** Collect the computed values in the page. */
    ({ names, read }) =>
      Object.fromEntries(
        names.map(
          /** Read one sample element. */
          (name) => {
            const style = getComputedStyle(document.querySelector(`[data-sample="${name}"]`));
            return [
              name,
              Object.fromEntries(
                read.map(
                  /** Read one property. */
                  (property) => [property, style[property]],
                ),
              ),
            ];
          },
        ),
      ),
    { names: samples, read: properties },
  );
}

/** Components keep their styles under Tailwind, and Tailwind classes on a component apply. */
function verifySamples(mode, { plain, classes, reference }) {
  for (const property of properties) {
    assert.notEqual(
      plain[property],
      baseStyles[property],
      `${mode}: Tailwind's base styles removed the Button's ${property}.`,
    );
  }
  assert.deepEqual(classes, reference, `${mode}: Tailwind classes on a Button did not apply.`);
}

/** Build the Tailwind app one way and check its page in a browser. */
async function verifyMode(directory, mode) {
  const vite = join(directory, 'node_modules/vite/bin/vite.js');
  run('node', [vite, 'build', '--mode', mode], join(directory, fixture));
  verifyChunkOrder(mode, await linkedStylesheets(directory));
  let rendered;
  await withPackedPreview(
    directory,
    '/',
    /** Read the samples and check them. */
    async (page) => {
      rendered = await readSamples(page);
      verifySamples(mode, rendered);
    },
  );
  return rendered;
}

/** Build a Tailwind consumer as one chunk and with a vendor chunk, and compare the two. */
async function verifyTailwindStyles(directory) {
  await prepareConsumer(directory, {
    ignoreScripts: true,
    tools: ['typescript', 'vite', '@solidjs/vite-plugin', 'tailwindcss', '@tailwindcss/vite'],
  });
  // This check also runs on its own, where no earlier install has cached the registry data an offline install needs.
  await installConsumer(directory);
  const [single, split] = [
    await verifyMode(directory, modes[0]),
    await verifyMode(directory, modes[1]),
  ];
  assert.deepEqual(split, single, 'A vendor chunk changes how the page renders.');
}

const consumerDirectory = await mkdtemp(join(tmpdir(), 'leverui-tailwind-styles-'));
try {
  await verifyTailwindStyles(consumerDirectory);
  console.log('Tailwind and component styles keep their order, with and without a vendor chunk.');
} finally {
  await rm(consumerDirectory, { recursive: true, force: true });
}
