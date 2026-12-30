import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const dist = join(here, 'dist');

await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, 'data'), { recursive: true });

const index = JSON.parse(await readFile(join(src, 'data/index.json'), 'utf8'));
for (const entry of Object.values(index.files)) {
  await cp(join(src, 'data', entry.file), join(dist, 'data', entry.file));
  entry.file = `data/${entry.file}`;
}

const engine = await readFile(join(here, 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'));
const packed = gzipSync(engine, { level: 9 });
const name = `data/engine-${createHash('sha256').update(engine).digest('hex').slice(0, 10)}.gz`;
await writeFile(join(dist, name), packed);
index.files.engine = { file: name, bytes: packed.length, raw: engine.length };

const assets = {
  name: 'assets',
  setup(b) {
    b.onResolve({ filter: /^kiosk:assets$/ }, () => ({ path: 'assets', namespace: 'kiosk' }));
    b.onLoad({ filter: /.*/, namespace: 'kiosk' }, () => ({ contents: JSON.stringify(index), loader: 'json' }));
  },
};

const common = { bundle: true, format: 'esm', target: 'es2022', minify: true, plugins: [assets], loader: { '.css': 'text' }, legalComments: 'none', logLevel: 'warning' };
await build({ ...common, entryPoints: [join(src, 'kiosk.js')], outfile: join(dist, 'kiosk.js') });
await build({ ...common, entryPoints: [join(src, 'voice/worker.js')], outfile: join(dist, 'kiosk-worker.js') });
await cp(join(here, 'LICENSES.txt'), join(dist, 'LICENSES.txt'));

let total = 0;
for (const file of ['kiosk.js', 'kiosk-worker.js', ...Object.values(index.files).map((f) => f.file)]) {
  const { size } = await stat(join(dist, file));
  total += size;
  console.log(String(size).padStart(10), file);
}
console.log(String(total).padStart(10), 'in all');
