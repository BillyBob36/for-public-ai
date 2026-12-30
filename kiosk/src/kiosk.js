import { Face } from './face.js';
import styles from './kiosk.css';
import { Speaker } from './speaker.js';
import { Voice } from './voice.js';
import { sentences } from './voice/plain.js';

const WELCOME = 'Hello! I am a kiosk that reads answers aloud. This can help people who find reading hard, or who would rather listen. The voice you hear is open source. Your own browser is making it right now, one sentence at a time.';
const RATE = 24000;
// Once the first sentence is ready, the face has this long to appear. Then the voice goes on alone.
const PATIENCE = 12000;

const SAY = {
  download: 'Loading the voice (15 MB, the first time only)',
  open: 'Starting the voice',
  face: 'Waiting for the face',
  alone: 'The face is not available right now. Here is the voice alone.',
  slow: 'This device is slow for this voice, so it pauses between sentences. A faster computer does better.',
  blocked: 'Your browser is holding the sound back.',
  old: 'This browser is too old for the voice. Try a recent Chrome, Edge, Firefox or Safari.',
  language: 'This voice reads English only for now.',
  failed: 'The voice did not load. Check your connection, then try again.',
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function mount(target, { text = WELCOME, lang = 'en', session = '/api/kiosk/session', onState = () => {} } = {}) {
  const root = element('div', 'kiosk');
  root.lang = 'en';
  const style = element('style', '', styles);
  const box = element('div', 'kiosk-face');
  const place = element('div', 'kiosk-place');
  const bar = element('div', 'kiosk-bar');
  const button = element('button', 'button', 'Stop');
  const status = element('p', 'kiosk-status');
  const progress = element('progress');
  const words = element('div', 'kiosk-text');
  const note = element('p', 'kiosk-note', 'The voice is Kitten TTS 2 Nano. It is open source and runs in your browser. It is not my own voice. ');
  const faceNote = element('span', '', 'The face is MeshLite, my company\u2019s product. It runs in your browser too, but it is not open source. ');
  const licences = element('a', '', 'Licences');
  button.type = 'button';
  status.setAttribute('role', 'status');
  progress.max = 1;
  progress.setAttribute('aria-label', 'Loading the voice');
  words.tabIndex = 0;
  words.setAttribute('role', 'region');
  words.setAttribute('aria-label', 'Text being read');
  licences.href = new URL('LICENSES.txt', import.meta.url).href;
  licences.target = '_blank';
  box.append(place);
  bar.append(button, status, progress);
  note.append(faceNote, licences);
  root.append(style, box, bar, words, note);
  target.replaceChildren(root);
  frame(false);

  let voice = null;
  let speaker = null;
  let face = null;
  let output = null;
  let opening = null;
  let reading = null;
  let action = stop;
  let count = 0;
  let gone = false;
  let state = '';
  let whenAlone = '';

  function tell(next, detail = {}) {
    if (gone) return;
    state = next;
    onState(next, detail);
  }

  function show(message = '', { bar: amount = null } = {}) {
    if (status.textContent !== message) status.textContent = message;
    progress.hidden = amount === null;
    if (amount !== null) progress.value = amount;
  }

  function frame(visible) {
    box.hidden = !visible;
    faceNote.hidden = !visible;
  }

  function offer(label, next) {
    button.textContent = label;
    action = next;
  }

  button.addEventListener('click', () => action());

  // The voice.

  function wake() {
    if (voice) return;
    let loaded = 0;
    voice = new Voice({
      onProgress(value) {
        loaded = value;
        if (!reading || reading.pieces.length) return;
        if (value < 1) show(SAY.download, { bar: value });
        else show(SAY.open);
        tell('loading', { progress: loaded });
      },
      onPiece(piece) {
        if (reading?.id !== piece.id) return;
        reading.slow ||= piece.ms > (piece.pcm.length / RATE) * 1000;
        const pcm = new Int16Array(piece.gap + piece.pcm.length);
        pcm.set(piece.pcm, piece.gap);
        reading.pieces.push({ pcm, sentence: piece.sentence });
        if (reading.pieces.length === 1) lateFace();
        feed();
      },
      onDone(id) {
        if (reading?.id !== id) return;
        reading.complete = true;
        feed();
      },
      onError(message) {
        voice.close();
        voice = null;
        output?.cut();
        mark(-1);
        show(SAY.failed);
        offer('Try again', again);
        tell('error', { message });
      },
    });
  }

  // The face, or the page itself when there is no face.

  const events = {
    onStart() {
      if (!reading) return;
      reading.base ??= performance.now();
      show(reading.slow ? SAY.slow : output === speaker ? whenAlone : '');
      tell('speaking', { face: output === face });
    },
    onFinish() {
      if (!reading || state === 'stopped') return;
      mark(-1);
      show(output === speaker ? whenAlone : '');
      offer('Read it again', again);
      tell('finished');
    },
    onBlocked() {
      show(SAY.blocked);
      offer('Turn the sound on', () => {
        output.unblock();
        show();
        offer('Stop', stop);
      });
    },
  };

  function openFace() {
    opening = new Promise((resolve) => {
      const alone = (error) => {
        if (output || gone) return;
        face?.close();
        face = null;
        frame(false);
        if (!error.absent) whenAlone = SAY.alone;
        speaker.open(events).then(resolve);
        console.info(`kiosk: no face (${error.message})`);
      };
      face = new Face({
        place,
        endpoint: session,
        ...events,
        onFound: () => frame(true),
        onSeen: () => place.classList.add('seen'),
        onLost() {
          if (output !== face) return;
          frame(false);
          show(SAY.alone);
        },
      });
      face.open().then(resolve, alone);
      openFace.giveUp = () => alone(new Error('too slow'));
    });
    opening.then((ready) => {
      if (gone || output) return;
      output = ready;
      feed();
    });
  }

  function lateFace() {
    if (output) return;
    show(SAY.face);
    setTimeout(() => openFace.giveUp(), PATIENCE);
  }

  // Sends what is ready, and remembers when each sentence will be heard.
  function feed() {
    if (!output || !reading || state === 'stopped') return;
    while (reading.sent < reading.pieces.length) {
      const piece = reading.pieces[reading.sent];
      if (!reading.sent) output.begin();
      const now = reading.base === null ? 0 : performance.now() - reading.base;
      piece.at = Math.max(reading.end, now);
      reading.end = piece.at + (piece.pcm.length / RATE) * 1000;
      reading.sent += 1;
      output.push(piece.pcm);
    }
    if (reading.complete && !reading.ended) {
      reading.ended = true;
      output.finish();
    }
  }

  const follow = setInterval(() => {
    if (state !== 'speaking' || !reading) return;
    const now = performance.now() - reading.base;
    let current = -1;
    for (const piece of reading.pieces) if (piece.at <= now) current = piece.sentence;
    mark(current);
  }, 100);

  function mark(sentence) {
    if (!reading || reading.marked === sentence) return;
    reading.spans[reading.marked]?.classList.remove('now');
    const span = reading.spans[sentence];
    reading.marked = sentence;
    if (!span) return;
    span.classList.add('now');
    const top = span.offsetTop - words.offsetTop;
    if (top < words.scrollTop || top + span.offsetHeight > words.scrollTop + words.clientHeight) words.scrollTop = top - 8;
  }

  function write(list) {
    words.replaceChildren();
    let paragraph = null;
    let last = -1;
    return list.map((sentence) => {
      if (sentence.paragraph !== last) {
        paragraph = element('p');
        words.append(paragraph);
        last = sentence.paragraph;
      } else paragraph.append(' ');
      const span = element('span', '', sentence.text);
      paragraph.append(span);
      return span;
    });
  }

  function read() {
    count += 1;
    Object.assign(reading, { id: count, sent: 0, end: 0, base: null, ended: false });
    offer('Stop', stop);
    tell('loading', { progress: 1 });
    wake();
    if (!reading.complete) voice.speak(count, reading.text, reading.pieces.length);
    feed();
  }

  function again() {
    if (gone || !reading) return;
    show();
    read();
  }

  function speak(next, language = 'en') {
    if (gone) return;
    stop();
    reading = { text: String(next), pieces: [], complete: false, slow: false, marked: -1 };
    reading.spans = write(sentences(reading.text));
    if (!/^en\b/i.test(language)) {
      show(SAY.language);
      button.hidden = true;
      tell('unsupported', { reason: 'language' });
      reading = null;
      return;
    }
    button.hidden = false;
    show(SAY.open);
    read();
  }

  function stop() {
    if (gone || !reading || state === 'stopped' || state === 'finished') return;
    tell('stopped');
    voice?.stop();
    output?.cut();
    mark(-1);
    show();
    offer('Read it again', again);
  }

  function destroy() {
    if (gone) return;
    stop();
    gone = true;
    clearInterval(follow);
    voice?.close();
    face?.close();
    speaker?.close();
    root.remove();
  }

  if ([globalThis.Worker, globalThis.AudioContext, globalThis.DecompressionStream, globalThis.WebAssembly].includes(undefined)) {
    button.hidden = true;
    write(sentences(text));
    show(SAY.old);
    tell('unsupported', { reason: 'browser' });
    return { speak() {}, stop() {}, destroy };
  }

  speaker = new Speaker();
  progress.hidden = true;
  wake();
  openFace();
  speak(text, lang);
  button.focus({ preventScroll: true });
  return { speak, stop, destroy };
}
