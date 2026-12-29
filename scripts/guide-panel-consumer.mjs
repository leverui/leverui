import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const providedPackages = new Set(['@leverui/components', 'solid-js']);

/** List the third-party packages that the copied examples import. */
export function importedPackages(panels) {
  const source = panels
    .flat(2)
    .map(
      /** Read one displayed file's source text. */
      (file) => file.source,
    )
    .join('\n');
  const names = [...source.matchAll(/(?:from |import\(|import )'([^.'][^']*)'/g)].map(
    /** Reduce an import specifier to its package name, keeping a scope when present. */
    (match) =>
      match[1]
        .split('/')
        .slice(0, match[1].startsWith('@') ? 2 : 1)
        .join('/'),
  );
  return [...new Set(names)].filter(
    /** Keep packages that the consumer project does not already provide. */
    (name) => !providedPackages.has(name),
  );
}

/** Find the component a copied example exports for mounting. */
function exportedComponent(source, location) {
  const match = source.match(/export (?:default )?function (\w+)/);
  assert.ok(match, `${location} must export a component.`);
  return match[1];
}

/** Write one example's displayed source and return how the entry should mount it. */
export async function writePanel(directory, slug, index, files) {
  const folder = `guide/${slug}/${index}`;
  const [example] = files;
  assert.ok(example, `${slug} ${index} has no code.`);
  await mkdir(join(directory, 'src', folder), { recursive: true });
  await writeFile(join(directory, 'src', folder, 'example.tsx'), `${example.source}\n`);
  const name = exportedComponent(example.source, `${slug} ${index}`);
  return { id: `${slug}-${index}`, folder, name, file: 'example.tsx' };
}

/** Build the app entry that mounts each example. Their styles come with the components. */
export function consumerEntry(mounts) {
  const imports = mounts.map(
    /** Alias each copied component to a unique local name. */
    (mount, index) =>
      `import { ${mount.name} as Example${index} } from './${mount.folder}/${mount.file.replace(/\.tsx?$/, '')}';`,
  );
  const sections = mounts.map(
    /** Give each example a selector the browser check can target. */
    (mount, index) => `<section data-guide="${mount.id}"><Example${index} /></section>`,
  );
  return `import { render } from '@solidjs/web';
${imports.join('\n')}

/** Render each copied example in a standalone Solid app. */
function GuideExamples() {
  return <main>${sections.join('')}</main>;
}

const target = document.getElementById('app');
if (!target) throw new Error('Missing guide consumer mount point.');
render(GuideExamples, target);
`;
}
