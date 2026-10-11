/*
 * EEG Filter - BioAmp EXG Pill
 * https://github.com/upsidedownlabs/BioAmp-EXG-Pill
 *
 * Adapted for ESP32 (3V3, GND, D34)
 *
 * Band-Pass Butterworth IIR digital filter
 * Sampling rate: 256 Hz, frequency: 0.5 - 29.5 Hz (EEG band)
 * Order 4, implemented as second-order sections (biquads)
 *
 * BLE: advertises as "NeuroShield Sense" and streams filtered EEG samples
 * over a GATT NOTIFY characteristic. UUIDs match apps/mobile/lib/ble.ts.
 */

#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEServer.h>
#include <BLEAdvertising.h>

#define SAMPLE_RATE 256
#define BAUD_RATE 115200
#define INPUT_PIN 34  // D34 (ADC1_CH6)

// ── BLE config (must match apps/mobile/lib/ble.ts) ──────────────────────────
#define BLE_DEVICE_NAME "NeuroShield Sense"
#define BLE_SERVICE_UUID "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define BLE_CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"
// Company ID 0x4e53 ("NS") advertised as manufacturer data, little-endian.
#define BLE_MANUFACTURER_DATA "\x53\x4e"

// EEG samples are packed as float32 and sent in batches of this size.
// 64 samples @ 256 Hz ≈ 250 ms per notification.
// NOTE: 64 float32 = 256 bytes per notify, which needs an MTU >= 259.
// The mobile app requests MTU 512 after connecting; with the default 23-byte
// MTU the stack truncates each notify to 20 bytes (5 samples) and a 30 s
// session yields ~600 samples instead of 7680. Keep batch at 64 and fix MTU
// on the central side — do NOT shrink the batch to 5.
#define EEG_BATCH_SIZE 64

BLECharacteristic *eegCharacteristic = nullptr;
float eegBatch[EEG_BATCH_SIZE];
size_t eegBatchCount = 0;

// Restart advertising after a client disconnects (ESP32 stops advertising
// automatically once a connection is established). The short delay lets the
// GAP stack process the connection-close event; restarting immediately can
// fail with ESP_ERR_INVALID_STATE and leave the device undiscoverable.
class NeuroShieldServerCallbacks : public BLEServerCallbacks {
    void onDisconnect(BLEServer *server) {
        Serial.println("Client disconnected, restarting advertising");
        delay(100);
        server->getAdvertising()->start();
    }
};

// Band-Pass Butterworth IIR digital filter, generated using filter_gen.py.
// Sampling rate: 256.0 Hz, frequency: [0.5, 29.5] Hz.
// Filter is order 4, implemented as second-order sections (biquads).
float EEGFilter(float input) {
    float output = input;
    {
        static float z1, z2;
        float x = output - -0.95391350 * z1 - 0.25311356 * z2;
        output = 0.00735282 * x + 0.01470564 * z1 + 0.00735282 * z2;
        z2 = z1;
        z1 = x;
    }
    {
        static float z1, z2;
        float x = output - -1.20596630 * z1 - 0.60558332 * z2;
        output = 1.00000000 * x + 2.00000000 * z1 + 1.00000000 * z2;
        z2 = z1;
        z1 = x;
    }
    {
        static float z1, z2;
        float x = output - -1.97690645 * z1 - 0.97706395 * z2;
        output = 1.00000000 * x + -2.00000000 * z1 + 1.00000000 * z2;
        z2 = z1;
        z1 = x;
    }
    {
        static float z1, z2;
        float x = output - -1.99071687 * z1 - 0.99086813 * z2;
        output = 1.00000000 * x + -2.00000000 * z1 + 1.00000000 * z2;
        z2 = z1;
        z1 = x;
    }
    return output;
}

void setup() {
    Serial.begin(BAUD_RATE);
    analogReadResolution(12);        // 0-4095
    analogSetAttenuation(ADC_11db);  // 0-3.3V range

    // ── BLE setup ──────────────────────────────────────────────────────────
    BLEDevice::init(BLE_DEVICE_NAME);
    BLEServer *server = BLEDevice::createServer();
    server->setCallbacks(new NeuroShieldServerCallbacks());

    BLEService *service = server->createService(BLE_SERVICE_UUID);
    eegCharacteristic = service->createCharacteristic(
        BLE_CHARACTERISTIC_UUID,
        BLECharacteristic::PROPERTY_READ | BLECharacteristic::PROPERTY_NOTIFY
    );
    eegCharacteristic->setValue((uint8_t *)eegBatch, 0);
    service->start();

    BLEAdvertising *advertising = server->getAdvertising();
    BLEAdvertisementData advData;
    // Keep the payload under the 31-byte advertisement limit:
    // flags (3) + name (18) + manufacturer data (4) = 25 bytes.
    // The service UUID is discovered via GATT after connecting, so it
    // does not need to be in the advertisement.
    advData.setName(BLE_DEVICE_NAME);
    advData.setManufacturerData(std::string(BLE_MANUFACTURER_DATA, 2));
    advertising->setAdvertisementData(advData);
    advertising->start();
    Serial.println("BLE advertising started");
}

void loop() {
    // Calculate elapsed time
    static unsigned long past = 0;
    unsigned long present = micros();
    unsigned long interval = present - past;
    past = present;

    // Run timer
    static long timer = 0;
    timer -= interval;

    // Sample
    if (timer < 0) {
        timer += 1000000 / SAMPLE_RATE;
        float sensor_value = analogRead(INPUT_PIN);
        float signal = EEGFilter(sensor_value);
        // Decimated log for the USB debug plot: print every 4th sample.
        // 64 lines/s × ~10 chars ≈ 6 kbaud of the 115200 baud UART — small
        // enough to not jitter sampling or delay BLE notifies, but fast
        // enough to show alpha (8-13 Hz needs >26 Hz sampling; the old
        // every-32nd decimation to ~8 Hz aliased it into invisibility).
        // The BLE path is unaffected and still streams full 256 Hz.
        static uint8_t logDiv = 0;
        if (++logDiv >= 4) {
            logDiv = 0;
            Serial.println(signal);
        }

        // Stream over BLE in batches
        eegBatch[eegBatchCount++] = signal;
        if (eegBatchCount >= EEG_BATCH_SIZE) {
            if (eegCharacteristic != nullptr) {
                eegCharacteristic->setValue((uint8_t *)eegBatch, eegBatchCount * sizeof(float));
                eegCharacteristic->notify();
            }
            eegBatchCount = 0;
        }
    }
}
