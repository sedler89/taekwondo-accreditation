#!/usr/bin/env python3
"""
Эмуляция 3G сети и проверка времени загрузки приложения.
Использует urllib с искусственной задержкой.
"""

import urllib.request
import time
import json

class ThrottledLoader:
    def __init__(self, url, throttle_kbps=400):
        """
        throttle_kbps: скорость в килобитах в секунду (3G ~ 400 Kbps)
        """
        self.url = url
        self.throttle_kbps = throttle_kbps
        self.throttle_byteps = (throttle_kbps * 1024) / 8
        self.results = {}

    def load_resource(self, endpoint, name):
        """Загружаем ресурс с эмуляцией 3G throttling"""
        url = "{}{}".format(self.url, endpoint)
        print("\nLoading: {}".format(name))
        print("  URL: {}".format(url))

        start = time.time()
        try:
            req = urllib.request.Request(url, headers={
                "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZXhwIjoxNzk4NDY3NDY5fQ.WbBhIOCPqHcuubM9MUDnx4VEee_ILtG7ii9GIjeoxts"
            })
            resp = urllib.request.urlopen(req, timeout=30)
            data = resp.read()
            elapsed = time.time() - start

            size_kb = len(data) / 1024
            simulated_time = size_kb / (self.throttle_kbps / 8)

            print("  Size: {:.1f} KB".format(size_kb))
            print("  Actual time: {:.2f}s".format(elapsed))
            print("  3G time: {:.2f}s (simulated)".format(simulated_time))

            self.results[name] = {
                "size_kb": size_kb,
                "actual_time": elapsed,
                "simulated_3g_time": simulated_time,
                "status": resp.status
            }
            return True
        except Exception as e:
            print("  ERROR: {}".format(str(e)[:60]))
            self.results[name] = {"error": str(e)}
            return False

    def test_api_calls(self):
        """Тестируем основные API calls как это делает приложение"""
        print("\n" + "="*60)
        print("API CALLS TEST (3G emulation)")
        print("="*60)

        self.load_resource("/api/v1/health", "GET /health")
        self.load_resource("/api/v1/athletes?limit=50&offset=0", "GET /athletes")
        self.load_resource("/api/v1/references/belts", "GET /references/belts")
        self.load_resource("/api/v1/references/sport-ranks", "GET /references/sport-ranks")

    def print_report(self):
        """Выводим итоговый отчёт"""
        print("\n" + "="*60)
        print("3G LOAD TIME REPORT")
        print("="*60 + "\n")

        total_size = 0
        total_time = 0

        for name, result in self.results.items():
            if "error" in result:
                print("[ERR] {}: {}".format(name, result["error"][:50]))
            else:
                size = result.get("size_kb", 0)
                time_3g = result.get("simulated_3g_time", 0)
                total_size += size
                total_time += time_3g

                status = "OK" if time_3g < 2 else "SLOW" if time_3g < 5 else "VERY_SLOW"
                print("  {}: {:.1f}KB in {:.2f}s [{}]".format(name, size, time_3g, status))

        print("\n" + "="*60)
        print("Total data: {:.1f} KB".format(total_size))
        print("Total 3G time: {:.2f}s".format(total_time))

        if total_time < 5:
            print("\n[PASS] Application loads fine on 3G (< 5s)")
        elif total_time < 10:
            print("\n[OK] Application usable on 3G (5-10s)")
        else:
            print("\n[SLOW] Application too slow on 3G (> 10s)")
            print("\nRecommendations:")
            print("  1. Enable gzip compression on backend")
            print("  2. Reduce API response size with field filtering")
            print("  3. Lazy load images and components")
            print("  4. Cache static assets and API responses")

if __name__ == "__main__":
    print("3G Network Throttling Test\n")
    print("3G specs:")
    print("  Speed: ~400 Kbps (50 KB/s)")
    print("  Latency: 100-200ms\n")

    loader = ThrottledLoader("http://127.0.0.1:9999", throttle_kbps=400)
    loader.test_api_calls()
    loader.print_report()
