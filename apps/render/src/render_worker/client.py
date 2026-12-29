import json
import time
from urllib.parse import quote

import urllib3


class Halted(Exception):
    pass


class LeaseLost(Halted):
    pass


class Unreachable(Exception):
    pass


class Client:
    def __init__(self, base_url, secret, attempts=8, retry_wait=1.0, timeout=60):
        if not base_url.startswith(("http://", "https://")):
            raise ValueError("The Medusa URL must start with http:// or https://")
        self.base_url = base_url.rstrip("/")
        self.secret = secret
        self.attempts = attempts
        self.retry_wait = retry_wait
        self.http = urllib3.PoolManager(timeout=timeout, retries=False)

    def claim(self):
        body = self._send("POST", ["claim"])
        return json.loads(body) if body else None

    def part(self, job, part_id):
        return self._send("GET", [job["id"], "parts", part_id], job=job)

    def photo(self, job, combination, view, content):
        path = [job["id"], "photos", combination, view]
        self._send("PUT", path, content, "image/jpeg", job)

    def model(self, job, content):
        self._send("PUT", [job["id"], "model"], content, "model/gltf-binary", job)

    def heartbeat(self, job):
        self._send("POST", [job["id"], "heartbeat"], job=job)

    def complete(self, job, size):
        self._send_json(job, "complete", {"size": size})

    def fail(self, job, error, permanent):
        self._send_json(job, "fail", {"error": error, "permanent": permanent})

    def _send_json(self, job, action, data):
        self._send("POST", [job["id"], action], json.dumps(data).encode(), "application/json", job)

    def _send(self, method, path, body=None, content_type=None, job=None):
        url = "/".join([self.base_url, "render", "jobs", *(quote(p, safe="") for p in path)])
        headers = {"Authorization": f"Bearer {self.secret}"}
        if job:
            headers["X-Render-Lease"] = job["lease"]
        if content_type:
            headers["Content-Type"] = content_type
        for attempt in range(self.attempts):
            if attempt:
                time.sleep(min(self.retry_wait * 2 ** (attempt - 1), 30))
            try:
                response = self.http.request(method, url, body=body, headers=headers)
            except urllib3.exceptions.HTTPError:
                continue
            if response.status < 300:
                return response.data
            if response.status in (401, 403):
                raise PermissionError("Medusa rejected the render secret")
            if response.status == 409:
                raise LeaseLost
            if response.status < 500 and response.status != 429:
                raise Unreachable(f"Medusa answered {response.status} to {method}")
        raise Unreachable("Medusa does not answer")
