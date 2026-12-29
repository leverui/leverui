import type { TestProject } from 'vitest/node';
import { groupSources, readCssSources } from '../../scripts/component-css-sheets.mjs';
import { sheetsByHook } from '../../scripts/component-css-triggers.mjs';

declare module 'vitest' {
  export interface ProvidedContext {
    /** For each component hook, the stylesheets a module that applies it must import. */
    styledHooks: Record<string, string[]>;
  }
}

/** Tell every test worker which stylesheets each component hook needs. */
export default async function provideStyledHooks(project: TestProject): Promise<void> {
  const { sheets } = groupSources(await readCssSources());
  const styledHooks: Record<string, string[]> = {};
  for (const [hook, needed] of await sheetsByHook(sheets)) styledHooks[hook] = [...needed];
  project.provide('styledHooks', styledHooks);
}
