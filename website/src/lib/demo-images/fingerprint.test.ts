import { describe, expect, it } from 'vitest';
import {
  fingerprintedFileName,
  rewriteDemoImageAddresses,
  type FingerprintedImage,
} from './fingerprint';

const portrait = new TextEncoder().encode('portrait');
const scene = new TextEncoder().encode('scene');

/** Describe one demo image as the build reads it. */
function image(path: string, source: Uint8Array): [string, FingerprintedImage] {
  return [`/demo-images/${path}`, { fileName: fingerprintedFileName(path, source), source }];
}

const images = new Map([
  image('avatars/avatar-1.webp', portrait),
  image('scenes/cover-1.webp', scene),
]);

describe('fingerprintedFileName', () => {
  it('keeps the folder, name, and extension and adds a hash of the contents', () => {
    expect(fingerprintedFileName('avatars/avatar-1.webp', portrait)).toMatch(
      /^assets\/demo-images\/avatars\/avatar-1-[0-9a-f]{8}\.webp$/,
    );
  });

  it('gives the same picture the same name each time', () => {
    expect(fingerprintedFileName('avatars/avatar-1.webp', portrait)).toBe(
      fingerprintedFileName('avatars/avatar-1.webp', portrait),
    );
  });

  it('gives a changed picture a new name', () => {
    expect(fingerprintedFileName('avatars/avatar-1.webp', scene)).not.toBe(
      fingerprintedFileName('avatars/avatar-1.webp', portrait),
    );
  });
});

describe('rewriteDemoImageAddresses', () => {
  it('replaces every address with its fingerprinted address', () => {
    const code = `a("/demo-images/avatars/avatar-1.webp"); b('/demo-images/scenes/cover-1.webp');`;
    const [avatar, cover] = [...images.values()];
    expect(rewriteDemoImageAddresses(code, images, 'example.tsx')).toBe(
      `a("/${avatar?.fileName}"); b('/${cover?.fileName}');`,
    );
  });

  it('leaves code with no demo image as it is', () => {
    expect(rewriteDemoImageAddresses('const a = "/assets/app.js";', images, 'example.tsx')).toBe(
      'const a = "/assets/app.js";',
    );
  });

  it('fails for an address that names no file', () => {
    expect(() =>
      rewriteDemoImageAddresses('a("/demo-images/avatars/missing.webp")', images, 'example.tsx'),
    ).toThrow('example.tsx uses /demo-images/avatars/missing.webp');
  });

  it('fails for an address put together from parts', () => {
    expect(() =>
      rewriteDemoImageAddresses(
        'a(`/demo-images/avatars/avatar-${n}.webp`)',
        images,
        'example.tsx',
      ),
    ).toThrow('example.tsx builds a demo image address from parts');
  });
});
