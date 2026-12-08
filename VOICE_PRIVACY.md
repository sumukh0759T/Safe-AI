# Voice privacy and safety

- ESP32 streaming starts disabled on boot and after reconnection. It streams only after the gateway's authenticated capture command.
- Diagnostics require an authenticated dashboard connection and a start action. AI requires a second explicit consent checkbox and a start action.
- Browser playback is explicitly enabled by a user gesture. Assistant playback disables microphone capture until playback completion and a 700 ms echo tail; half-duplex mode is clearly identified.
- Raw audio is not written to disk or SQLite. It exists transiently in fixed-size device buffers, bounded process queues, provider transport, WebSocket memory and browser AudioWorklet queues. Stop/mute/disconnect clear or stop capture and playback. No continuous standby upload.
- Emotion and acoustic event classifications remain unknown unless a real, reviewed provider is configured. No emotion result is a diagnosis or emergency decision. No automatic caretaker alert is connected here.
- The current simulation dashboard remains separate from live Module 4 data. Other modules remain simulated, and their values are not sent to the Realtime provider by this change.
- The current project has a prototype role chooser rather than production authentication. Do not expose the dashboard audio token to untrusted users or publish the gateway. Before wider use, integrate a real administrator identity/role system and short-lived one-time dashboard tickets, enforce consent server-side, define retention/access audit and test privacy behavior.
