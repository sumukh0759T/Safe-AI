/*
 * SafeBath Module 4 INMP441 PCM stream prototype.
 * Wiring (fixed): SD=GPIO33, SCK=GPIO32, WS=GPIO25, L/R=GND.
 * ESP32 Arduino core 3.x / IDF 5. Input only; speaker output is disabled.
 * Binary WS frames are documented in AUDIO_STREAM_PROTOCOL.md.
 */
#include <Arduino.h>
#include <WiFi.h>
#include <time.h>
#include <WebSocketsClient.h>
#include <esp_system.h>
#include <ESP_I2S.h>
#include <esp_timer.h>
#include <math.h>
#include "mbedtls/md.h"
#include <esp_arduino_version.h>
#if ESP_ARDUINO_VERSION_MAJOR < 3
#error "Use Arduino-ESP32 3.x (ESP-IDF 5 I2S driver); legacy driver API is not supported"
#endif

#if __has_include("Module4Credentials.h")
#include "Module4Credentials.h"
#else
#include "Module4Credentials.example.h"
#endif

static constexpr int PIN_SD=33, PIN_SCK=32, PIN_WS=25;
static constexpr uint32_t SAMPLE_RATE=16000;
static constexpr size_t FRAME_SAMPLES=320, PCM_BYTES=FRAME_SAMPLES*2;
static constexpr size_t HEADER_BYTES=40, QUEUE_FRAMES=8;
static constexpr uint32_t HEARTBEAT_MS=5000;
static constexpr float DIGITAL_GAIN=1.0f;
static_assert(PCM_BYTES == 640, "20ms PCM16 frame must be 640 bytes");

I2SClass Mic;
WebSocketsClient ws;
int32_t raw[FRAME_SAMPLES];
uint8_t packet[HEADER_BYTES+PCM_BYTES];
struct CapturedFrame { uint32_t sequence; uint64_t captureMs; uint32_t rms; uint16_t peak; uint16_t clipped; uint32_t dropped; int16_t pcm[FRAME_SAMPLES]; };
QueueHandle_t audioQueue=nullptr;
volatile uint32_t sequenceNo=0, droppedFrames=0;
uint32_t lastHeartbeat=0;
uint64_t captureSamples=0;
bool wifiWasConnected=false, wsWasConnected=false;
volatile bool captureEnabled=false;
volatile bool transportReady=false;

static void put16(size_t at,uint16_t v){ packet[at]=v&255; packet[at+1]=(v>>8)&255; }
static void put32(size_t at,uint32_t v){ for(int i=0;i<4;i++) packet[at+i]=(v>>(8*i))&255; }
static void put64(size_t at,uint64_t v){ for(int i=0;i<8;i++) packet[at+i]=(v>>(8*i))&255; }
static int16_t toPcm16(int32_t word){ int32_t v=word>>16; v=static_cast<int32_t>(v*DIGITAL_GAIN); return static_cast<int16_t>(constrain(v,-32768,32767)); }

static bool signRequest(const char* method,const char* path,const char* device,
                        const char* timestamp,const char* nonce,char out[65]) {
  char message[256];
  const int n=snprintf(message,sizeof(message),"%s\n%s\n%s\n%s\n%s",method,path,device,timestamp,nonce);
  if(n<=0 || n>=static_cast<int>(sizeof(message))) return false;
  uint8_t digest[32];
  if(mbedtls_md_hmac(mbedtls_md_info_from_type(MBEDTLS_MD_SHA256),
      reinterpret_cast<const unsigned char*>(SAFEBATH_DEVICE_SECRET),strlen(SAFEBATH_DEVICE_SECRET),
      reinterpret_cast<const unsigned char*>(message),n,digest)!=0) return false;
  for(size_t i=0;i<32;i++) snprintf(out+i*2,3,"%02x",digest[i]); out[64]=0; return true;
}

