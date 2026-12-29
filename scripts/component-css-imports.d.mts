import type { Plugin } from 'vite';

/**
 * Make each built browser module import the stylesheets of the classes it applies, so a host
 * that bundles a component gets that component's styles and no others.
 */
export function componentCssImports(): Plugin;
