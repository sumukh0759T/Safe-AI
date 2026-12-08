"""Output destination abstractions; current implementation is browser playback."""
from typing import Protocol


class AudioOutput(Protocol):
    destination: str

    async def start(self, session_id: str) -> None: ...
    async def write(self, pcm_s16le: bytes, sample_rate: int, sequence: int) -> None: ...
    async def cancel(self) -> None: ...
    async def close(self) -> None: ...


class BrowserAudioOutput:
    destination = "browser"
    async def start(self, session_id: str) -> None:
        raise RuntimeError("BrowserAudioOutput is implemented by the authenticated browser client")
    async def write(self, pcm_s16le: bytes, sample_rate: int, sequence: int) -> None:
        raise RuntimeError("BrowserAudioOutput is implemented by the authenticated browser client")
    async def cancel(self) -> None:
        return None
    async def close(self) -> None:
        return None


class RaspberryPiAudioOutput:
    destination = "raspberry_pi"
    async def start(self, session_id: str) -> None:
        raise NotImplementedError("Deferred until Pi OS and audio device are confirmed")
    async def write(self, pcm_s16le: bytes, sample_rate: int, sequence: int) -> None:
        raise NotImplementedError("Deferred until physical speaker wiring is confirmed")
    async def cancel(self) -> None: return None
    async def close(self) -> None: return None


class EmergencyAudioOutput:
    destination = "emergency"
    async def start(self, session_id: str) -> None:
        raise NotImplementedError("Independent emergency announcements are future integration")
    async def write(self, pcm_s16le: bytes, sample_rate: int, sequence: int) -> None:
        raise NotImplementedError("Independent emergency announcements are future integration")
    async def cancel(self) -> None: return None
    async def close(self) -> None: return None


class RemoteCaretakerAudioOutput:
    destination = "remote_caretaker"
    async def start(self, session_id: str) -> None:
        raise NotImplementedError("Remote caretaker calling is deferred")
    async def write(self, pcm_s16le: bytes, sample_rate: int, sequence: int) -> None:
        raise NotImplementedError("Remote caretaker calling is deferred")
    async def cancel(self) -> None: return None
    async def close(self) -> None: return None
