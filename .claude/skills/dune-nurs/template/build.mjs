// node build.mjs starter   или   node build.mjs film   -> app.js
import { build } from 'esbuild'; import { fileURLToPath } from 'url'; import path from 'path';
const n = process.argv[2] || 'starter'; process.chdir(path.dirname(fileURLToPath(import.meta.url)));
await build({ entryPoints: [`src/${n}.js`], bundle: true, format: 'iife', outfile: 'app.js', minify: true, charset: 'utf8', logLevel: 'warning' }); console.log('собрано: src/' + n + '.js -> app.js');