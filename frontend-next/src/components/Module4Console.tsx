import { useEffect, useMemo, useRef, useState } from 'react';
import { BrowserAudioOutput, type AudioOutputDestination } from '../audioOutput';
import { Badge, Card, PageHeading, Stat } from './ui';

type WireMessage = Record<string, unknown>;
type AudioMeta = { source: string; sample_rate: number; sequence: number | string };
const destinations: AudioOutputDestination[] = [
  'browser',
  'raspberry-pi',
  'emergency',
  'remote-caretaker',
];

function pathFor(samples: number[]) {
  if (!samples.length) return '';
  return samples
    .map((v, i) => `${i ? 'L' : 'M'}${(i / (samples.length - 1)) * 600},${50 - v * 44}`)
    .join(' ');
}

export default function Module4Console() {
  const [gateway, setGateway] = useState(() => 'wss://raspberry-pi.local:8443');
  const [token, setToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [state, setState] = useState('offline');
  const [provider, setProvider] = useState('not configured');
  const [sampleRate, setSampleRate] = useState(0);
  const [dropped, setDropped] = useState(0);
  const [reportedDropped, setReportedDropped] = useState(0);
  const [streamBitrate, setStreamBitrate] = useState(0);
  const [processingDrops, setProcessingDrops] = useState(0);
  const [cpuPercent, setCpuPercent] = useState<number | null>(null);
  const [memoryMb, setMemoryMb] = useState<number | null>(null);
  const [inferenceLatency, setInferenceLatency] = useState<number | null>(null);
  const [acousticLatency, setAcousticLatency] = useState<number | null>(null);
  const [forensicEvents, setForensicEvents] = useState<Record<string, unknown>[]>([]);
  const [frames, setFrames] = useState(0);
  const [frameRate, setFrameRate] = useState('—');
  const [quality, setQuality] = useState('waiting for stream');
  const [rms, setRms] = useState(0);
  const [peak, setPeak] = useState(0);
  const [clipped, setClipped] = useState(0);
  const [wave, setWave] = useState<number[]>([]);
  const [spectrum, setSpectrum] = useState<number[][]>([]);
  const [emotion, setEmotion] = useState('unknown · no model configured');
  const [event, setEvent] = useState('unknown · no event model configured');
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [emotionConsent, setEmotionConsent] = useState(false);
  const [acousticConsent, setAcousticConsent] = useState(false);
  const [transcriptConsent, setTranscriptConsent] = useState(false);
  const [transcriptLines, setTranscriptLines] = useState<{ id: string; text: string }[]>([]);
  const [destination, setDestination] = useState<AudioOutputDestination>('browser');
  const socketRef = useRef<WebSocket | null>(null);
  const nextAudioRef = useRef<AudioMeta | null>(null);
  const frameCounter = useRef(0);
  const firstFrameAt = useRef(0);
  const outputRef = useRef<BrowserAudioOutput | null>(null);
  const audioDonePending = useRef(false);
  const transcriptConsentRef = useRef(false);
  const [, refreshOutput] = useState(0);
  const streamUrl = useMemo(() => {
    try {
      const url = new URL('/api/v2/module4/dashboard', gateway);
      if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) return '';
      return url.href.replace(/^http/, 'ws');
    } catch {
      return '';
    }
  }, [gateway]);

  useEffect(
    () => () => {
      socketRef.current?.close();
      void outputRef.current?.close();
    },
    [],
  );

  function connect() {
    if (!token.trim()) {
      setError('Enter the gateway diagnostic token.');
      return;
    }
    if (!streamUrl) {
      setError('Enter a valid gateway URL.');
      return;
    }
    if (
      streamUrl.startsWith('ws:') &&
      location.hostname !== 'localhost' &&
      location.hostname !== '127.0.0.1'
    ) {
      setError('Use a secure WSS gateway outside local development.');
      return;
    }
    try {
      const socket = new WebSocket(streamUrl);
      socket.binaryType = 'arraybuffer';
      socket.onopen = () => socket.send(JSON.stringify({ type: 'auth', token: token.trim() }));
      socket.onmessage = (message: MessageEvent) => {
        if (typeof message.data !== 'string') {
          const meta = nextAudioRef.current;
          nextAudioRef.current = null;
          if (!meta || !(message.data instanceof ArrayBuffer)) return;
          if (meta.source === 'microphone') {
            const pcm = new Int16Array(message.data);
            if (!pcm.length) return;
            const stride = Math.max(1, Math.floor(pcm.length / 128));
            const points = Array.from(
              { length: Math.ceil(pcm.length / stride) },
              (_, i) => (pcm[Math.min(i * stride, pcm.length - 1)] ?? 0) / 32768,
            );
            const sum = pcm.reduce((n, v) => n + v * v, 0);
            const frameRms = Math.sqrt(sum / pcm.length);
            const framePeak = pcm.reduce((n, v) => Math.max(n, Math.abs(v)), 0);
            const frameClip = pcm.reduce((n, v) => n + (Math.abs(v) >= 32700 ? 1 : 0), 0);
            setWave(points);
            setRms(frameRms);
            setPeak(framePeak);
            setClipped(frameClip);
            setSampleRate(meta.sample_rate);
            setFrames((n) => n + 1);
            const now = performance.now();
            if (!firstFrameAt.current) firstFrameAt.current = now;
            frameCounter.current++;
            if (now - firstFrameAt.current >= 1000) {
              setFrameRate(
                ((frameCounter.current * 1000) / (now - firstFrameAt.current)).toFixed(1),
              );
              firstFrameAt.current = now;
              frameCounter.current = 0;
            }
            setQuality(
              frameClip
                ? 'clipped samples present'
                : frameRms < 65
                  ? 'quiet signal'
                  : 'usable signal',
            );
            if (frameCounter.current % 4 === 0) {
              const bins = 24;
              const column = Array.from({ length: bins }, (_, bin) => {
                let re = 0,
                  im = 0;
                for (let i = 0; i < pcm.length; i += 2) {
                  const a = pcm[i] / 32768;
                  const angle = (2 * Math.PI * (bin + 1) * i) / pcm.length;
                  re += a * Math.cos(angle);
                  im -= a * Math.sin(angle);
                }
                return Math.min(1, Math.log1p(Math.hypot(re, im)) / 7);
              });
              setSpectrum((rows) => [...rows.slice(-39), column]);
            }
          } else if (meta.source === 'assistant') {
            const output = outputRef.current;
            if (
              output?.status.state === 'ready' ||
              output?.status.state === 'playing' ||
              output?.status.state === 'underrun'
            ) {
              try {
                output.enqueue(message.data, meta.sample_rate, Number(meta.sequence) || 0);
              } catch (cause) {
                setError(cause instanceof Error ? cause.message : 'Browser playback failed');
              }
            }
          }
          return;
        }
        let data: WireMessage;
        try {
          data = JSON.parse(message.data) as WireMessage;
        } catch {
          setError('Gateway sent an invalid control message.');
          return;
        }
        if (data.type === 'audio') {
          nextAudioRef.current = {
            source: String(data.source ?? 'unknown'),
            sample_rate: Number(data.sample_rate ?? 16000),
            sequence: (data.sequence as number | string) ?? 0,
          };
        } else if (data.type === 'status') {
          setState(String(data.microphone ?? 'standby'));
          if (data.device_id) setConnected(true);
          else if (data.microphone === 'offline') setConnected(false);
        } else if (data.type === 'stats') {
          setReportedDropped(Number(data.dropped_frames_reported ?? 0));
          setDropped(Number(data.sequence_gaps ?? 0) + Number(data.dropped_frames_reported ?? 0));
          const rate = Number(data.sample_rate ?? sampleRate);
          setSampleRate(rate);
          setStreamBitrate(Math.round((rate / 320) * (640 + 40) * 8));
          if (data.emotion && typeof data.emotion === 'object') {
            const value = data.emotion as Record<string, unknown>;
            setEmotion(
              `${String(value.label ?? 'unknown')} · ${String(value.status ?? 'unknown')}${typeof value.score === 'number' ? ` · uncalibrated score ${value.score.toFixed(2)}` : ''}`,
            );
          }
          if (data.acoustic_event && typeof data.acoustic_event === 'object') {
            const value = data.acoustic_event as Record<string, unknown>;
            setEvent(
              `${String(value.event ?? 'unknown')} · ${String(value.reason ?? 'experimental')}`,
            );
          }
          if (data.pipeline && typeof data.pipeline === 'object') {
            const value = data.pipeline as Record<string, unknown>;
            setCpuPercent(typeof value.cpu_percent === 'number' ? value.cpu_percent : null);
            setMemoryMb(typeof value.memory_mb === 'number' ? value.memory_mb : null);
            setInferenceLatency(
              typeof value.emotion_inference_latency_ms === 'number'
                ? value.emotion_inference_latency_ms
                : null,
            );
            setAcousticLatency(
              typeof value.acoustic_inference_latency_ms === 'number'
                ? value.acoustic_inference_latency_ms
                : null,
            );
            if (value.queue_drops && typeof value.queue_drops === 'object') {
              setProcessingDrops(
                Object.values(value.queue_drops as Record<string, unknown>).reduce<number>(
                  (total, count) => total + (typeof count === 'number' ? count : 0),
                  0,
                ),
              );
            }
          }
          if (Array.isArray(data.forensic_events)) {
            setForensicEvents(
              data.forensic_events.filter(
                (value): value is Record<string, unknown> =>
                  typeof value === 'object' && value !== null,
              ),
            );
          }
        } else if (data.type === 'conversation') {
          setState(String(data.state ?? 'standby'));
          setProvider('OpenAI Realtime · server side');
          if (data.state === 'speaking') outputRef.current?.cancel();
          if (data.state === 'ended') {
            transcriptConsentRef.current = false;
            setTranscriptConsent(false);
            setTranscriptLines([]);
          }
        } else if (data.type === 'provider_event') {
          if (data.event_type === 'input_audio_buffer.speech_started') setState('processing');
          if (data.event_type === 'response.output_audio.done') {
            outputRef.current?.flush();
            audioDonePending.current = true;
            const outputState = outputRef.current?.status.state;
            if (outputState === 'ready' || outputState === 'underrun') {
              audioDonePending.current = false;
              socket.send(JSON.stringify({ type: 'playback_complete' }));
            }
          }
        } else if (data.type === 'emotion_status') {
          setEmotion(
            String(
              data.enabled
                ? `enabled · ${data.model ?? 'model status pending'}`
                : 'unknown · disabled',
            ),
          );
        } else if (data.type === 'transcript_status') {
          const enabled = data.enabled === true;
          transcriptConsentRef.current = enabled;
          setTranscriptConsent(enabled);
          if (!enabled) setTranscriptLines([]);
        } else if (data.type === 'transcript_delta' && transcriptConsentRef.current) {
          const id = String(data.item_id ?? 'assistant');
          const delta = String(data.text ?? '');
          setTranscriptLines((lines) => {
            const index = lines.findIndex((line) => line.id === id);
            if (index < 0) return [...lines.slice(-19), { id, text: delta.slice(0, 4000) }];
            const next = [...lines];
            next[index] = { ...next[index], text: `${next[index].text}${delta}`.slice(0, 4000) };
            return next;
          });
        } else if (data.type === 'error') {
          setError(String(data.detail ?? data.code ?? 'Gateway error'));
          if (data.code === 'voice_provider_unavailable') setProvider('offline fallback');
        }
      };
      socket.onerror = () => setError('Gateway connection failed. Check address and token.');
      socket.onclose = () => {
        setConnected(false);
        setState('offline');
        transcriptConsentRef.current = false;
        setTranscriptConsent(false);
        setTranscriptLines([]);
      };
      socketRef.current?.close();
      socketRef.current = socket;
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Invalid gateway address');
    }
  }

  async function enableAudio() {
    try {
      const output = new BrowserAudioOutput();
      output.subscribe((status) => {
        refreshOutput((v) => v + 1);
        if (audioDonePending.current && (status.state === 'ready' || status.state === 'underrun')) {
          audioDonePending.current = false;
          if (socketRef.current?.readyState === WebSocket.OPEN)
            socketRef.current.send(JSON.stringify({ type: 'playback_complete' }));
        }
      });
      await output.start();
      outputRef.current = output;
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Audio could not start');
    }
  }

  function startConversation() {
    if (!outputRef.current) {
      setError('Enable browser audio first so AI responses can be heard.');
      return;
    }
    if (!consent) {
      setError('Confirm consent for this temporary test session first.');
      return;
    }
    command({ type: 'start_conversation', consent: true });
  }

  function command(value: WireMessage) {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) {
      setError('Connect to the gateway first.');
      return;
    }
    socket.send(JSON.stringify(value));
  }

  const outputStatus = outputRef.current?.status;
  return (
    <>
      <PageHeading
        eyebrow="MODULE 04 · LIVE AUDIO"
        title="Microphone & voice workspace"
        description="ESP32 INMP441 input · 16 kHz mono PCM16 · laptop browser playback. Audio capture starts only after explicit activation."
      />
      <div className="notice">
        Half-duplex development mode: microphone input pauses during assistant playback.
        Interruption is limited to stopping playback; the AI voice is suppressed from the input
        pipeline. No raw audio is retained.
      </div>
      <Card
        title="Connect to the Raspberry Pi gateway"
        subtitle="Enter the local administrator token for this session only; it is not saved in browser storage."
      >
        <div className="toolbar">
          <label>
            Gateway URL{' '}
            <input
              aria-label="Gateway URL"
              value={gateway}
              onChange={(e) => setGateway(e.target.value)}
            />
          </label>
          <label>
            Session token{' '}
            <input
              aria-label="Gateway diagnostic token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </label>
          <button onClick={connect}>Connect</button>
          <button
            className="secondary"
            onClick={() => {
              socketRef.current?.close();
              setToken('');
              setConnected(false);
              setState('offline');
            }}
          >
            Disconnect
          </button>
          <Badge tone={connected ? 'normal' : 'unknown'}>
            {connected ? state : 'not connected'}
          </Badge>
        </div>
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
      </Card>
      <div className="stats three">
        <Stat
          label="Sample rate"
          value={sampleRate || '—'}
          unit={sampleRate ? 'Hz' : 'awaiting live stream'}
        />
        <Stat label="Frame rate" value={frameRate} unit="frames/s" />
        <Stat
          label="Dropped frames (total)"
          value={dropped}
          detail={`${reportedDropped} reported locally · ${dropped - reportedDropped} transport sequence gaps · ${frames} live frames`}
        />
        <Stat
          label="Processing queue drops"
          value={processingDrops}
          detail="bounded pipeline queues drop oldest work to preserve live responsiveness"
        />
        <Stat
          label="Stream bitrate"
          value={streamBitrate || '—'}
          unit="bit/s · includes frame header"
        />
        <Stat
          label="Browser output"
          value={outputStatus?.state ?? 'disabled'}
          detail={`Played ${Math.round(outputStatus?.playedSamples ?? 0)} samples`}
        />
        <Stat
          label="Gateway latency"
          value="unavailable"
          unit="device/client clocks unsynchronized"
        />
        <Stat
          label="Pi CPU / memory"
          value={`${cpuPercent ?? 'unavailable'}% / ${memoryMb ?? 'unavailable'} MB`}
          detail="resource telemetry where available"
        />
        <Stat
          label="Emotion inference"
          value={inferenceLatency ?? 'unavailable'}
          unit={inferenceLatency === null ? 'no live model result' : 'ms'}
        />
        <Stat
          label="Acoustic event inference"
          value={acousticLatency ?? 'unavailable'}
          unit={acousticLatency === null ? 'no live model result' : 'ms'}
        />
      </div>
      <div className="grid two">
        <Card title="Live microphone waveform" subtitle="Actual stream samples · not stored">
          <svg
            viewBox="0 0 600 100"
            role="img"
            aria-label="Live microphone waveform"
            className="audio-live-wave"
          >
            <path d={pathFor(wave)} fill="none" stroke="var(--accent)" strokeWidth="2" />
          </svg>
          <div className="stats three">
            <Stat label="RMS" value={rms.toFixed(4)} detail="normalized PCM16" />
            <Stat label="Peak" value={peak} unit="PCM16" />
            <Stat label="Clipped" value={clipped} unit="samples / frame" />
          </div>
          <p>Signal quality: {quality}</p>
        </Card>
        <Card title="Live spectrogram" subtitle="Log-scaled DFT display · microphone only">
          <div
            className="m4-spectrogram"
            role="img"
            aria-label="Recent microphone frequency energy"
          >
            {spectrum.flatMap((row, y) =>
              row.map((value, x) => (
                <i
                  key={`${y}-${x}`}
                  style={{
                    opacity: 0.12 + value * 0.88,
                    backgroundColor:
                      value > 0.55
                        ? 'var(--danger)'
                        : value > 0.24
                          ? 'var(--warning)'
                          : 'var(--accent)',
                  }}
                />
              )),
            )}
          </div>
          <p>
            Frequency axis is illustrative bin spacing. This is not a trained acoustic classifier.
          </p>
        </Card>
      </div>
      <Card
        title="Conversation & output"
        subtitle={`AI provider: ${provider} · destination: ${destination}`}
      >
        <div className="toolbar">
          <label>
            Output destination{' '}
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value as AudioOutputDestination)}
            >
              {destinations.map((v) => (
                <option key={v} value={v} disabled={v !== 'browser'}>
                  {v}
                  {v !== 'browser' ? ' · future' : ''}
                </option>
              ))}
            </select>
          </label>
          <button onClick={enableAudio}>Enable browser audio</button>
          <button onClick={() => command({ type: 'start_diagnostics' })}>
            Start microphone diagnostics
          </button>
          <button className="secondary" onClick={() => command({ type: 'stop_diagnostics' })}>
            Stop diagnostics
          </button>
          <button
            onClick={startConversation}
            disabled={
              !connected ||
              !consent ||
              !outputStatus ||
              outputStatus.state === 'closed' ||
              state === 'muted'
            }
          >
            Start AI conversation
          </button>
          <button className="secondary" onClick={() => command({ type: 'end_conversation' })}>
            End conversation
          </button>
          <button
            className="secondary"
            onClick={() => {
              outputRef.current?.cancel();
              command({ type: 'cancel_response' });
            }}
          >
            Stop playback
          </button>
          <button
            className="secondary"
            onClick={() => {
              outputRef.current?.cancel();
              command({ type: 'mute_microphone' });
            }}
          >
            Mute microphone and stop playback
          </button>
          <button
            className="secondary"
            disabled={state !== 'muted'}
            onClick={() => command({ type: 'resume_microphone' })}
          >
            Resume microphone
          </button>
        </div>
        <label className="check-line">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{' '}
          I consent to this temporary AI audio test. Microphone audio is sent to the configured
          provider only while the conversation is active.
        </label>
        <label className="check-line">
          <input
            type="checkbox"
            checked={transcriptConsent}
            disabled={!connected}
            onChange={(e) => {
              const enabled = e.target.checked;
              transcriptConsentRef.current = enabled;
              setTranscriptConsent(enabled);
              command({ type: 'transcript_access', enabled, consent: enabled });
              if (!enabled) setTranscriptLines([]);
            }}
          />{' '}
          Show generated assistant transcript in this administrator session. This is optional,
          temporary browser state and clears when access is disabled or the session ends.
        </label>
        {transcriptLines.length > 0 && (
          <div className="transcript" aria-label="Temporary assistant transcript">
            {transcriptLines.map((line) => (
              <p key={line.id}>
                <strong>Assistant · live transcript</strong>
                <br />
                {line.text}
              </p>
            ))}
          </div>
        )}
        <label className="check-line">
          <input
            type="checkbox"
            checked={emotionConsent}
            onChange={(e) => {
              setEmotionConsent(e.target.checked);
              if (socketRef.current?.readyState === WebSocket.OPEN)
                command({
                  type: 'emotion_analysis',
                  enabled: e.target.checked,
                  consent: e.target.checked,
                });
            }}
          />{' '}
          I separately consent to acoustic feature and emotion processing for this session. Emotion
          scores are uncalibrated estimates of vocal affect, not diagnoses.
        </label>
        <label className="check-line">
          <input
            type="checkbox"
            checked={acousticConsent}
            disabled={!connected}
            onChange={(e) => {
              const enabled = e.target.checked;
              setAcousticConsent(enabled);
              command({ type: 'acoustic_analysis', enabled, consent: enabled });
            }}
          />{' '}
          Separately enable acoustic event analysis for this session. Audio is sent only to the
          configured acoustic provider when one is configured; results are experimental
          observations, not diagnoses.
        </label>
        <label>
          Browser playback volume{' '}
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            defaultValue="0.8"
            onChange={(e) => outputRef.current?.setVolume(Number(e.target.value))}
          />
        </label>
        <p>Speech emotion: {emotion}</p>
        <p>Acoustic event: {event}</p>
        <button
          className="secondary"
          onClick={() => (window.location.hash = '#/admin/intelligence')}
        >
          Review model details in AI Intelligence Centre
        </button>
        <p>
          Emotion and event models are unavailable until configured. Their states remain unknown; no
          predictions are simulated as live.
        </p>
      </Card>
      <Card
        title="Recent voice event markers"
        subtitle="Transient metadata · no continuous audio or transcript"
      >
        {forensicEvents.length ? (
          <div
            className="event-list"
            role="region"
            aria-label="Recent voice event markers"
            tabIndex={0}
          >
            {[...forensicEvents]
              .reverse()
              .slice(0, 12)
              .map((item, index) => (
                <div
                  className="list-row"
                  key={`${String(item.session_id)}-${String(item.sequence)}-${String(item.kind)}-${index}`}
                >
                  <span>
                    <strong>{String(item.kind ?? 'event')}</strong>
                    <small>
                      {String(item.timestamp ?? '')} · {String(item.detail ?? '')}
                    </small>
                  </span>
                  <Badge>
                    {String(item.data_quality ?? 'unknown')} ·{' '}
                    {String(item.model_version ?? 'unversioned')}
                  </Badge>
                </div>
              ))}
          </div>
        ) : (
          <p>
            No live event markers are available. Start a microphone diagnostic session to begin a
            bounded metadata trail.
          </p>
        )}
        <p className="footnote">
          Event uncertainty is retained with each marker. The in-memory trail is not durable or
          evidence-grade and clears when the gateway process restarts.
        </p>
      </Card>
    </>
  );
}
