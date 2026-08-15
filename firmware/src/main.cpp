#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// Device name broadcast over BLE
#define DEVICE_NAME "NeuroShield Sense"

// Service UUID exposed on connection
#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"

// ── Manufacturer-specific data (used by the mobile app to filter devices) ──
// Company ID 0x4E53 = "NS" (NeuroShield) — not a registered Bluetooth SIG company,
// but works fine as a local identifier.
// Payload: version (1) + device type (1) + raw service UUID (16) = 18 bytes total
#define NEUROSHIELD_COMPANY_ID 0x4E53

static const uint8_t NS_MANUF_DATA[] = {
  0x01,                                           // version
  0x01,                                           // device type: 0x01 = Sense
  0x4f, 0xc2, 0x01, 0x1f,                        // ┐ service UUID
  0xb5, 0x45, 0x9e, 0x8f,                        // │ 4fafc201-1fb5-459e-
  0xcc, 0xc5, 0xc9, 0xc3,                        // │ 8fcc-c5c9c331914b
  0x31, 0x91, 0x4b                               // ┘ (raw bytes, little-endian)
};

// ── Raw advertising packet ──
// Structure: flags (3 bytes) + manufacturer data (22 bytes) = 25 bytes
#define ADV_FLAGS_LEN 3
#define ADV_MANUF_LEN (2 + sizeof(NS_MANUF_DATA))  // company ID (2) + payload

static uint8_t rawAdvData[ADV_FLAGS_LEN + ADV_MANUF_LEN];
static uint8_t rawScanRspData[1] = {0};  // empty scan response

BLEServer *pServer = nullptr;
BLECharacteristic *pCharacteristic = nullptr;
bool deviceConnected = false;

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *pServer) {
    deviceConnected = true;
    Serial.println("Client connected");
  }

  void onDisconnect(BLEServer *pServer) {
    deviceConnected = false;
    Serial.println("Client disconnected");
    pServer->startAdvertising();
  }
};

void setup() {
  Serial.begin(115200);
  Serial.println("Starting NeuroShield Sense BLE...");

  // Initialise the BLE stack
  BLEDevice::init(DEVICE_NAME);

  // Create the BLE server
  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new ServerCallbacks());

  // Create a BLE service
  BLEService *pService = pServer->createService(SERVICE_UUID);

  // Create a characteristic
  pCharacteristic = pService->createCharacteristic(
      CHARACTERISTIC_UUID,
      BLECharacteristic::PROPERTY_READ |
      BLECharacteristic::PROPERTY_NOTIFY);

  // Add a descriptor so clients can subscribe to notifications
  pCharacteristic->addDescriptor(new BLE2902());

  // Set an initial value
  uint8_t initialValue[] = {0x00};
  pCharacteristic->setValue(initialValue, 1);

  // Start the service
  pService->start();

  // ── Build raw advertising data ──
  uint8_t idx = 0;

  // Flags: 0x06 = LE General Discoverable + BR/EDR Not Supported
  rawAdvData[idx++] = 0x02;   // length
  rawAdvData[idx++] = 0x01;   // type = flags
  rawAdvData[idx++] = 0x06;   // value

  // Manufacturer-specific data
  rawAdvData[idx++] = ADV_MANUF_LEN - 1;  // length (total - 1, since type is separate)
  rawAdvData[idx++] = 0xFF;                // type = Manufacturer Specific Data
  rawAdvData[idx++] = NEUROSHIELD_COMPANY_ID & 0xFF;
  rawAdvData[idx++] = (NEUROSHIELD_COMPANY_ID >> 8) & 0xFF;
  memcpy(&rawAdvData[idx], NS_MANUF_DATA, sizeof(NS_MANUF_DATA));
  idx += sizeof(NS_MANUF_DATA);

  // Push the raw advertising data via ESP-IDF
  esp_ble_gap_config_adv_data_raw(rawAdvData, idx);
  delay(100);

  // Start advertising
  BLEAdvertising *pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->start();

  Serial.printf("Advertising as \"%s\"\n", DEVICE_NAME);
}

void loop() {
  delay(2000);
}
