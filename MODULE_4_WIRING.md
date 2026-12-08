# Module 4 wiring

## Current microphone wiring (confirmed)

| INMP441 | ESP32 |
| --- | --- |
| SD | GPIO33 |
| VDD | 3V3 |
| GND | GND |
| SCK / BCLK | GPIO32 |
| WS / LRCLK | GPIO25 |
| L/R | GND (left channel) |

These pins are fixed in both Module 4 sketches. Do not use GPIO26 for SCK. The microphone is 3.3 V only. No amplifier, DAC, speaker, extra ESP32, relay or Module 5 connection is needed for current laptop speaker playback.

## Flashing

The exact board model and installed framework version were not available in this environment. The sketches intentionally require Arduino-ESP32 3.x (ESP-IDF 5 new I2S driver) and stop compilation on core 2.x to avoid incompatible legacy I2S APIs. Select the confirmed ESP32 target in Arduino IDE, install the ArduinoWebsockets library dependency named in the stream sketch, select the serial port, and flash the diagnostic sketch first. Check the IDE's Boards Manager for the selected `esp32 by Espressif Systems` version. Record the actual version and board before production firmware upload.

`module4_audio_stream/Module4Credentials.example.h` is a template. Copy it to the git-ignored `Module4Credentials.h`, then fill Wi-Fi, device ID, HMAC secret, Pi TLS-proxy hostname/port, and the proxy certificate SHA-1 fingerprint. Never commit the local credentials file. Do not flash streaming firmware until the Pi TLS proxy is ready and the diagnostic result is clean.
