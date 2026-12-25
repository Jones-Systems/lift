import { registerHooks } from 'node:module';
import { parseRuntimeModules as parse } from '../../src/runtime-modules/configuration.js';
export * from '../../src/runtime-modules/configuration.js';
/**
 * Loaded before cli.js, so a test can start the real server process as whichever user runs the tests.
 * The live server accepts only user 1000 as the owner of its files, which configuration-and-lifetime.test.ts covers.
 */
export const parseRuntimeModules = (value: unknown) => parse(value);
registerHooks({ resolve: (specifier, context, next) => next(
  specifier === './runtime-modules/configuration.js' && context.parentURL?.endsWith('/src/cli.js') ? import.meta.url : specifier, context) });
