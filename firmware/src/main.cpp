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
// BioAmp OUT  → ESP32 D34 (ADC1_CH6, input-only)
// BioAmp V+   → ESP32 3V3
// BioAmp GND  → ESP32 GND
#define BIOAMP_PIN 34

// ── Sampling ─────────────────────────────────────────────────────────────────
#define SAMPLE_RATE_HZ 250           // 250 Hz is standard for EEG
#define SAMPLE_INTERVAL_US (1000000 / SAMPLE_RATE_HZ)

// ── Manufacturer-specific data (for mobile app filtering) ────────────────────
#define NEUROSHIELD_COMPANY_ID 0x4E53

static const uint8_t NS_MANUF_DATA[] = {
  0x01,                         // version
  0x01,                         // device type: 0x01 = Sense
  0x4f, 0xc2, 0x01, 0x1f,      // service UUID bytes 0-3
  0xb5, 0x45, 0x9e, 0x8f,      // service UUID bytes 4-7
  0xcc, 0xc5, 0xc9, 0xc3,      // service UUID bytes 8-11
  0x31, 0x91, 0x4b              // service UUID bytes 12-14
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

// ── BLE Callbacks ────────────────────────────────────────────────────────────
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

  // Configure BioAmp analog input
  analogReadResolution(12);        // 0-4095
  analogSetAttenuation(ADC_11db);  // 0-3.3V range
  pinMode(BIOAMP_PIN, INPUT);

  Serial.printf("[HW] BioAmp on GPIO%d (ADC1_CH6)\n", BIOAMP_PIN);

  // ── BLE Init ──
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

  // ── Build raw advertising data ──
  uint8_t idx = 0;

  rawAdvData[idx++] = 0x02;   // length
  rawAdvData[idx++] = 0x01;   // type = flags
  rawAdvData[idx++] = 0x06;   // LE General Discoverable + BR/EDR Not Supported

  rawAdvData[idx++] = ADV_MANUF_LEN - 1;
  rawAdvData[idx++] = 0xFF;   // Manufacturer Specific Data
  rawAdvData[idx++] = NEUROSHIELD_COMPANY_ID & 0xFF;
  rawAdvData[idx++] = (NEUROSHIELD_COMPANY_ID >> 8) & 0xFF;
  memcpy(&rawAdvData[idx], NS_MANUF_DATA, sizeof(NS_MANUF_DATA));
  idx += sizeof(NS_MANUF_DATA);

  esp_ble_gap_config_adv_data_raw(rawAdvData, idx);
  delay(100);

  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->start();

  Serial.printf("[BLE] Advertising as \"%s\"\n", DEVICE_NAME);
  Serial.println("[SYS] Ready. Streaming EEG data...");
  Serial.println("raw_adc,timestamp_us");
}

// ── Main Loop ────────────────────────────────────────────────────────────────
void loop() {
  static unsigned long lastSample = 0;
  unsigned long now = micros();

  if (now - lastSample >= SAMPLE_INTERVAL_US) {
    lastSample = now;

    // Read BioAmp output (12-bit ADC: 0-4095)
    uint16_t rawADC = analogRead(BIOAMP_PIN);

    // Send over serial as CSV: raw_value,timestamp
    Serial.printf("%u,%lu\n", rawADC, now);

    // Send over BLE (2 bytes: high, low)
    if (deviceConnected && pCharacteristic) {
      uint8_t buf[2] = { (uint8_t)(rawADC >> 8), (uint8_t)(rawADC & 0xFF) };
      pCharacteristic->setValue(buf, 2);
      pCharacteristic->notify();
    }
  }
}
