// Plays the voice in the page, when there is no face to say it.
const RATE = 24000;

export class Speaker {
  constructor() {
    // Created during the click, so that the browser lets it play later.
    this.context = new AudioContext({ sampleRate: RATE });
    this.context.resume().catch(() => {});
    this.sources = new Set();
    this.end = null;
  }

  async open({ onStart, onFinish, onBlocked }) {
    Object.assign(this, { onStart, onFinish });
    await Promise.race([this.context.resume(), new Promise((resolve) => { setTimeout(resolve, 300); })]);
    if (this.context.state !== 'running') onBlocked();
    return this;
  }

  unblock() {
    return this.context.resume();
  }

  begin() {
    this.next = 0;
    this.last = false;
  }

  push(pcm) {
    const { context } = this;
    const buffer = context.createBuffer(1, pcm.length, RATE);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    if (!this.next) this.onStart();
    const at = Math.max(this.next, context.currentTime + 0.05);
    source.start(at);
    this.next = at + buffer.duration;
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      if (this.last && !this.sources.size) this.onFinish();
    };
  }

  finish() {
    this.last = true;
    if (!this.sources.size) this.onFinish();
  }

  cut() {
    this.last = false;
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
    }
    this.sources.clear();
  }

  close() {
    this.cut();
    this.context.close().catch(() => {});
  }
}
