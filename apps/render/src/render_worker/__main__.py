import logging
import os
import signal
import tempfile
import threading
from pathlib import Path

from render_worker.client import Client
from render_worker.studio import Studio
from render_worker.worker import Worker


def main():
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    stop = threading.Event()
    for name in (signal.SIGTERM, signal.SIGINT):
        signal.signal(name, lambda *_: stop.set())
    studio = Studio(
        blender=os.environ.get("BLENDER", "blender"),
        background=Path(os.environ["RENDER_BACKGROUND"]),
        threads=int(os.environ.get("RENDER_THREADS", "2")),
    )
    client = Client(os.environ["MEDUSA_URL"], os.environ["RENDER_SECRET"])
    Worker(client, studio, Path(tempfile.gettempdir())).run_forever(stop)


if __name__ == "__main__":
    main()
