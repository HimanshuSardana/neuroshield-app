#!/usr/bin/env bash
# Flash firmware to ESP32 via USB

set -euo pipefail

cd "$(dirname "$0")/.."

export PATH="$HOME/.local/bin:$PATH"

PORT="${1:-/dev/ttyUSB0}"

echo "Flashing firmware to $PORT ..."

sg uucp -c "pio run --target upload --upload-port $PORT"

echo "Done."
