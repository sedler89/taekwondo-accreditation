#!/usr/bin/env python3
import urllib.request, urllib.error, json, time, threading, statistics, argparse
from datetime import datetime
from dataclasses import dataclass
from typing import List

@dataclass
class RequestResult:
    endpoint: str
    method: str
    status_code: int
    response_time: float
    success: bool
    error: str = None

class LoadTestSession:
    def __init__(self, base_url: str, user_id: int):
        self.base_url = base_url
        self.access_token = None
        self.results: List[RequestResult] = []

    def _request(self, endpoint: str, method: str = "GET", data: dict = None):
        try:
            start = time.time()
            url = f"{self.base_url}{endpoint}"
            body = json.dumps(data).encode('utf-8') if data else None
            headers = {"Content-Type": "application/json"}
            if self.access_token:
                headers["Authorization"] = f"Bearer {self.access_token}"

            req = urllib.request.Request(url, data=body, headers=headers, method=method)
            try:
                resp = urllib.request.urlopen(req, timeout=10)
                return resp.status, time.time() - start, None
            except urllib.error.HTTPError as e:
                return e.code, time.time() - start, str(e)
        except Exception as e:
            return 0, time.time() - start, str(e)

    def login(self):
        status, elapsed, error = self._request("/api/v1/auth/login", "POST", {"username": "admin", "password": "admin123"})
        if status == 200:
            try:
                req = urllib.request.Request(f"{self.base_url}/api/v1/auth/login",
                    data=json.dumps({"username":"admin","password":"admin123"}).encode(),
                    headers={"Content-Type":"application/json"}, method="POST")
                resp = urllib.request.urlopen(req, timeout=10)
                self.access_token = json.loads(resp.read().decode()).get("access_token")
            except: pass
        self.results.append(RequestResult("/auth/login", "POST", status, elapsed, status==200, error))
        return status == 200

    def get_athletes(self):
        status, elapsed, error = self._request("/api/v1/athletes?limit=50&offset=0")
        self.results.append(RequestResult("/athletes", "GET", status, elapsed, status==200, error))
        return status == 200

    def get_health(self):
        status, elapsed, error = self._request("/api/v1/health")
        self.results.append(RequestResult("/health", "GET", status, elapsed, status==200, error))
        return status == 200

class LoadTester:
    def __init__(self, base_url: str, num_users: int, duration: int):
        self.base_url, self.num_users, self.duration = base_url, num_users, duration
        self.all_results, self.lock = [], threading.Lock()
        self.start_time = None

    def user_scenario(self, user_id: int):
        session = LoadTestSession(self.base_url, user_id)
        if not session.login():
            with self.lock: self.all_results.extend(session.results)
            return

        while (time.time() - self.start_time) < self.duration:
            for op in [session.get_health, session.get_athletes]:
                if (time.time() - self.start_time) >= self.duration: break
                op()
                time.sleep(0.3)

        with self.lock: self.all_results.extend(session.results)

    def run(self):
        print("\n" + "="*60)
        print("LOAD TEST: {} users, {}s".format(self.num_users, self.duration))
        print("="*60 + "\n")
        self.start_time = time.time()
        threads = [threading.Thread(target=self.user_scenario, args=(i,)) for i in range(self.num_users)]
        for t in threads:
            t.start()
            time.sleep(0.03)
        for t in threads:
            t.join()

        success = sum(1 for r in self.all_results if r.success)
        total = len(self.all_results)
        elapsed = time.time() - self.start_time

        print("[OK] Success: {}/{} ({:.1f}%)".format(success, total, 100*success/total if total > 0 else 0))
        print("[*] RPS: {:.1f}".format(total/elapsed if elapsed > 0 else 0))
        print("[T] Time: {:.2f}s".format(elapsed))

        endpoints = {}
        for r in self.all_results:
            k = "{} {}".format(r.method, r.endpoint)
            if k not in endpoints: endpoints[k] = {"times": [], "success": 0, "total": 0}
            endpoints[k]["total"] += 1
            if r.success:
                endpoints[k]["success"] += 1
                endpoints[k]["times"].append(r.response_time)

        print("\n" + "="*60)
        print("ENDPOINTS:\n")
        for k in sorted(endpoints.keys()):
            v = endpoints[k]
            times = v["times"]
            avg = statistics.mean(times) if times else 0
            print("  {}: {}/{} | Avg: {:.3f}s".format(k, v['success'], v['total'], avg))

        print("\n" + "="*60)
        if total > 0 and success > total * 0.8:
            print("[PASS] TEST PASSED - System is stable\n")
        else:
            print("[FAIL] TEST FAILED - System issues detected\n")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--users", type=int, default=20)
    parser.add_argument("--duration", type=int, default=30)
    parser.add_argument("--url", default="http://localhost:8000")
    args = parser.parse_args()
    LoadTester(args.url, args.users, args.duration).run()
