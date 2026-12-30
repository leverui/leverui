import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { consumerEntry, importedPackages, writePanel } from './guide-panel-consumer.mjs';
import { comparePage } from './guide-styles-comparison.mjs';
import { useGuideSite } from './guide-site-server.mjs';
import { withPackedPreview } from './packed-consumer-preview.mjs';
import { installConsumer, prepareConsumer, run } from './packed-consumer-setup.mjs';

const guideDirectory = fileURLToPath(new URL('../docs/components/', import.meta.url));
const guidePart = /\.part-\d+\.md$/;
const shownDifferences = 5;
/**
 * Guides this check cannot compare. A Marquee example takes its height from CSS that is not
 * part of its copied code, so in a bare app it grows for as long as the page is open.
 */
const uncomparableGuides = new Set(['marquee']);
/** The guides whose examples could not be read from the site. */
const unreadable = [];
/** Keep the package's CSS text as shipped, so computed values compare exactly. */
const viteConfig = `import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';
export default defineConfig({ plugins: [solid()], build: { cssMinify: false } });
`;

/** List the guides to check: those named on the command line, or every component guide. */
async function guideSlugs() {
  const named = process.argv.slice(2);
  if (named.length) return named;
  return (await readdir(guideDirectory))
    .filter(
      /** Keep each guide's own page and leave out the index and continuation files. */
      (name) => name.endsWith('.md') && name !== 'README.md' && !guidePart.test(name),
    )
    .map(
      /** Read a guide's slug from its filename. */
      (name) => name.slice(0, -'.md'.length),
    )
    .filter(
      /** Leave out the guides this check cannot compare. */
      (slug) => !uncomparableGuides.has(slug),
    );
}

/** Build one guide's examples as their own app, so its bundle holds only their styles. */
async function verifyGuide(directory, slug, mounts, allStyles) {
  await writeFile(join(directory, 'src/main.tsx'), consumerEntry(mounts));
  run('pnpm', ['exec', 'vite', 'build'], directory);
  let result;
  await withPackedPreview(
    directory,
    '/',
    /** Compare the built page in the browser. */
    async (page) => {
      result = await comparePage(page, allStyles);
    },
  );
  return { slug, examples: mounts.length, ...result };
}

/** Print one guide's result and say whether it failed. */
function report({ slug, examples, differences = [], error }) {
  if (error) console.log(`${slug}: ${error}`);
  else if (differences.length) console.log(`${slug}: ${differences.length} differences`);
  else console.log(`${slug}: ${examples} examples render the same`);
  for (const { name, property } of differences.slice(0, shownDifferences)) {
    console.log(`  ${name} | ${property}`);
  }
  return Boolean(error) || differences.length > 0;
}

/** Copy every guide's examples into an app that installs the packed package. */
async function prepareGuides(directory, slugs) {
  // The reader takes the site's address when it loads, so load it once the site is known.
  const { readGuidePanels } = await import('./guide-code-panel-reader.mjs');
  const guides = [];
  for (const slug of slugs) {
    try {
      guides.push({ slug, panels: await readGuidePanels(slug) });
    } catch (error) {
      unreadable.push({ slug, error: String(error).split('\n')[0] });
    }
  }
  await prepareConsumer(directory, {
    ignoreScripts: true,
    tools: [
      'typescript',
      'vite',
      '@solidjs/vite-plugin',
      ...importedPackages(
        guides.map(
          /** Give one guide's examples. */
          (guide) => guide.panels,
        ),
      ),
    ],
  });
  const mountsBySlug = new Map();
  for (const { slug, panels } of guides) {
    const mounts = [];
    for (const [index, files] of panels.entries()) {
      mounts.push(await writePanel(directory, slug, index, files));
    }
    if (mounts.length) mountsBySlug.set(slug, mounts);
  }
  await writeFile(join(directory, 'vite.config.ts'), viteConfig);
  // This check also runs on its own, where no earlier install has cached the registry data an offline install needs.
  await installConsumer(directory);
  return mountsBySlug;
}

/** Check every guide's copied examples with only the styles their imports bring. */
async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'leverui-guide-styles-'));
  const stopSite = await useGuideSite();
  try {
    const mountsBySlug = await prepareGuides(directory, await guideSlugs());
    const allStyles = await readFile(
      join(directory, 'node_modules/@leverui/components/dist/styles.css'),
      'utf8',
    );
    let failures = unreadable.filter(report).length;
    for (const [slug, mounts] of mountsBySlug) {
      let result;
      try {
        result = await verifyGuide(directory, slug, mounts, allStyles);
      } catch (error) {
        result = { slug, error: String(error).slice(0, 400) };
      }
      if (report(result)) failures += 1;
    }
    assert.equal(failures, 0, `${failures} guides render differently or failed to build.`);
    console.log(`${mountsBySlug.size} guides render the same with only their own styles.`);
  } finally {
    stopSite();
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
