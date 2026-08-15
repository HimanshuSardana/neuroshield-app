#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// ── Device Identity ──────────────────────────────────────────────────────────
#define DEVICE_NAME "NeuroShield Sense"

#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"

// ── BioAmp EXG Pill Pin Configuration ────────────────────────────────────────
#define BIOAMP_PIN 34

// ── Sampling ─────────────────────────────────────────────────────────────────
#define SAMPLE_RATE_HZ 250
#define SAMPLE_INTERVAL_US (1000000 / SAMPLE_RATE_HZ)

// ── Notch Filter ─────────────────────────────────────────────────────────────
// Second-order IIR notch filter for removing 50/60 Hz mains hum
// Coefficients pre-computed for 250 Hz sample rate

struct NotchFilter {
  float x[3];  // input history
  float y[3];  // output history

  // Filter coefficients (a and b)
  float b[3];
  float a[3];
};

// 50 Hz notch filter @ 250 Hz sample rate, Q=30
NotchFilter notch50 = {
  .x = {0, 0, 0},
  .y = {0, 0, 0},
  .b = {1.0, -1.6180, 1.0},
  .a = {1.0, -1.5523, 0.9476}
};

// 60 Hz notch filter @ 250 Hz sample rate, Q=30
NotchFilter notch60 = {
  .x = {0, 0, 0},
  .y = {0, 0, 0},
  .b = {1.0, -0.3473, 1.0},
  .a = {1.0, -0.3019, 0.8740}
};

float applyNotch(NotchFilter &f, float input) {
  // Shift history
  f.x[2] = f.x[1];
  f.x[1] = f.x[0];
  f.x[0] = input;

  f.y[2] = f.y[1];
  f.y[1] = f.y[0];

  // Difference equation: y[n] = b0*x[n] + b1*x[n-1] + b2*x[n-2] - a1*y[n-1] - a2*y[n-2]
  f.y[0] = f.b[0]*f.x[0] + f.b[1]*f.x[1] + f.b[2]*f.x[2]
           - f.a[1]*f.y[1] - f.a[2]*f.y[2];

  return f.y[0];
}

// ── Simple bandpass (DC removal + low-pass) ──────────────────────────────────
// High-pass: removes DC offset (fc ~0.5 Hz)
// Low-pass: simple moving average (smooths high-freq noise)

#define MA_SIZE 5
float ma_buffer[MA_SIZE];
int ma_idx = 0;
float ma_sum = 0;
float dc_avg = 0;
#define DC_ALPHA 0.001  // DC removal time constant

float processSignal(float raw) {
  // 1. Remove DC offset (high-pass ~0.5 Hz)
  dc_avg += DC_ALPHA * (raw - dc_avg);
  float hp = raw - dc_avg;

  // 2. Notch filters (50 Hz + 60 Hz)
  float notched = applyNotch(notch50, hp);
  notched = applyNotch(notch60, notched);

  // 3. Low-pass moving average (smooths ~500+ Hz noise)
  ma_sum -= ma_buffer[ma_idx];
  ma_buffer[ma_idx] = notched;
  ma_sum += notched;
  ma_idx = (ma_idx + 1) % MA_SIZE;

  return ma_sum / MA_SIZE;
}

// ── Manufacturer-specific data ───────────────────────────────────────────────
#define NEUROSHIELD_COMPANY_ID 0x4E53

static const uint8_t NS_MANUF_DATA[] = {
  0x01, 0x01,
  0x4f, 0xc2, 0x01, 0x1f,
  0xb5, 0x45, 0x9e, 0x8f,
  0xcc, 0xc5, 0xc9, 0xc3,
  0x31, 0x91, 0x4b
};

// ── Raw advertising packet ───────────────────────────────────────────────────
#define ADV_FLAGS_LEN 3
#define ADV_MANUF_LEN (2 + sizeof(NS_MANUF_DATA))

static uint8_t rawAdvData[ADV_FLAGS_LEN + ADV_MANUF_LEN];
static uint8_t rawScanRspData[1] = {0};

// ── Globals ──────────────────────────────────────────────────────────────────
BLEServer *pServer = nullptr;
BLECharacteristic *pCharacteristic = nullptr;
bool deviceConnected = false;

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *pServer) {
    deviceConnected = true;
    Serial.println("[BLE] Client connected");
  }
  void onDisconnect(BLEServer *pServer) {
    deviceConnected = false;
    Serial.println("[BLE] Client disconnected");
    pServer->startAdvertising();
  }
};

// ── Setup ────────────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  Serial.println("NeuroShield Sense starting...");

  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
  pinMode(BIOAMP_PIN, INPUT);

  // Init filter buffers
  for (int i = 0; i < MA_SIZE; i++) ma_buffer[i] = 0;

  Serial.printf("[HW] BioAmp on GPIO%d\n", BIOAMP_PIN);
  Serial.println("[FILT] 50Hz + 60Hz notch filters active");

  // BLE
  BLEDevice::init(DEVICE_NAME);
  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new ServerCallbacks());

  BLEService *pService = pServer->createService(SERVICE_UUID);
  pCharacteristic = pService->createCharacteristic(
      CHARACTERISTIC_UUID,
      BLECharacteristic::PROPERTY_READ |
      BLECharacteristic::PROPERTY_NOTIFY);
  pCharacteristic->addDescriptor(new BLE2902());

  uint8_t initialValue[] = {0x00, 0x00};
  pCharacteristic->setValue(initialValue, 2);
  pService->start();

  // Advertising
  uint8_t idx = 0;
  rawAdvData[idx++] = 0x02;
  rawAdvData[idx++] = 0x01;
  rawAdvData[idx++] = 0x06;
  rawAdvData[idx++] = ADV_MANUF_LEN - 1;
  rawAdvData[idx++] = 0xFF;
  rawAdvData[idx++] = NEUROSHIELD_COMPANY_ID & 0xFF;
  rawAdvData[idx++] = (NEUROSHIELD_COMPANY_ID >> 8) & 0xFF;
  memcpy(&rawAdvData[idx], NS_MANUF_DATA, sizeof(NS_MANUF_DATA));
  idx += sizeof(NS_MANUF_DATA);

  esp_ble_gap_config_adv_data_raw(rawAdvData, idx);
  delay(100);

  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->start();

  Serial.printf("[BLE] Advertising as \"%s\"\n", DEVICE_NAME);
  Serial.println("[SYS] Ready. Streaming filtered EEG data...");
  Serial.println("raw_adc,filtered,timestamp_us");
}

// ── Main Loop ────────────────────────────────────────────────────────────────
void loop() {
  static unsigned long lastSample = 0;
  unsigned long now = micros();

  if (now - lastSample >= SAMPLE_INTERVAL_US) {
    lastSample = now;

    // Read raw ADC
    uint16_t rawADC = analogRead(BIOAMP_PIN);

    // Apply notch + bandpass filter
    float filtered = processSignal((float)rawADC);

    // Convert filtered signal back to 0-4095 range for display
    // The filter centers around 0, so add midpoint back
    int16_t displayVal = (int16_t)(filtered + 2048);
    if (displayVal < 0) displayVal = 0;
    if (displayVal > 4095) displayVal = 4095;

    // Send raw + filtered over serial
    Serial.printf("%u,%u,%lu\n", rawADC, (uint16_t)displayVal, now);

    // Send filtered over BLE (2 bytes)
    if (deviceConnected && pCharacteristic) {
      uint8_t buf[2] = { (uint8_t)(displayVal >> 8), (uint8_t)(displayVal & 0xFF) };
      pCharacteristic->setValue(buf, 2);
      pCharacteristic->notify();
    }
  }
}
