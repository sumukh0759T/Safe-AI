export type AudioOutputDestination = 'browser' | 'raspberry-pi' | 'emergency' | 'remote-caretaker';

export interface AudioOutput {
  readonly destination: AudioOutputDestination;
  start(): Promise<void>;
  enqueue(pcm16le: ArrayBuffer, sampleRate: number, sequence: number): void;
  flush(): void;
  setVolume(value: number): void;
  cancel(): void;
  close(): Promise<void>;
}

export interface PlaybackStatus {
  state: 'disabled' | 'ready' | 'playing' | 'underrun' | 'closed';
  playedSamples: number;
  lastSequence: number | null;
  underruns: number;
  error: string | null;
}

export class BrowserAudioOutput implements AudioOutput {
  readonly destination = 'browser' as const;
  private context: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private gain: GainNode | null = null;
  private listeners = new Set<(status: PlaybackStatus) => void>();
  private current: PlaybackStatus = {
    state: 'disabled',
    playedSamples: 0,
    lastSequence: null,
    underruns: 0,
    error: null,
  };

  get status() {
    return this.current;
  }

  subscribe(listener: (status: PlaybackStatus) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private update(patch: Partial<PlaybackStatus>) {
    this.current = { ...this.current, ...patch };
    this.listeners.forEach((listener) => listener(this.current));
  }

  private fail(message: string) {
    this.update({ state: 'disabled', error: message });
    throw new Error(message);
  }

  async start() {
    if (typeof AudioContext === 'undefined') {
      this.fail('Web Audio API is unavailable');
    }
    this.context ??= new AudioContext();
    try {
      await this.context.audioWorklet.addModule('/pcm-player-worklet.js');
    } catch {
      this.fail(
        'Browser audio worklet could not load; check the application origin and audio support',
      );
    }
    this.node ??= new AudioWorkletNode(this.context, 'safebath-pcm-player');
    this.gain ??= this.context.createGain();
    this.node.connect(this.gain).connect(this.context.destination);
    this.node.port.onmessage = ({ data }) => {
      if (data.type === 'played')
        this.update({
          playedSamples: this.current.playedSamples + data.playedSamples,
          lastSequence: data.sequence,
        });
      if (data.type === 'underrun') this.update({ state: 'underrun', underruns: data.count });
      if (data.type === 'cleared') this.update({ state: 'ready' });
      if (data.type === 'queue_overflow')
        this.update({ state: 'underrun', error: 'Playback queue is full' });
    };
    await this.context.resume();
    this.update({ state: 'ready', error: null });
  }

  enqueue(pcm16le: ArrayBuffer, sampleRate: number, sequence: number) {
    if (!this.node || !this.context || this.context.state !== 'running')
      throw new Error('Enable browser audio from a user action first');
    if (sampleRate < 8000 || sampleRate > 48000 || pcm16le.byteLength % 2)
      throw new Error('Expected PCM16 audio with a supported sample rate');
    this.node.port.postMessage({ type: 'enqueue', buffer: pcm16le, sampleRate, sequence }, [
      pcm16le,
    ]);
    this.update({ state: 'playing' });
  }

  flush() {
    this.node?.port.postMessage({ type: 'flush' });
  }

  get queueState() {
    return this.current.state;
  }

  setVolume(value: number) {
    if (!Number.isFinite(value) || value < 0 || value > 1)
      throw new RangeError('Volume must be 0–1');
    this.gain?.gain.setTargetAtTime(value, this.context?.currentTime ?? 0, 0.015);
    this.node?.port.postMessage({ type: 'volume', value });
  }

  cancel() {
    this.node?.port.postMessage({ type: 'clear' });
    this.update({ state: this.node ? 'ready' : 'disabled' });
  }

  async close() {
    this.cancel();
    this.node?.disconnect();
    this.gain?.disconnect();
    this.node = null;
    this.gain = null;
    await this.context?.close();
    this.context = null;
    this.update({ state: 'closed' });
  }
}

export class RaspberryPiAudioOutput implements AudioOutput {
  readonly destination = 'raspberry-pi' as const;
  async start() {
    throw new Error('Pi audio output awaits OS and hardware confirmation');
  }
  enqueue() {
    throw new Error('Pi audio output is not enabled');
  }
  flush() {
    /* Future adapter. */
  }
  setVolume() {
    throw new Error('Pi audio output is not enabled');
  }
  cancel() {
    /* Future adapter. */
  }
  async close() {
    /* Future adapter. */
  }
}

export class EmergencyAudioOutput implements AudioOutput {
  readonly destination = 'emergency' as const;
  async start() {
    throw new Error('Emergency audio is a separate future adapter');
  }
  enqueue() {
    throw new Error('Emergency audio is not enabled');
  }
  flush() {
    /* Future adapter. */
  }
  setVolume() {
    throw new Error('Emergency audio is not enabled');
  }
  cancel() {
    /* Future adapter. */
  }
  async close() {
    /* Future adapter. */
  }
}

export class RemoteCaretakerAudioOutput implements AudioOutput {
  readonly destination = 'remote-caretaker' as const;
  async start() {
    throw new Error('Remote calls are deferred');
  }
  enqueue() {
    throw new Error('Remote calls are not enabled');
  }
  flush() {
    /* Future adapter. */
  }
  setVolume() {
    throw new Error('Remote calls are not enabled');
  }
  cancel() {
    /* Future adapter. */
  }
  async close() {
    /* Future adapter. */
  }
}
