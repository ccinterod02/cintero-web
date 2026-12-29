import json
import logging
import os
import signal
import subprocess
import tempfile
import time
from pathlib import Path

from render_worker.client import Halted
from render_worker.compose import compose, load_background

SCENE = Path(__file__).with_name("scene.py")
log = logging.getLogger(__name__)


class RenderFailed(Exception):
    pass


class RejectedPiece(Exception):
    pass


class Studio:
    def __init__(self, blender, background, threads=2, samples=28, timeout=1800):
        self.blender = blender
        self.background = load_background(background)
        self.threads = threads
        self.samples = samples
        self.timeout = timeout

    def measure(self, piece, stop):
        with self._run("measure", piece, stop) as output:
            return self._result(output)["size"]

    def model(self, piece, stop):
        with self._run("model", piece, stop) as output:
            return (output / "model.glb").read_bytes()

    def photo(self, piece, combination, view, stop):
        extra = {"materials": combination["materials"], "view": view, "samples": self.samples}
        with self._run("photo", piece, stop, **extra) as output:
            return compose(self.background, output / "layer.png", self._result(output)["crop"])

    def _result(self, output):
        return json.loads((output / "result.json").read_text())

    def _run(self, action, piece, stop, **extra):
        folder = tempfile.TemporaryDirectory(dir=piece["folder"])
        try:
            output = Path(folder.name)
            for index, part in enumerate(piece["parts"]):
                (output / f"part-{index}.stl").symlink_to(part["file"].resolve())
            self._blender(output, {"action": action, **self._task(piece), **extra}, stop)
        except BaseException:
            folder.cleanup()
            raise
        return _Output(folder)

    def _task(self, piece):
        parts = [{"material": part["material"]} for part in piece["parts"]]
        return {"parts": parts, "views": piece["views"]}

    def _blender(self, output, task, stop):
        (output / "task.json").write_text(json.dumps(task))
        command = [
            self.blender,
            "--background",
            "--factory-startup",
            "--threads",
            str(self.threads),
            "--python-exit-code",
            "1",
            "--python",
            str(SCENE),
        ]
        environment = {key: value for key, value in os.environ.items() if key != "RENDER_SECRET"}
        with (output / "blender.log").open("w+") as output_log:
            process = subprocess.Popen(  # noqa: S603
                command,
                cwd=output,
                stdout=output_log,
                stderr=subprocess.STDOUT,
                start_new_session=True,
                env=environment,
            )
            try:
                self._wait(process, stop)
            finally:
                if process.poll() is None:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait()
            if process.returncode:
                output_log.seek(0)
                log.error("Blender failed: %s", output_log.read()[-4000:])
        self._check(process.returncode, output)

    def _wait(self, process, stop):
        deadline = time.monotonic() + self.timeout
        while process.poll() is None:
            if stop.is_set():
                raise Halted
            if time.monotonic() > deadline:
                raise RenderFailed(f"Blender took more than {self.timeout / 60:g} minutes")
            time.sleep(0.1)

    def _check(self, code, output):
        if code == -signal.SIGKILL:
            raise RenderFailed("Blender ran out of memory")
        if code or not (output / "result.json").exists():
            raise RenderFailed("Blender failed")
        reason = self._result(output).get("rejected")
        if reason:
            raise RejectedPiece(reason)


class _Output:
    def __init__(self, folder):
        self.folder = folder

    def __enter__(self):
        return Path(self.folder.name)

    def __exit__(self, *error):
        self.folder.cleanup()
