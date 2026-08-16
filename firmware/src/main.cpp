/*
 * EEG Filter - BioAmp EXG Pill
 * https://github.com/upsidedownlabs/BioAmp-EXG-Pill
 *
 * Adapted for ESP32 (3V3, GND, D34)
 *
 * Band-Pass Butterworth IIR digital filter
 * Sampling rate: 256 Hz, frequency: 0.5 - 29.5 Hz (EEG band)
 * Order 4, implemented as second-order sections (biquads)
 */

#include <Arduino.h>

#define SAMPLE_RATE 256
#define BAUD_RATE 115200
#define INPUT_PIN 34  // D34 (ADC1_CH6)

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
        Serial.println(signal);
    }
}
