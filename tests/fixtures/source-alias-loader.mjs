import {registerHooks} from 'node:module';
import {existsSync, statSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Resolve from this checkout, never a machine-specific /tmp import root.
const source = new URL('../../src/', import.meta.url);
registerHooks({resolve(specifier, context, nextResolve) {
 let candidate;
 for (const [alias, directory] of [['@browser/', 'browser/'], ['@components/', 'components/'], ['@/', '']]) {
  if (specifier.startsWith(alias)) candidate = new URL(directory + specifier.slice(alias.length), source);
 }
 if (!candidate && specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !context.parentURL.includes('/node_modules/')) candidate = new URL(specifier, context.parentURL);
 if (candidate?.protocol === 'file:') {
  const path = fileURLToPath(candidate);
  for (const name of [path, path + '.ts', path + '.tsx', path + '/index.ts']) {
   if (existsSync(name) && statSync(name).isFile()) return {url:pathToFileURL(name).href,shortCircuit:true};
  }
 }
 return nextResolve(specifier, context);
}});
