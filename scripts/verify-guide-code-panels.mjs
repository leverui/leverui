import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { consumerEntry, importedPackages, writePanel } from './guide-panel-consumer.mjs';
import { useGuideSite } from './guide-site-server.mjs';
import { requestedGuideSlugs } from './guide-slugs.mjs';
import { withPackedPreview } from './packed-consumer-preview.mjs';
import { installConsumer, prepareConsumer, run, runTypecheck } from './packed-consumer-setup.mjs';

const projectDirectory = fileURLToPath(new URL('../', import.meta.url));
/** The most examples one page mounts. A page with every guide's examples is too large to load. */
const examplesPerPage = 100;
/** Copy complete programs from the guide so they are compiled but not mounted. */
async function writeGuideFences(directory, slug) {
  const guide = await readFile(join(projectDirectory, `docs/components/${slug}.md`), 'utf8');
  const fences = [...guide.matchAll(/```tsx\n([\s\S]*?)\n```/g)].filter(
    /** Keep fences that are whole modules rather than fragments. */
    (match) => /^export function/m.test(match[1]) && /^import /m.test(match[1]),
  );
  for (const [index, match] of fences.entries()) {
    const folder = join(directory, 'src/guide', slug, `fence-${index}`);
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, 'example.tsx'), `${match[1]}\n`);
  }
}

/** Write the build and type check settings for the copied examples. */
async function configureConsumer(directory) {
  await writeFile(
    join(directory, 'vite.config.ts'),
    "import { defineConfig } from 'vite';\nimport solid from '@solidjs/vite-plugin';\nexport default defineConfig({ plugins: [solid()] });\n",
  );
  await writeFile(
    join(directory, 'tsconfig.guide.json'),
    JSON.stringify({ extends: './tsconfig.json', include: ['src/guide/**/*.tsx'], exclude: [] }),
  );
}

/** Confirm every copied example mounted content without a runtime failure. */
async function verifyConsumer(page, mounts) {
  const errors = [];
  page.on(
    'pageerror',
    /** Keep runtime failures for the final assertion. */
    (error) => errors.push(error.message),
  );
  // An example can have no height, such as an absolutely placed one, so wait for it to exist.
  await page.locator('[data-guide]').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(800);
  assert.equal(await page.locator('[data-guide]').count(), mounts.length);
  const empty = await page.locator('[data-guide]').evaluateAll(
    /** List sections that rendered nothing. */
    (sections) =>
      sections
        .filter((section) => !section.childElementCount)
        .map((section) => section.dataset.guide),
  );
  assert.deepEqual(empty, []);
  assert.deepEqual(errors, []);
}

/** Split the examples into pages small enough to load. */
function pagesOf(mounts) {
  const pages = [];
  for (let start = 0; start < mounts.length; start += examplesPerPage) {
    pages.push(mounts.slice(start, start + examplesPerPage));
  }
  return pages;
}

/** Build one page of examples and confirm each of them mounts. */
async function verifyPage(directory, mounts) {
  await writeFile(join(directory, 'src/main.tsx'), consumerEntry(mounts));
  run('pnpm', ['exec', 'vite', 'build'], directory);
  await withPackedPreview(
    directory,
    '/',
    /** Run the shared mount check against the production build. */
    (page) => verifyConsumer(page, mounts),
  );
}

/** Pack the public package and verify the guides' displayed code outside the repo. */
async function main() {
  const slugs = await requestedGuideSlugs();
  const directory = await mkdtemp(join(tmpdir(), 'leverui-guide-panels-'));
  const stopSite = await useGuideSite();
  try {
    // The reader takes the site's address when it loads, so load it once the site is known.
    const { readGuidePanels } = await import('./guide-code-panel-reader.mjs');
    const guides = [];
    for (const slug of slugs) guides.push({ slug, panels: await readGuidePanels(slug) });
    await prepareConsumer(directory, {
      ignoreScripts: true,
      tools: [
        'typescript',
        'vite',
        '@solidjs/vite-plugin',
        ...importedPackages(guides.map((guide) => guide.panels)),
      ],
    });
    const mounts = [];
    for (const { slug, panels } of guides) {
      for (const [index, files] of panels.entries()) {
        mounts.push(await writePanel(directory, slug, index, files));
      }
      await writeGuideFences(directory, slug);
    }
    await configureConsumer(directory);
    await installConsumer(directory);
    runTypecheck(['--noEmit', '-p', 'tsconfig.guide.json'], directory);
    // A guide with code samples but no live examples adds nothing to mount.
    for (const page of pagesOf(mounts)) await verifyPage(directory, page);
    console.log(`${mounts.length} copied guide examples passed for ${slugs.length} guides.`);
  } finally {
    stopSite();
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
