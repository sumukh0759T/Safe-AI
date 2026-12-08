import asyncio
import json
import struct

import pytest

from backend.module4.acoustics import classify_acoustic, pcm16_features
from backend.module4.emotion import MockEmotionProvider
from backend.module4.protocol import (
    AudioFrame, BoundedAudioBuffer, FrameError, HEADER_BYTES,
    StreamStats, decode_frame, encode_frame,
)
from backend.module4.realtime import OpenAIRealtimeProvider


def frame(seq=1, *, pcm=None):
    return AudioFrame(seq, 1234, 16000, 320, 0, 100, 200, 0,
                      pcm if pcm is not None else bytes(640))


def test_frame_header_size_and_round_trip():
    packet = encode_frame(frame())
    assert HEADER_BYTES == 40
    assert len(packet) == 680
    decoded = decode_frame(packet)
    assert decoded.sequence == 1
    assert decoded.duration_ms == 20
    assert decoded.pcm == bytes(640)


@pytest.mark.parametrize("mutate", [
    lambda b: b[:-1],
    lambda b: b[:0],
    lambda b: b"NOPE" + b[4:],
    lambda b: b[:24] + struct.pack("<H", 4096) + b[26:],
    lambda b: b[:36] + struct.pack("<I", 10) + b[40:],
])
def test_invalid_audio_packet_rejected(mutate):
    packet = encode_frame(frame())
    with pytest.raises(FrameError):
        decode_frame(mutate(packet))


def test_sequence_gaps_wrap_and_replay_rejection():
    stats = StreamStats()
    stats.observe(frame(0xFFFFFFFE), 680, now=1)
    stats.observe(frame(1), 680, now=2)
    assert stats.sequence_gaps == 2
    with pytest.raises(FrameError):
        stats.observe(frame(1), 680, now=3)


def test_bounded_audio_buffer_drops_oldest():
    async def run():
        q = BoundedAudioBuffer(max_frames=2, max_bytes=1280)
        await q.put(frame(1))
        await q.put(frame(2))
        await q.put(frame(3))
        assert q.utilization == 1
        assert (await q.get()).sequence == 2
        assert (await q.get()).sequence == 3
    asyncio.run(run())


def test_pcm_feature_extraction_and_silence():
    pcm = struct.pack("<" + "h" * 320, *([0] * 320))
    features = pcm16_features(pcm, 16000)
    assert features.duration_ms == 20
    assert features.rms == 0
    assert classify_acoustic(features)["event"] == "silence"


def test_playback_suppresses_acoustic_rule():
    values = [30000 if i % 2 else -30000 for i in range(320)]
    pcm = struct.pack("<" + "h" * len(values), *values)
    features = pcm16_features(pcm, 16000, compute_spectrum=True)
    result = classify_acoustic(features, playback_active=True)
    assert result["event"] == "unknown"
    assert result["possible_vocal_distress"] == "unknown"


def test_mock_emotion_never_fabricates_prediction():
    features = pcm16_features(bytes(640), 16000)
    result = asyncio.run(MockEmotionProvider().infer(bytes(640), 16000, features))
    assert result.label == "unknown"
    assert result.score is None


def test_realtime_provider_uses_ga_events_and_server_secret():
    class FakeSocket:
        def __init__(self): self.sent = []; self.closed = False
        async def send(self, value): self.sent.append(json.loads(value))
        async def recv(self): return json.dumps({"type": "response.created"})
        async def close(self): self.closed = True

    socket = FakeSocket()
    async def factory(url, **kwargs):
        assert "gpt-realtime-2.1" in url
        assert kwargs["additional_headers"]["Authorization"] == "Bearer secret-test"
        return socket
    async def run():
        provider = OpenAIRealtimeProvider(api_key="secret-test", model="gpt-realtime-2.1",
                                          websocket_factory=factory)
        await provider.connect()
        await provider.send_audio(bytes(640), 16000)
        event = await provider.receive()
        assert event["type"] == "response.created"
        await provider.cancel_response()
        await provider.close()
        assert [v["type"] for v in socket.sent] == [
            "session.update", "input_audio_buffer.append", "response.cancel"]
        import base64
        assert len(base64.b64decode(socket.sent[1]["audio"])) == 960
        assert socket.sent[0]["session"]["audio"]["input"]["format"]["rate"] == 24000
        assert socket.closed
    asyncio.run(run())
