#pragma once
// Copy to Module4Credentials.h (git-ignored) and fill on the ESP32 locally.
#define SAFEBATH_WIFI_SSID ""
#define SAFEBATH_WIFI_PASSWORD ""
#define SAFEBATH_DEVICE_ID "audio-01"
#define SAFEBATH_DEVICE_SECRET ""
#define SAFEBATH_GATEWAY_HOST "192.168.1.10"
#define SAFEBATH_GATEWAY_PORT 8443
#define SAFEBATH_WS_PATH "/api/v2/module4/audio"
// SHA-1 certificate fingerprint for Pi WSS. The firmware refuses plaintext.
#define SAFEBATH_GATEWAY_TLS_FINGERPRINT ""
