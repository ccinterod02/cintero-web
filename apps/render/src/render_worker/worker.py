import logging
import tempfile
import threading
from pathlib import Path

from render_worker.client import Halted, Refused, Unauthorized, Unreachable
from render_worker.studio import RejectedPiece, RenderFailed

VIEWS = ("entera", "frente", "detalle")
RENDER_ATTEMPTS = 2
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
            except Halted:
                if not stop.is_set():
                    log.error("Medusa refused the claim")
                worked = False
            except (Unauthorized, Unreachable, Refused) as error:
                log.error("%s", error)
                worked = False
            except Exception:
                log.exception("Unexpected answer from Medusa")
                worked = False
            if not worked:
                stop.wait(poll_seconds)

    def run_once(self, stop=None):
        stop = stop or threading.Event()
        job = self.client.claim(stop)
        if job is None:
            return False
        log.info("Job %s started", job["id"])
        halt = Halt(stop)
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
            except (Unauthorized, Unreachable, Refused) as error:
                log.warning("Heartbeat failed: %s", error)

    def _work(self, job, halt):
        try:
            with tempfile.TemporaryDirectory(dir=self.folder) as folder:
                size = self._render(job, Path(folder), halt)
            self.client.complete(job, size, halt)
            log.info("Job %s finished", job["id"])
        except Halted:
            log.warning("Job %s left for later", job["id"])
        except (Unauthorized, Unreachable):
            raise
        except (RejectedPiece, Refused) as error:
            self._fail(job, str(error), halt, permanent=True)
        except RenderFailed as error:
            self._fail(job, str(error), halt)
        except Exception as error:
            log.exception("Job %s broke", job["id"])
            self._fail(job, f"Unexpected error: {type(error).__name__}", halt)

    def _fail(self, job, reason, halt, permanent=False):
        log.error("Job %s failed: %s", job["id"], reason)
        try:
            self.client.fail(job, reason, permanent, halt)
        except Halted:
            log.warning("Job %s could not report its failure", job["id"])

    def _render(self, job, folder, halt):
        parts = self._download(job, folder, halt)
        piece = {"folder": folder, "views": job["views"], "parts": parts}
        size = self._attempt("size", self.studio.measure, piece, halt)
        if job["model"] and not job["model_done"]:
            model = self._attempt("model", self.studio.model, piece, halt)
            self.client.model(job, model, halt)
        for combination in job["combinations"]:
            for view in VIEWS:
                if f"{combination['id']}/{view}" not in job["done"]:
                    name = f"{combination['id']}/{view}"
                    photo = self._attempt(name, self.studio.photo, piece, combination, view, halt)
                    self.client.photo(job, combination["id"], view, photo, halt)
        return size

    def _download(self, job, folder, halt):
        parts = []
        for index, part in enumerate(job["parts"]):
            if halt.is_set():
                raise Halted
            file = folder / f"part-{index}.stl"
            file.write_bytes(self.client.part(job, part["id"], halt))
            parts.append({"file": file, "material": part["material"]})
        return parts

    def _attempt(self, name, render, *arguments):
        for attempt in range(1, RENDER_ATTEMPTS + 1):
            try:
                return render(*arguments)
            except RenderFailed as error:
                if attempt == RENDER_ATTEMPTS:
                    raise RenderFailed(f"{name}: {error}") from error
