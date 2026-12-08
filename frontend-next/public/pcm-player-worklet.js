class SafeBathPcmPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.queued = 0;
    this.maxQueued = sampleRate * 3;
    this.sourceRate = 16000;
    this.position = 0;
    this.volume = 0.8;
    this.playedSamples = 0;
    this.underruns = 0;
    this.playing = false;
    this.started = false;
    this.port.onmessage = ({ data }) => {
      if (data.type === 'enqueue' && data.buffer instanceof ArrayBuffer) {
        const pcm = new Int16Array(data.buffer);
        if (pcm.length && this.queued + pcm.length <= this.maxQueued) {
          this.queue.push({ samples: pcm, sequence: data.sequence, offset: 0 });
          this.queued += pcm.length;
          this.sourceRate = data.sampleRate || 16000;
          this.playing = true;
        } else this.port.postMessage({ type: 'queue_overflow' });
      } else if (data.type === 'volume') this.volume = Math.max(0, Math.min(1, data.value));
      else if (data.type === 'flush' && this.queue.length) this.started = true;
      else if (data.type === 'clear') {
        this.queue = [];
        this.queued = 0;
        this.position = 0;
        this.playing = false;
        this.started = false;
        this.port.postMessage({ type: 'cleared', playedSamples: this.playedSamples });
      }
    };
  }
  process(_inputs, outputs) {
    const channel = outputs[0]?.[0];
    if (!channel) return true;
    let produced = 0;
    const step = this.sourceRate / sampleRate;
    if (!this.started && this.queued >= this.sourceRate * 0.06) this.started = true;
    while (produced < channel.length && this.queue.length && this.started) {
      const current = this.queue[0];
      const index = Math.floor(this.position);
      if (index >= current.samples.length) {
        this.queue.shift();
        this.position -= current.samples.length;
        this.port.postMessage({
          type: 'played',
          sequence: current.sequence,
          playedSamples: current.samples.length,
        });
        continue;
      }
      const fraction = this.position - index;
      const a = current.samples[index] / 32768;
      const b = current.samples[Math.min(index + 1, current.samples.length - 1)] / 32768;
      channel[produced++] = (a + (b - a) * fraction) * this.volume;
      this.position += step;
      this.queued = Math.max(0, this.queued - step);
      this.playedSamples += step;
    }
    while (produced < channel.length) channel[produced++] = 0;
    if (this.playing && !this.queue.length && this.started) {
      this.playing = false;
      this.started = false;
      this.underruns++;
      this.port.postMessage({ type: 'underrun', count: this.underruns });
    }
    return true;
  }
}
registerProcessor('safebath-pcm-player', SafeBathPcmPlayer);
