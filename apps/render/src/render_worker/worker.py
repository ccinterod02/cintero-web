import logging
import tempfile
import threading
from pathlib import Path

from render_worker.client import Halted, Unreachable
from render_worker.studio import RejectedPiece, RenderFailed

VIEWS = ("entera", "frente", "detalle")
PHOTO_ATTEMPTS = 2
log = logging.getLogger(__name__)


class Halt:
    def __init__(self, stop):
        self.stop = stop
        self.lease_lost = threading.Event()

    def is_set(self):
        return self.lease_lost.is_set() or self.stop.is_set()


class Worker:
    def __init__(self, client, studio, folder, heartbeat_seconds=30):
        self.client = client
        self.studio = studio
        self.folder = folder
        self.heartbeat_seconds = heartbeat_seconds

    def run_forever(self, stop, poll_seconds=10):
        while not stop.is_set():
            try:
                worked = self.run_once(stop)
            except (PermissionError, Unreachable) as error:
                log.error("%s", error)
                worked = False
            if not worked:
                stop.wait(poll_seconds)

    def run_once(self, stop=None):
        job = self.client.claim()
        if job is None:
            return False
        log.info("Job %s started", job["id"])
        halt = Halt(stop or threading.Event())
        finished = threading.Event()
        beat = threading.Thread(target=self._keep_lease, args=(job, halt, finished), daemon=True)
        beat.start()
        try:
            self._work(job, halt)
        finally:
            finished.set()
            beat.join()
        return True

    def _keep_lease(self, job, halt, finished):
        while not finished.wait(self.heartbeat_seconds):
            try:
                self.client.heartbeat(job)
            except Halted:
                halt.lease_lost.set()
                return
            except (PermissionError, Unreachable) as error:
                log.warning("Heartbeat failed: %s", error)

    def _work(self, job, halt):
        try:
            with tempfile.TemporaryDirectory(dir=self.folder) as folder:
                size = self._render(job, Path(folder), halt)
            self.client.complete(job, size)
            log.info("Job %s finished", job["id"])
        except Halted:
            log.warning("Job %s left for later", job["id"])
        except (PermissionError, Unreachable):
            raise
        except RejectedPiece as error:
            self._fail(job, str(error), permanent=True)
        except RenderFailed as error:
            self._fail(job, str(error))
        except Exception as error:
            log.exception("Job %s broke", job["id"])
            self._fail(job, f"Unexpected error: {type(error).__name__}")

    def _fail(self, job, reason, permanent=False):
        log.error("Job %s failed: %s", job["id"], reason)
        try:
            self.client.fail(job, reason, permanent)
        except Halted:
            log.warning("Job %s had already lost its lease", job["id"])

    def _render(self, job, folder, halt):
        piece = {"folder": folder, "views": job["views"], "parts": self._download(job, folder)}
        size = self.studio.measure(piece, halt)
        if job["model"] and not job["model_done"]:
            self.client.model(job, self.studio.model(piece, halt))
        for combination in job["combinations"]:
            for view in VIEWS:
                if f"{combination['id']}/{view}" not in job["done"]:
                    photo = self._photo(piece, combination, view, halt)
                    self.client.photo(job, combination["id"], view, photo)
        return size

    def _download(self, job, folder):
        parts = []
        for index, part in enumerate(job["parts"]):
            file = folder / f"part-{index}.stl"
            file.write_bytes(self.client.part(job, part["id"]))
            parts.append({"file": file, "material": part["material"]})
        return parts

    def _photo(self, piece, combination, view, halt):
        for attempt in range(1, PHOTO_ATTEMPTS + 1):
            try:
                return self.studio.photo(piece, combination, view, halt)
            except RenderFailed as error:
                if attempt == PHOTO_ATTEMPTS:
                    raise RenderFailed(f"{combination['id']}/{view}: {error}") from error
