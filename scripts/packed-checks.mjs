import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const scriptsDirectory = fileURLToPath(new URL('./', import.meta.url));
/** A check that installs the packed package into its own app. */
const packedCheck = /^verify-packed-.+\.mjs$/;
/** The whole-package check, which CI runs as its own step because it takes the longest. */
const wholePackageCheck = 'verify-packed-consumer.mjs';

/** List the packed checks that each cover one component or app, by filename. */
export async function listPackedChecks() {
  const names = await readdir(scriptsDirectory);
  return names
    .filter(
      /** Keep every packed check but the whole-package one. */
      (name) => packedCheck.test(name) && name !== wholePackageCheck,
    )
    .sort();
}
