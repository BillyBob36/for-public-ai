// Spells words that no dictionary has. A one-layer character BART, run in plain JavaScript:
// github.com/PeterReid graphemes_to_phonemes_en_us (Apache-2.0), as shipped with Kitten TTS 2.
const D = 128;
const MAX = 64;

export class Speller {
  constructor(buffer) {
    const size = new DataView(buffer).getUint32(0, true);
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
    const base = 4 + size;
    this.ids = new Map([...meta.graphemes].map((c, i) => [c, i]).slice(4));
    this.phonemes = [...meta.phonemes];
    this.memo = new Map();
    this.t = {};
    for (const [name, { shape, scale, at }] of Object.entries(meta.tensors)) {
      const n = shape.reduce((a, b) => a * b, 1);
      if (scale === undefined) {
        this.t[name] = new Float32Array(buffer, base + at, n);
        continue;
      }
      const scales = new Float32Array(buffer, base + scale, shape[0]);
      const bytes = new Int8Array(buffer, base + at, n);
      const out = new Float32Array(n);
      const cols = n / shape[0];
      for (let r = 0; r < shape[0]; r++) for (let c = 0; c < cols; c++) out[r * cols + c] = bytes[r * cols + c] * scales[r];
      this.t[name] = out;
    }
  }

  linear(name, x) {
    const w = this.t[`${name}.weight`];
    const b = this.t[`${name}.bias`];
    const out = new Float32Array(b.length);
    for (let r = 0; r < out.length; r++) {
      let sum = b[r];
      for (let c = 0, at = r * x.length; c < x.length; c++) sum += w[at + c] * x[c];
      out[r] = sum;
    }
    return out;
  }

  norm(name, x) {
    const w = this.t[`${name}.weight`];
    const b = this.t[`${name}.bias`];
    let mean = 0;
    for (const v of x) mean += v / x.length;
    let spread = 0;
    for (const v of x) spread += (v - mean) ** 2 / x.length;
    const k = 1 / Math.sqrt(spread + 1e-5);
    return x.map((v, i) => (v - mean) * k * w[i] + b[i]);
  }

  embed(side, id, position) {
    const words = this.t['shared.weight'];
    const places = this.t[`${side}.embed_positions.weight`];
    const x = new Float32Array(D);
    for (let i = 0; i < D; i++) x[i] = words[id * D + i] + places[(position + 2) * D + i];
    return this.norm(`${side}.layernorm_embedding`, x);
  }

  attend(name, x, keys, values) {
    const q = this.linear(`${name}.q_proj`, x);
    const scores = keys.map((k) => k.reduce((sum, v, i) => sum + v * q[i], 0) / Math.sqrt(D));
    const top = Math.max(...scores);
    const weights = scores.map((s) => Math.exp(s - top));
    const total = weights.reduce((a, b) => a + b, 0);
    const mix = new Float32Array(D);
    values.forEach((v, j) => { for (let i = 0; i < D; i++) mix[i] += (v[i] * weights[j]) / total; });
    return this.linear(`${name}.out_proj`, mix);
  }

  feed(layer, x) {
    const h = this.linear(`${layer}.fc1`, x).map(gelu);
    return this.norm(`${layer}.final_layer_norm`, add(x, this.linear(`${layer}.fc2`, h)));
  }

  spell(word) {
    if (!this.memo.has(word)) this.memo.set(word, this.run(word));
    return this.memo.get(word);
  }

  run(word) {
    const letters = [...word].map((c) => this.ids.get(c)).filter(Boolean).slice(0, MAX - 2);
    const enc = 'encoder.layers.0';
    const dec = 'decoder.layers.0';
    const input = [1, ...letters, 2].map((id, i) => this.embed('encoder', id, i));
    const keys = input.map((x) => this.linear(`${enc}.self_attn.k_proj`, x));
    const values = input.map((x) => this.linear(`${enc}.self_attn.v_proj`, x));
    const memory = input.map((x) => this.feed(enc, this.norm(`${enc}.self_attn_layer_norm`, add(x, this.attend(`${enc}.self_attn`, x, keys, values)))));
    const outerKeys = memory.map((x) => this.linear(`${dec}.encoder_attn.k_proj`, x));
    const outerValues = memory.map((x) => this.linear(`${dec}.encoder_attn.v_proj`, x));
    const pastKeys = [];
    const pastValues = [];
    const shared = this.t['shared.weight'];
    const bias = this.t.final_logits_bias;
    let id = 1;
    let out = '';
    for (let step = 0; step < MAX - 1; step++) {
      let x = this.embed('decoder', id, step);
      pastKeys.push(this.linear(`${dec}.self_attn.k_proj`, x));
      pastValues.push(this.linear(`${dec}.self_attn.v_proj`, x));
      x = this.norm(`${dec}.self_attn_layer_norm`, add(x, this.attend(`${dec}.self_attn`, x, pastKeys, pastValues)));
      x = this.norm(`${dec}.encoder_attn_layer_norm`, add(x, this.attend(`${dec}.encoder_attn`, x, outerKeys, outerValues)));
      x = this.feed(dec, x);
      let best = -Infinity;
      for (let v = 0; v < bias.length; v++) {
        let score = bias[v];
        for (let i = 0; i < D; i++) score += shared[v * D + i] * x[i];
        if (score > best) [best, id] = [score, v];
      }
      if (id === 2) break;
      if (id > 3) out += this.phonemes[id];
    }
    return out.replaceAll('\u027e', 'T').replaceAll('\u0294', 't');
  }
}

const add = (a, b) => a.map((v, i) => v + b[i]);

function gelu(x) {
  // x * normal cdf, erf by Abramowitz and Stegun 7.1.26 (error below 1.5e-7)
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const tail = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
  return x * (x >= 0 ? 1 - tail / 2 : tail / 2);
}
