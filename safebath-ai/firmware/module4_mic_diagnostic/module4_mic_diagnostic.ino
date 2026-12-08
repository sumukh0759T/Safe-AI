/*
 * SafeBath Module 4 INMP441 diagnostic only.
 * Confirmed wiring: SD=GPIO33, SCK=GPIO32, WS=GPIO25, L/R=GND.
 * No Wi-Fi, recording, playback, or other hardware is used by this sketch.
 * Target: ESP32 Arduino core 3.x (ESP-IDF 5 I2S standard driver).
 */
#include <Arduino.h>
#include <ESP_I2S.h>
#include <esp_arduino_version.h>
#if ESP_ARDUINO_VERSION_MAJOR < 3
#error "Use Arduino-ESP32 3.x (ESP-IDF 5 I2S driver); legacy driver API is not supported"
#endif

static constexpr int PIN_SD = 33;
static constexpr int PIN_SCK = 32;
static constexpr int PIN_WS = 25;
static constexpr uint32_t SAMPLE_RATE = 16000;
static constexpr size_t BLOCK_SAMPLES = 320;
static constexpr float DIGITAL_GAIN = 1.0f;

I2SClass Mic;
int32_t rawSamples[BLOCK_SAMPLES];
bool micReady = false;

static int32_t convertMicWord(int32_t word) {
  // INMP441 is 24-bit signed, left-justified in a 32-bit I2S slot.
  // Sign-extend bits [31:8] and shift to signed PCM16 with rounding.
  const int32_t signed24 = word >> 8;
  const int32_t rounded = signed24 >= 0 ? signed24 + 128 : signed24 - 128;
  return rounded >> 8;
}

void setup() {
  Serial.begin(115200);
  delay(250);
  Mic.setPins(PIN_SCK, PIN_WS, -1, PIN_SD, -1);
  micReady = Mic.begin(I2S_MODE_STD, SAMPLE_RATE, I2S_DATA_BIT_WIDTH_32BIT,
                       I2S_SLOT_MODE_MONO, I2S_STD_SLOT_LEFT);
  if (!micReady) {
    Serial.println("ERROR: I2S init failed; check board/core and wiring");
    return;
  }
  Serial.printf("Module4 mic diagnostic; fw=0.1.0 rate=%lu channels=1 bits=32 pin_sck=%d pin_ws=%d pin_sd=%d\n",
                static_cast<unsigned long>(SAMPLE_RATE), PIN_SCK, PIN_WS, PIN_SD);
}

void loop() {
  if (!micReady) { delay(500); return; }
  const size_t bytesRead = Mic.readBytes(reinterpret_cast<char*>(rawSamples), sizeof(rawSamples));
  if (bytesRead == 0) {
    Serial.println("ERROR: I2S read failed");
    delay(100);
    return;
  }
  const size_t count = bytesRead / sizeof(int32_t);
  if (count == 0) return;
  double sumSquares = 0.0;
  int32_t peak = 0;
  size_t clipped = 0;
  for (size_t i = 0; i < count; ++i) {
    int32_t pcm = static_cast<int32_t>(convertMicWord(rawSamples[i]) * DIGITAL_GAIN);
    pcm = constrain(pcm, -32768, 32767);
    const int32_t magnitude = abs(pcm);
    if (magnitude > peak) peak = magnitude;
    if (magnitude >= 32700) ++clipped;
    sumSquares += static_cast<double>(pcm) * pcm;
  }
  const double rms = sqrt(sumSquares / count);
  Serial.printf("samples=%u rms_pcm16=%.1f peak_pcm16=%ld clipped=%u/%u\n",
                static_cast<unsigned>(count), rms, static_cast<long>(peak),
                static_cast<unsigned>(clipped), static_cast<unsigned>(count));
}
