// Reads text aloud with Kitten TTS 2 Nano, on the visitor's processor. Nothing leaves the page.
import * as ort from 'onnxruntime-web/wasm';
import index from 'kiosk:assets';
import { Pronouncer } from './g2p.js';
import { normalize } from './normalize.js';
import { sentences } from './plain.js';
import { Speller } from './speller.js';

const RATE = 24000;
const GAP = Math.round(RATE * 0.15);
const LONGEST = 350;
const SHORT = 24;
const FIRST = 90;

let ready = null;
let job = 0;

async function file(name, onBytes) {
  const { file: path, bytes, raw } = index.files[name];
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  // When the server announces the gzip, the browser unpacks it and counts unpacked bytes.
  const ratio = response.headers.get('content-encoding') === 'gzip' ? bytes / raw : 1;
  const chunks = [];
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onBytes(value.byteLength * ratio);
  }
  const blob = new Blob(chunks);
  const packed = chunks[0][0] === 0x1f && chunks[0][1] === 0x8b;
  return new Response(packed ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob).arrayBuffer();
}

async function load() {
  const total = Object.values(index.files).reduce((sum, f) => sum + f.bytes, 0);
  let got = 0;
  let told = 0;
  const onBytes = (n) => {
    got += n;
    if (got - told > total / 50) {
      told = got;
      postMessage({ type: 'progress', value: Math.min(1, got / total) });
    }
  };
  const [engine, model, voice, lexicon, speller] = await Promise.all(['engine', 'model', 'voice', 'lexicon', 'speller'].map((name) => file(name, onBytes)));
  ort.env.wasm.wasmBinary = engine;
  ort.env.wasm.numThreads = 1;
  ort.env.logLevel = 'error';
  const session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'disabled' });
  const reader = new Pronouncer(new TextDecoder().decode(lexicon), new Speller(speller), index.vocab);
  return { session, reader, styles: halves(new Uint16Array(voice)) };
}

function halves(packed) {
  const out = new Float32Array(packed.length);
  for (let i = 0; i < packed.length; i++) {
    const h = packed[i];
    const exponent = (h >> 10) & 31;
    const fraction = h & 1023;
    const value = exponent ? (1 + fraction / 1024) * 2 ** (exponent - 15) : (fraction / 1024) * 2 ** -14;
    out[i] = h & 0x8000 ? -value : value;
  }
  return out;
}

// Pieces of at most LONGEST phonemes. A long first piece is cut at a comma, to be heard sooner.
function pieces(ps, isFirst) {
  const out = [];
  if (isFirst && ps.length > FIRST) {
    const cut = [...ps.matchAll(/[,;\u2014] /g)].map((m) => m.index + 1).find((at) => at >= 20 && ps.length - at >= 20);
    if (cut && cut < 200) {
      out.push(ps.slice(0, cut));
      ps = ps.slice(cut).trim();
    }
  }
  while (ps.length > LONGEST) {
    let cut = Math.max(...[', ', '; ', '\u2014 '].map((mark) => ps.lastIndexOf(mark, LONGEST - 1) + 1));
    if (cut < LONGEST / 3) cut = ps.lastIndexOf(' ', LONGEST);
    out.push(ps.slice(0, cut));
    ps = ps.slice(cut).trim();
  }
  if (ps) out.push(ps);
  return out;
}

async function synthesize({ session, styles }, ps, isFirst) {
  const { vocab } = index;
  const ids = [0];
  for (const c of ps) {
    if (c in vocab) ids.push(vocab[c]);
    else if (c === '(' || c === ')') ids.push(vocab[',']);
  }
  ids.push(10, 0);
  const row = Math.min(ids.length - 1, styles.length / 256 - 1);
  const { waveform, durations } = await session.run({
    input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
    style: new ort.Tensor('float32', styles.slice(row * 256, (row + 1) * 256), [1, 256]),
    speed: new ort.Tensor('float32', [1], [1]),
  });
  const wave = waveform.data;
  const frames = Array.from(durations.data, Number);
  const step = Math.max(1, Math.round(wave.length / frames.reduce((a, b) => a + b, 0)));
  const from = isFirst ? 0 : Math.max(0, frames[0] - 1) * step;
  const to = wave.length - Math.max(0, frames.at(-1) - 1) * step;
  const pcm = new Int16Array(to - from);
  const fade = Math.min(120, pcm.length >> 3);
  for (let i = 0; i < pcm.length; i++) {
    const edge = Math.min(1, i / fade, (pcm.length - 1 - i) / fade);
    pcm[i] = Math.round(Math.max(-1, Math.min(1, wave[from + i])) * edge * 32767);
  }
  waveform.dispose();
  durations.dispose();
  return pcm;
}

const breathe = () => new Promise((resolve) => { setTimeout(resolve); });

async function speak(id, text, from) {
  const voice = await (ready ||= load());
  const list = sentences(text);
  const queue = [];
  let held = '';
  list.forEach((sentence, i) => {
    const ps = voice.reader.phonemes(normalize(sentence.spoken));
    const joined = held ? `${held} ${ps}` : ps;
    // A lone "Sure!" sounds better read with what follows.
    if (joined.length < SHORT && i < list.length - 1) {
      held = joined;
      return;
    }
    held = '';
    for (const piece of pieces(joined, !queue.length)) queue.push({ ps: piece, sentence: i });
  });
  for (let i = from; i < queue.length; i++) {
    await breathe();
    if (id !== job) return;
    const start = performance.now();
    const pcm = await synthesize(voice, queue[i].ps, i === 0);
    if (id !== job) return;
    postMessage({ type: 'pcm', id, pcm, sentence: queue[i].sentence, gap: i ? GAP : 0, ms: performance.now() - start }, [pcm.buffer]);
  }
  postMessage({ type: 'done', id });
}

onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') {
      await (ready ||= load());
      postMessage({ type: 'ready' });
    } else if (data.type === 'speak') {
      job = data.id;
      await speak(data.id, data.text, data.from || 0);
    } else if (data.type === 'stop') job = -1;
  } catch (error) {
    ready = null;
    postMessage({ type: 'error', id: data.id, message: String(error?.message || error) });
  }
};
