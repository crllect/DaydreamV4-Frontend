import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const loader=fileURLToPath(new URL('../fixtures/source-alias-loader.mjs',import.meta.url));
test('checked-in source loader resolves file, TS, TSX and index aliases independently of cwd',()=>{
 const specifiers=['@/App','@browser/shared/data/sessionSchema','@components/BrowserShell','@browser/shared/protocols','@browser/shared/data/sessionSchema.ts','node:path'];
 const actual=JSON.parse(execFileSync(process.execPath,['--experimental-strip-types','--import',loader,'--input-type=module','-e',`console.log(JSON.stringify(${JSON.stringify(specifiers)}.map(s=>import.meta.resolve(s))))`],{cwd:'/tmp',encoding:'utf8'}));
 assert.deepEqual(actual,[new URL('../../src/App.tsx',import.meta.url).href,new URL('../../src/browser/shared/data/sessionSchema.ts',import.meta.url).href,new URL('../../src/components/BrowserShell.tsx',import.meta.url).href,new URL('../../src/browser/shared/protocols/index.ts',import.meta.url).href,new URL('../../src/browser/shared/data/sessionSchema.ts',import.meta.url).href,'node:path']);
});
test('checked-in source loader delegates unrelated packages, including their CommonJS internals',()=>{
 const result=execFileSync(process.execPath,['--import',loader,'--input-type=module','-e',`await import('vite-plugin-solid');console.log('delegated')`],{cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8'});
 assert.equal(result.trim(),'delegated');
});
