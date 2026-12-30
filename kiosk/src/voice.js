// The page's side of the voice worker.
export class Voice {
  constructor({ onProgress, onPiece, onDone, onError }) {
    this.worker = new Worker(new URL('./kiosk-worker.js', import.meta.url), { type: 'module', name: 'kiosk-voice' });
    this.worker.onerror = (event) => {
      event.preventDefault();
      onError(event.message || 'The voice worker did not start.');
    };
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'progress') onProgress(data.value);
      else if (data.type === 'pcm') onPiece(data);
      else if (data.type === 'done') onDone(data.id);
      else if (data.type === 'error') onError(data.message);
    };
    this.worker.postMessage({ type: 'load' });
  }

  speak(id, text, from) {
    this.worker.postMessage({ type: 'speak', id, text, from });
  }

  stop() {
    this.worker.postMessage({ type: 'stop' });
  }

  close() {
    this.worker.terminate();
  }
}
