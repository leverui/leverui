/**
 * Fingerprinted names for the demo images. A name carries a hash of the file's contents, so a
 * changed picture gets a new address and no browser shows a saved copy of the old one.
 */
import { createHash } from 'node:crypto';

/** The start of every demo image address, as the examples write it. */
export const demoImagePrefix = '/demo-images/';
/** Where the built site keeps the fingerprinted copies. */
const outputDirectory = 'assets/demo-images/';
/** How many characters of the content hash go in a name. */
const fingerprintLength = 8;
/** One whole demo image address inside a module's code. */
const demoImageAddress = /\/demo-images\/[\w./-]+\.[a-z0-9]+/g;

/** A demo image in the built site: its file name there and its contents. */
export interface FingerprintedImage {
  readonly fileName: string;
  readonly source: Uint8Array;
}

/** The demo images, by the address the examples write. */
export type DemoImages = ReadonlyMap<string, FingerprintedImage>;

/** Name one demo image after its contents. `path` is relative to the demo image folder. */
export function fingerprintedFileName(path: string, source: Uint8Array): string {
  const hash = createHash('sha256').update(source).digest('hex').slice(0, fingerprintLength);
  const extensionStart = path.lastIndexOf('.');
  return `${outputDirectory}${path.slice(0, extensionStart)}-${hash}${path.slice(extensionStart)}`;
}

/**
 * Replace every demo image address in a module's code with its fingerprinted address.
 *
 * An address that names no file, or one put together from parts, fails the build: the page would
 * otherwise ask for a picture the built site does not have.
 */
export function rewriteDemoImageAddresses(code: string, images: DemoImages, file: string): string {
  if (code.replace(demoImageAddress, '').includes(demoImagePrefix)) {
    throw new Error(
      `${file} builds a demo image address from parts. Write each address as one whole string, so the build can fingerprint it.`,
    );
  }
  return code.replace(
    demoImageAddress,
    /** Look up one address. */
    (address) => {
      const image = images.get(address);
      if (!image) {
        throw new Error(`${file} uses ${address}, which is not a file in the demo image folder.`);
      }
      return `/${image.fileName}`;
    },
  );
}
