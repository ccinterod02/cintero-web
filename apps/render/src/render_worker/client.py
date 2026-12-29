import json
import time
from urllib.parse import quote

import urllib3

PASSING = (408, 425, 429)


class Halted(Exception):
    pass


class LeaseLost(Halted):
    pass


class Unreachable(Exception):
    pass


class Unauthorized(Exception):
    pass


class Refused(Exception):
    pass


class Client:
    def __init__(self, base_url, secret, attempts=8, retry_wait=1.0, timeout=60):
        if not base_url.startswith(("http://", "https://")):
            raise ValueError("The Medusa URL must start with http:// or https://")
        self.base_url = base_url.rstrip("/")
        self.secret = secret
        self.attempts = attempts
        self.retry_wait = retry_wait
        self.timeout = timeout
        self.http = urllib3.PoolManager(retries=False)

    def claim(self, stop):
        body = self._send("POST", ["claim"], stop=stop)
        return json.loads(body) if body else None

    def part(self, job, part_id, stop):
        return self._send("GET", [job["id"], "parts", part_id], job=job, stop=stop)

    def photo(self, job, combination, view, content, stop):
        path = [job["id"], "photos", combination, view]
        self._send("PUT", path, content, "image/jpeg", job, stop)

    def model(self, job, content, stop):
        self._send("PUT", [job["id"], "model"], content, "model/gltf-binary", job, stop)

    def heartbeat(self, job):
        self._send("POST", [job["id"], "heartbeat"], job=job, attempts=1, timeout=10)

    def complete(self, job, size, stop):
        self._send_json(job, "complete", {"size": size}, stop)

    def fail(self, job, error, permanent, stop):
        self._send_json(job, "fail", {"error": error, "permanent": permanent}, stop)

    def _send_json(self, job, action, data, stop):
        body = json.dumps(data).encode()
        self._send("POST", [job["id"], action], body, "application/json", job, stop)

    def _pause(self, attempt, stop):
        deadline = time.monotonic() + min(self.retry_wait * 2**attempt, 30)
        while True:
            if stop and stop.is_set():
                raise Halted
            left = deadline - time.monotonic()
            if left <= 0:
                return
            time.sleep(min(left, 0.1))

    def _send(
        self,
        method,
        path,
        body=None,
        content_type=None,
        job=None,
        stop=None,
        attempts=None,
        timeout=None,
    ):
        url = "/".join([self.base_url, "render", "jobs", *(quote(p, safe="") for p in path)])
        headers = {"Authorization": f"Bearer {self.secret}"}
        if job:
            headers["X-Render-Lease"] = job["lease"]
        if content_type:
            headers["Content-Type"] = content_type
        for attempt in range(attempts or self.attempts):
            if attempt:
                self._pause(attempt - 1, stop)
            try:
                response = self.http.request(
                    method, url, body=body, headers=headers, timeout=timeout or self.timeout
                )
            except urllib3.exceptions.HTTPError:
                continue
            if response.status < 300:
                return response.data
            if response.status in (401, 403):
                raise Unauthorized("Medusa rejected the render secret")
            if response.status == 409:
                raise LeaseLost
            if 400 <= response.status < 500 and response.status not in PASSING:
                raise Refused(f"Medusa answered {response.status} to {path[1] if job else path[0]}")
        raise Unreachable("Medusa does not answer")
