#!/bin/bash
# Sarvam AI Metrics Seeder Script

set -e

echo "🚀 Starting Sarvam AI Metrics Seeder"
echo "===================================="

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Start infrastructure
echo "📦 Starting Prometheus and Pushgateway..."
docker compose up -d prometheus pushgateway

# Wait for pushgateway to be ready
echo "⏳ Waiting for Pushgateway to be ready..."
sleep 5

# Check if pushgateway is running
if ! curl -s http://localhost:9091/-/healthy > /dev/null; then
    echo "❌ Pushgateway is not responding. Check docker compose logs."
    exit 1
fi

echo "✅ Pushgateway is ready!"

# Install Python dependencies
echo "🐍 Installing Python dependencies..."
pip install -q -r requirements.txt

# Run the seeder
echo ""
echo "📊 Starting metrics seeder..."
echo "   - Seeding 24 hours of historical data"
echo "   - Then streaming live metrics every 5 seconds"
echo ""
echo "📈 Grafana Dashboard: http://localhost:3000"
echo "   - Username: admin"
echo "   - Password: admin"
echo ""
echo "🔍 Prometheus: http://localhost:9090"
echo ""
echo "Press Ctrl+C to stop seeding"
echo "===================================="
echo ""

python3 seed_metrics.py