static void onWsEvent(WStype_t type,uint8_t* payload,size_t length){
  if(type==WStype_CONNECTED){ wsWasConnected=true; transportReady=true; captureEnabled=false; Serial.println("WSS connected; microphone upload remains disabled until explicit activation"); }
  else if(type==WStype_DISCONNECTED){ captureEnabled=false; transportReady=false; if(audioQueue){ CapturedFrame stale; while(xQueueReceive(audioQueue,&stale,0)==pdTRUE){} } if(wsWasConnected) Serial.println("WSS disconnected; reconnect scheduled"); wsWasConnected=false; }
  else if(type==WStype_TEXT && payload && length<128){
    char command[128]; memcpy(command,payload,length); command[length]='\0';
    if(strstr(command,"\"type\":\"capture\"") && strstr(command,"\"enabled\":true")){ captureEnabled=true; Serial.println("Microphone streaming explicitly enabled by gateway"); }
    else if(strstr(command,"\"type\":\"capture\"") && strstr(command,"\"enabled\":false")){ captureEnabled=false; Serial.println("Microphone streaming stopped by gateway"); }
  }
  else if(type==WStype_ERROR) Serial.println("WS transport error");
}

static void connectAudioSocket(){
  if(WiFi.status()!=WL_CONNECTED || ws.isConnected()) return;
  const time_t epoch=time(nullptr);
  if(epoch<1700000000){ Serial.println("Waiting for network time before authenticated audio session"); return; }
  char ts[24], nonce[32], signature[65], authHeader[220];
  snprintf(ts,sizeof(ts),"%llu",static_cast<unsigned long long>(epoch));
  snprintf(nonce,sizeof(nonce),"%08lx%08lx",static_cast<unsigned long>(esp_random()),static_cast<unsigned long>(esp_random()));
  if(!signRequest("GET",SAFEBATH_WS_PATH,SAFEBATH_DEVICE_ID,ts,nonce,signature)) return;
  snprintf(authHeader,sizeof(authHeader),"X-SafeBath-Device: %s\r\nX-SafeBath-Timestamp: %s\r\nX-SafeBath-Nonce: %s\r\nX-SafeBath-Signature: %s\r\n",SAFEBATH_DEVICE_ID,ts,nonce,signature);
  if(strlen(SAFEBATH_GATEWAY_TLS_FINGERPRINT)<40 || strspn(SAFEBATH_GATEWAY_TLS_FINGERPRINT,"0123456789abcdefABCDEF:")<40){ Serial.println("WSS disabled: set a valid Pi certificate SHA-1 fingerprint in local credentials header"); return; }
  ws.setExtraHeaders(authHeader); ws.beginSSL(SAFEBATH_GATEWAY_HOST,SAFEBATH_GATEWAY_PORT,SAFEBATH_WS_PATH,SAFEBATH_GATEWAY_TLS_FINGERPRINT); ws.onEvent(onWsEvent); ws.setReconnectInterval(3000); ws.enableHeartbeat(15000,3000,2);
}

static void sendHeartbeat(){
  if(!ws.isConnected() || millis()-lastHeartbeat<HEARTBEAT_MS) return;
  lastHeartbeat=millis(); char body[220];
  snprintf(body,sizeof(body),"{\"type\":\"heartbeat\",\"device_id\":\"%s\",\"firmware\":\"0.1.0\",\"sample_rate\":%lu,\"frame_samples\":%u,\"sequence\":%lu,\"capture_ms\":%llu,\"dropped_frames\":%lu}",SAFEBATH_DEVICE_ID,static_cast<unsigned long>(SAMPLE_RATE),static_cast<unsigned>(FRAME_SAMPLES),static_cast<unsigned long>(sequenceNo),static_cast<unsigned long long>(captureSamples*1000/SAMPLE_RATE),static_cast<unsigned long>(droppedFrames));
  ws.sendTXT(body);
}

