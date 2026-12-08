# Future caretaker communication

Remote caretaker calling is not implemented. Vercel can host the dashboard but cannot replace a persistent media gateway on the Pi. Do not expose Pi ports directly to the internet.

Future design should use an authenticated signaling service and WebRTC with DTLS-SRTP, ICE plus managed STUN/TURN as needed, and the Pi as a tightly authorized media gateway. A server-side ownership lease must ensure one audio owner at a time: AI, caretaker, or emergency announcement. Human call acceptance, visible/audible indicators, consent, emergency priority, audit, call termination and AI resumption need explicit state transitions. AI must suspend while the caretaker owns the session; emergency announcements remain independent and cannot be overwritten by conversational audio.

Use short-lived scoped identity credentials, replay-resistant call IDs and signed signaling. Define network-loss behavior, fallback prompts and safety review before enabling. Module 5's DFPlayer remains independent for future prerecorded emergency announcements; it does not carry AI audio or caretaker media.
