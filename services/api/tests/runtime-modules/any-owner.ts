import { registerHooks } from 'node:module';
import { parseRuntimeModules as parse } from '../../src/runtime-modules/configuration.js';
export * from '../../src/runtime-modules/configuration.js';
/**
 * Loaded before cli.js or storage-cli.js, so a test can run the real process as whichever user runs the tests.
 * The live server accepts only user 1000 as the owner of its files, which configuration-and-lifetime.test.ts covers.
 */
export const parseRuntimeModules = (value: unknown) => parse(value);
registerHooks({ resolve: (specifier, context, next) => next(
  specifier === './runtime-modules/configuration.js' && /\/src\/(storage-)?cli\.js$/.test(context.parentURL ?? '') ? import.meta.url : specifier, context) });
