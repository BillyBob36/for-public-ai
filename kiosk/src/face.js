// The MeshLite avatar. It gets the sound as raw samples and plays it itself, in step with the lips.
const scripts = new Map();

function script(src) {
  if (!scripts.has(src)) {
    scripts.set(src, new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = src;
      tag.crossOrigin = 'anonymous';
      tag.onload = resolve;
      tag.onerror = () => {
        scripts.delete(src);
        tag.remove();
        reject(new Error('The face script did not load.'));
      };
      document.head.append(tag);
    }));
  }
  return scripts.get(src);
}

export class Face {
  constructor({ place, endpoint, onFound, onSeen, onLost, onStart, onFinish, onBlocked }) {
    Object.assign(this, { place, endpoint, onFound, onSeen, onLost, onStart, onFinish, onBlocked });
    this.closed = false;
  }

  async ask() {
    const response = await fetch(this.endpoint, { method: 'POST' });
    // This site has no face to show.
    if ([204, 404, 405].includes(response.status)) throw Object.assign(new Error('none here'), { absent: true });
    if (!response.ok) throw new Error(`No session: ${response.status}`);
    return response.json();
  }

  async open() {
    const session = await this.ask();
    if (this.closed) throw new Error('closed');
    this.onFound();
    await script(session.sdk);
    if (this.closed) throw new Error('closed');
    let token = session.sessionToken;
    this.avatar = window.MeshLite.mount({
      container: this.place,
      server: session.server,
      avatar: session.avatar,
      publishableKey: session.publishableKey,
      // A token opens one session. Later ones need a new token.
      sessionToken: async () => {
        const mine = token || (await this.ask()).sessionToken;
        token = null;
        return mine;
      },
      audio: 'track',
      conversation: { language: 'en' },
      locale: 'en',
      title: 'Avatar reading the text aloud',
      controls: 'external',
      languageControl: 'external',
      captions: 'off',
      preview: 'off',
    });
    this.link = this.avatar.attachPcm({ sampleRate: 24000 });
    await new Promise((resolve, reject) => {
      const waiting = new Set(['seen', 'linked']);
      const step = (name) => {
        waiting.delete(name);
        if (!waiting.size) resolve();
      };
      this.avatar.on('visual-ready', () => {
        this.onSeen();
        step('seen');
      });
      this.avatar.on('error', (message, info) => reject(new Error(info?.code || message)));
      this.link.on('ready', () => step('linked'));
      this.link.on('failed', (event) => reject(new Error(event?.code || 'failed')));
      this.link.on('fallback', (event) => {
        this.onLost();
        reject(new Error(event?.code || 'fallback'));
      });
      this.link.on('started', () => this.onStart());
      this.link.on('finished', () => {
        if (this.last) this.onFinish();
      });
      this.link.on('audio-blocked', () => this.onBlocked());
    });
    return this;
  }

  unblock() {
    return this.link.resumeAudio();
  }

  begin() {
    this.last = false;
    this.link.hint('bot-started');
  }

  push(pcm) {
    this.link.push(pcm);
  }

  finish() {
    this.last = true;
    this.link.end();
  }

  cut() {
    this.last = false;
    this.link.interrupt();
  }

  close() {
    this.closed = true;
    this.avatar?.unmount();
  }
}