static void audioCaptureTask(void*){
  CapturedFrame frame{};
  for(;;){
    const size_t bytesRead=Mic.readBytes(reinterpret_cast<char*>(raw),sizeof(raw));
    const size_t count=bytesRead/sizeof(int32_t);
    if(count!=FRAME_SAMPLES){ if(count>0) droppedFrames++; vTaskDelay(1); continue; }
    if(!captureEnabled || !transportReady){ vTaskDelay(1); continue; }
    double sum=0; int32_t peak=0; uint16_t clipped=0;
    for(size_t i=0;i<FRAME_SAMPLES;i++){ frame.pcm[i]=toPcm16(raw[i]); const int32_t a=abs(static_cast<int32_t>(frame.pcm[i])); if(a>peak)peak=a; if(a>=32700)clipped++; sum+=static_cast<double>(frame.pcm[i])*frame.pcm[i]; }
    captureSamples+=FRAME_SAMPLES; frame.sequence=++sequenceNo; frame.captureMs=captureSamples*1000/SAMPLE_RATE; frame.rms=static_cast<uint32_t>(sqrt(sum/FRAME_SAMPLES)); frame.peak=static_cast<uint16_t>(peak); frame.clipped=clipped; frame.dropped=droppedFrames;
    if(xQueueSend(audioQueue,&frame,0)!=pdTRUE) droppedFrames++;
  }
}

void setup(){
  Serial.begin(115200); delay(200); WiFi.mode(WIFI_STA); WiFi.setAutoReconnect(true); WiFi.begin(SAFEBATH_WIFI_SSID,SAFEBATH_WIFI_PASSWORD); configTime(0,0,"pool.ntp.org","time.nist.gov");
  Mic.setPins(PIN_SCK,PIN_WS,-1,PIN_SD,-1);
  if(!Mic.begin(I2S_MODE_STD,SAMPLE_RATE,I2S_DATA_BIT_WIDTH_32BIT,I2S_SLOT_MODE_MONO,I2S_STD_SLOT_LEFT)){ Serial.println("ERROR: microphone I2S initialization failed"); return; }
  audioQueue=xQueueCreate(QUEUE_FRAMES,sizeof(CapturedFrame));
  if(!audioQueue){ Serial.println("ERROR: bounded frame queue allocation failed"); return; }
  xTaskCreatePinnedToCore(audioCaptureTask,"module4-capture",4096,nullptr,3,nullptr,0);
  Serial.printf("SafeBath Module4 fw=0.1.0 device=%s fmt=pcm_s16le rate=%lu frame=%u samples/%u bytes mic GPIO SD=%d SCK=%d WS=%d output=disabled\n",SAFEBATH_DEVICE_ID,static_cast<unsigned long>(SAMPLE_RATE),static_cast<unsigned>(FRAME_SAMPLES),static_cast<unsigned>(PCM_BYTES),PIN_SD,PIN_SCK,PIN_WS);
}

void loop(){
  ws.loop();
  const bool wifiNow=WiFi.status()==WL_CONNECTED;
  if(wifiNow&&!wifiWasConnected){ Serial.printf("WiFi reconnected ip=%s rssi=%d\n",WiFi.localIP().toString().c_str(),WiFi.RSSI()); connectAudioSocket(); }
  if(!wifiNow&&wifiWasConnected) Serial.println("WiFi lost; capture continues and outbound frame drops are counted");
  wifiWasConnected=wifiNow; if(wifiNow) connectAudioSocket(); sendHeartbeat();
  CapturedFrame frame;
  if(xQueueReceive(audioQueue,&frame,0)!=pdTRUE) return;
  if(!ws.isConnected() || !captureEnabled) return;
  memcpy(packet,"SBA1",4); packet[4]=1; packet[5]=1; put16(6,HEADER_BYTES); put32(8,frame.sequence); put64(12,frame.captureMs); put32(20,SAMPLE_RATE); put16(24,FRAME_SAMPLES); put16(26,frame.clipped); put16(28,static_cast<uint16_t>(min<uint32_t>(frame.rms,65535))); put16(30,frame.peak); put32(32,frame.dropped); put32(36,PCM_BYTES); memcpy(packet+HEADER_BYTES,frame.pcm,PCM_BYTES);
  if(!ws.sendBIN(packet,sizeof(packet))) droppedFrames++;
}
