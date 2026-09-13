#!/usr/bin/env python3
"""
Sarvam AI Metrics Seeder
Pushes realistic metrics to Prometheus Pushgateway for Grafana dashboard.
"""

import time
import random
import requests
from datetime import datetime, timedelta
from prometheus_client import Counter, Histogram, Gauge, CollectorRegistry, push_to_gateway

PUSHGATEWAY_URL = "localhost:9091"
JOB_NAME = "sarvam_ai"

# Create custom registry
registry = CollectorRegistry()

# Define metrics
http_requests_total = Counter(
    'sarvam_http_requests_total',
    'Total HTTP requests',
    ['method', 'endpoint', 'status'],
    registry=registry
)

http_request_duration_seconds = Histogram(
    'sarvam_http_request_duration_seconds',
    'HTTP request duration in seconds',
    ['method', 'endpoint'],
    buckets=[0.05, 0.1, 0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 5.0, 10.0],
    registry=registry
)

active_users = Gauge(
    'sarvam_active_users',
    'Number of active users',
    registry=registry
)

api_calls_total = Counter(
    'sarvam_api_calls_total',
    'Total API calls by model',
    ['model', 'task_type'],
    registry=registry
)

model_inference_duration = Histogram(
    'sarvam_model_inference_duration_seconds',
    'Model inference duration',
    ['model'],
    buckets=[0.1, 0.25, 0.5, 1.0, 2.0, 3.0, 5.0, 10.0],
    registry=registry
)

tokens_processed = Counter(
    'sarvam_tokens_processed_total',
    'Total tokens processed',
    ['model'],
    registry=registry
)

concurrent_requests = Gauge(
    'sarvam_concurrent_requests',
    'Number of concurrent requests',
    registry=registry
)

error_rate = Gauge(
    'sarvam_error_rate',
    'Current error rate percentage',
    registry=registry
)

# Simulate time series data
def get_time_series_value(base, variation, hour_of_day):
    """Generate realistic time series value with daily pattern"""
    # Daily pattern: low at night, peaks during business hours
    daily_factor = 0.3 + 0.7 * (0.5 + 0.5 * ((hour_of_day - 10) / 6))
    daily_factor = max(0.2, min(1.2, daily_factor))
    
    # Add some randomness
    noise = random.uniform(1 - variation, 1 + variation)
    
    return base * daily_factor * noise

def seed_metrics():
    """Seed metrics for the past 24 hours"""
    print("Starting metrics seeding...")
    
    now = datetime.now()
    
    # Seed historical data points
    for hours_ago in range(24, 0, -1):
        timestamp = now - timedelta(hours=hours_ago)
        hour = timestamp.hour
        
        # Simulate realistic usage patterns
        base_users = get_time_series_value(150, 0.3, hour)
        base_latency = get_time_series_value(0.85, 0.2, hour)  # 850ms base latency
        base_requests = get_time_series_value(50, 0.4, hour)
        
        print(f"Seeding data for {timestamp.strftime('%Y-%m-%d %H:%M')}...")
        
        # Push current snapshot (simulates accumulated metrics)
        try:
            # Simulate different endpoints
            endpoints = [
                ('/v1/completions', 'POST'),
                ('/v1/embeddings', 'POST'),
                ('/v1/chat/completions', 'POST'),
                ('/v1/models', 'GET'),
                ('/v1/health', 'GET'),
            ]
            
            for endpoint, method in endpoints:
                # Add requests
                num_requests = int(base_requests * random.uniform(0.8, 1.2))
                status = '200' if random.random() > 0.05 else '500'
                http_requests_total.labels(method=method, endpoint=endpoint, status=status).inc(num_requests)
                
                # Add latency samples
                for _ in range(min(num_requests, 100)):
                    latency = base_latency * random.uniform(0.5, 2.0)
                    http_request_duration_seconds.labels(method=method, endpoint=endpoint).observe(latency)
            
            # Update active users
            active_users.set(int(base_users))
            
            # Simulate API calls by model
            models = ['sarvam-2b', 'sarvam-7b', 'sarvam-13b']
            task_types = ['text-generation', 'translation', 'summarization', 'question-answering']
            
            for model in models:
                for task in task_types:
                    calls = int(base_requests * random.uniform(0.1, 0.3))
                    api_calls_total.labels(model=model, task_type=task).inc(calls)
                    
                    # Inference duration per model
                    model_latency = base_latency * {'sarvam-2b': 0.5, 'sarvam-7b': 1.0, 'sarvam-13b': 1.8}[model]
                    for _ in range(min(calls, 50)):
                        model_inference_duration.labels(model=model).observe(model_latency * random.uniform(0.7, 1.5))
                    
                    # Tokens processed
                    tokens = calls * random.randint(100, 1000)
                    tokens_processed.labels(model=model).inc(tokens)
            
            # Concurrent requests and error rate
            concurrent_requests.set(int(base_users * 0.3))
            error_rate.set(random.uniform(0.1, 2.5))
            
            # Push to gateway
            push_to_gateway(PUSHGATEWAY_URL, job=JOB_NAME, registry=registry)
            
        except Exception as e:
            print(f"Warning: Could not push to pushgateway: {e}")
    
    print("Historical data seeded!")
    print("\nNow streaming live metrics. Press Ctrl+C to stop.")
    print("Grafana dashboard: http://localhost:3000")
    print("Prometheus: http://localhost:9090")
    
    # Continue streaming live metrics
    try:
        while True:
            hour = datetime.now().hour
            
            # Update metrics with realistic values
            base_users = get_time_series_value(150, 0.3, hour)
            base_latency = get_time_series_value(0.85, 0.2, hour)
            
            # Active users fluctuate
            active_users.set(int(base_users + random.uniform(-10, 10)))
            
            # Concurrent requests
            concurrent_requests.set(int(base_users * 0.3 * random.uniform(0.8, 1.2)))
            
            # Error rate (usually low, occasionally spikes)
            error_rate.set(random.uniform(0.1, 1.5) if random.random() > 0.05 else random.uniform(3.0, 8.0))
            
            # Add new requests
            endpoints = [
                ('/v1/completions', 'POST'),
                ('/v1/embeddings', 'POST'),
                ('/v1/chat/completions', 'POST'),
            ]
            
            for endpoint, method in endpoints:
                num_requests = int(random.uniform(5, 20))
                status = '200' if random.random() > 0.05 else '500'
                http_requests_total.labels(method=method, endpoint=endpoint, status=status).inc(num_requests)
                
                for _ in range(num_requests):
                    latency = base_latency * random.uniform(0.5, 2.0)
                    http_request_duration_seconds.labels(method=method, endpoint=endpoint).observe(latency)
            
            # Model metrics
            models = ['sarvam-2b', 'sarvam-7b', 'sarvam-13b']
            task_types = ['text-generation', 'translation', 'summarization']
            
            for model in models:
                task = random.choice(task_types)
                calls = random.randint(1, 5)
                api_calls_total.labels(model=model, task_type=task).inc(calls)
                
                model_latency = base_latency * {'sarvam-2b': 0.5, 'sarvam-7b': 1.0, 'sarvam-13b': 1.8}[model]
                for _ in range(calls):
                    model_inference_duration.labels(model=model).observe(model_latency * random.uniform(0.7, 1.5))
                    tokens_processed.labels(model=model).inc(random.randint(100, 1000))
            
            push_to_gateway(PUSHGATEWAY_URL, job=JOB_NAME, registry=registry)
            time.sleep(5)
            
    except KeyboardInterrupt:
        print("\nMetrics seeding stopped.")

if __name__ == "__main__":
    seed_metrics()
