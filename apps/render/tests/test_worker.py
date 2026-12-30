import threading
import time

import pytest
from conftest import SECRET, make_job

from render_worker.client import Client, LeaseLost, Unauthorized, Unreachable
from render_worker.studio import RejectedPiece, RenderFailed
from render_worker.worker import Worker


class FakeStudio:
    def __init__(self):
        self.photos = []
        self.models = 0
        self.failures = []
        self.on_photo = lambda: None

    def measure(self, piece, stop):
        assert all(part["file"].read_bytes() for part in piece["parts"])
        return {"width": 40.0, "depth": 20.0, "height": 50.0}

    def model(self, piece, stop):
        self.models += 1
        return b"glb"

    def photo(self, piece, combination, view, stop):
        self.on_photo()
        if self.failures:
            raise self.failures.pop(0)
        if stop.is_set():
            raise LeaseLost
        self.photos.append((combination["id"], view))
        return f"{combination['id']}-{view}".encode()


@pytest.fixture
def studio():
    return FakeStudio()


@pytest.fixture
def worker(medusa, studio, tmp_path):
    client = Client(medusa.url, SECRET, retry_wait=0)
    return Worker(client, studio, tmp_path, heartbeat_seconds=0.02)


def test_does_nothing_without_jobs(worker, medusa):
    assert worker.run_once() is False
    assert medusa.completed == medusa.failed == []


def test_delivers_three_photos_per_combination_the_model_and_the_size(worker, medusa):
    medusa.jobs.append(make_job())

    assert worker.run_once() is True

    assert medusa.photos == {
        f"{color}/{view}": f"{color}-{view}".encode()
        for color in ("ivory", "coal")
        for view in ("entera", "frente", "detalle")
    }
    assert medusa.models == {"job-1": b"glb"}
    assert medusa.completed == [{"size": {"width": 40.0, "depth": 20.0, "height": 50.0}}]
    assert medusa.failed == []


def test_continues_with_the_missing_photos(worker, medusa, studio):
    done = ["ivory/entera", "ivory/frente", "ivory/detalle", "coal/entera"]
    medusa.jobs.append(make_job(done=done, model_done=True))

    worker.run_once()

    assert studio.photos == [("coal", "frente"), ("coal", "detalle")]
    assert studio.models == 0
    assert len(medusa.completed) == 1


def test_skips_the_model_when_the_piece_has_no_viewer(worker, medusa, studio):
    medusa.jobs.append(make_job(model=False))

    worker.run_once()

    assert studio.models == 0
    assert medusa.models == {}
    assert len(medusa.completed) == 1


def test_repeats_a_photo_that_failed_once(worker, medusa, studio):
    studio.failures = [RenderFailed("Blender ran out of memory")]
    medusa.jobs.append(make_job())

    worker.run_once()

    assert len(medusa.photos) == 6
    assert medusa.failed == []


@pytest.mark.parametrize("step", ["measure", "model"])
def test_repeats_the_size_and_the_model_when_they_fail_once(
    worker, medusa, studio, monkeypatch, step
):
    failures = [RenderFailed("Blender failed")]
    original = getattr(studio, step)

    def flaky(piece, stop):
        if failures:
            raise failures.pop()
        return original(piece, stop)

    monkeypatch.setattr(studio, step, flaky)
    medusa.jobs.append(make_job())

    worker.run_once()

    assert len(medusa.completed) == 1
    assert medusa.failed == []


def test_reports_a_photo_that_keeps_failing_and_keeps_the_others(worker, medusa, studio):
    medusa.jobs.append(make_job())
    studio.on_photo = lambda: (
        studio.failures.append(RenderFailed("Blender ran out of memory"))
        if len(studio.photos) == 1
        else None
    )

    worker.run_once()

    assert list(medusa.photos) == ["ivory/entera"]
    assert medusa.failed == [
        {"error": "ivory/frente: Blender ran out of memory", "permanent": False}
    ]
    assert medusa.completed == []


def test_reports_a_piece_that_can_never_be_rendered(worker, medusa, studio, monkeypatch):
    def reject(piece, stop):
        raise RejectedPiece("The model is empty")

    monkeypatch.setattr(studio, "measure", reject)
    medusa.jobs.append(make_job())

    worker.run_once()

    assert medusa.failed == [{"error": "The model is empty", "permanent": True}]
    assert medusa.photos == {}


def test_reports_an_unexpected_error_without_its_details(worker, medusa, studio, monkeypatch):
    def explode(piece, stop):
        raise ValueError("/secret/path")

    monkeypatch.setattr(studio, "measure", explode)
    medusa.jobs.append(make_job())

    worker.run_once()

    assert medusa.failed == [{"error": "Unexpected error: ValueError", "permanent": False}]


def test_stops_quietly_when_the_lease_is_lost(worker, medusa, studio):
    def lose():
        medusa.lease_lost = True
        time.sleep(0.2)

    studio.on_photo = lose
    medusa.jobs.append(make_job())

    assert worker.run_once() is True

    assert studio.photos == []
    assert medusa.completed == medusa.failed == []


def test_keeps_the_lease_alive_during_a_long_photo(worker, medusa, studio):
    studio.on_photo = lambda: time.sleep(0.1)
    medusa.jobs.append(make_job())

    worker.run_once()

    assert medusa.heartbeats >= 6


def test_retries_when_medusa_restarts(worker, medusa):
    medusa.jobs.append(make_job())
    medusa.break_next = 3

    assert worker.run_once() is True

    assert len(medusa.completed) == 1


def test_removes_the_original_files_after_each_job(worker, medusa, tmp_path):
    medusa.jobs.append(make_job())

    worker.run_once()

    assert list(tmp_path.iterdir()) == []


def test_never_uses_ids_from_the_job_as_file_names(worker, medusa, tmp_path):
    medusa.files["..%2Fevil"] = medusa.files["part-1"]
    medusa.jobs.append(make_job(parts=[{"id": "../evil", "material": "body"}]))

    worker.run_once()

    assert len(medusa.completed) == 1
    assert not (tmp_path.parent / "evil").exists()


def test_a_wrong_secret_is_an_error_and_not_an_empty_queue(medusa, studio, tmp_path):
    client = Client(medusa.url, "wrong", retry_wait=0)

    with pytest.raises(Unauthorized):
        Worker(client, studio, tmp_path).run_once()


def test_run_forever_stops_when_asked(worker, medusa):
    medusa.jobs.append(make_job())
    stop = threading.Event()
    thread = threading.Thread(target=worker.run_forever, args=(stop, 0.01))
    thread.start()
    deadline = time.monotonic() + 5
    while not medusa.completed and time.monotonic() < deadline:
        time.sleep(0.01)
    stop.set()
    thread.join(5)

    assert not thread.is_alive()
    assert len(medusa.completed) == 1


def test_a_stop_request_leaves_the_job_for_later(worker, medusa, studio):
    stop = threading.Event()
    studio.on_photo = lambda: stop.set() if studio.photos else None
    medusa.jobs.append(make_job())

    worker.run_once(stop)

    assert list(medusa.photos) == ["ivory/entera"]
    assert medusa.completed == medusa.failed == []


@pytest.mark.parametrize(("action", "status"), [("model", 413), ("parts", 404), ("photos", 422)])
def test_reports_what_medusa_refuses(worker, medusa, action, status):
    medusa.refuse[action] = status
    medusa.jobs.append(make_job())

    assert worker.run_once() is True

    assert medusa.failed == [{"error": f"Medusa answered {status} to {action}", "permanent": True}]
    assert medusa.completed == []


def test_a_stop_request_interrupts_the_wait_for_medusa(medusa, studio, tmp_path):
    worker = Worker(Client(medusa.url, SECRET, retry_wait=30), studio, tmp_path)
    stop = threading.Event()
    medusa.jobs.append(make_job())

    def go_down():
        medusa.break_next = 100
        threading.Timer(0.2, stop.set).start()

    studio.on_photo = go_down
    started = time.monotonic()

    worker.run_once(stop)

    assert time.monotonic() - started < 3
    assert medusa.completed == medusa.failed == []
    assert list(tmp_path.iterdir()) == []


def test_a_failing_heartbeat_does_not_hold_the_worker(medusa, studio, tmp_path):
    client = Client(medusa.url, SECRET, retry_wait=30)
    worker = Worker(client, studio, tmp_path, heartbeat_seconds=0.01)
    medusa.refuse["heartbeat"] = 503
    medusa.jobs.append(make_job())
    studio.on_photo = lambda: time.sleep(0.05)
    started = time.monotonic()

    worker.run_once()

    assert time.monotonic() - started < 3
    assert len(medusa.completed) == 1


def test_losing_the_lease_during_a_delivery_ends_the_job(worker, medusa):
    medusa.refuse["photos"] = 409
    medusa.jobs.append(make_job())

    assert worker.run_once() is True

    assert medusa.completed == medusa.failed == []


def test_run_forever_survives_an_answer_it_does_not_understand(worker, medusa):
    medusa.jobs += [{"nonsense": True}, make_job()]
    stop = threading.Event()
    thread = threading.Thread(target=worker.run_forever, args=(stop, 0.01), daemon=True)
    thread.start()
    deadline = time.monotonic() + 5
    while not medusa.completed and time.monotonic() < deadline:
        time.sleep(0.01)
    stop.set()
    thread.join(5)

    assert len(medusa.completed) == 1


@pytest.mark.parametrize("status", [302, 408, 425])
def test_a_passing_problem_does_not_condemn_the_piece(worker, medusa, status):
    medusa.refuse["photos"] = status
    medusa.jobs.append(make_job())

    with pytest.raises(Unreachable):
        worker.run_once()

    assert medusa.completed == medusa.failed == []


def test_run_forever_goes_on_after_a_conflict_in_the_claim(worker, medusa, monkeypatch):
    conflicts = [LeaseLost()]
    claim = worker.client.claim

    def conflicted(stop):
        if conflicts:
            raise conflicts.pop()
        return claim(stop)

    monkeypatch.setattr(worker.client, "claim", conflicted)
    medusa.jobs.append(make_job())
    stop = threading.Event()
    thread = threading.Thread(target=worker.run_forever, args=(stop, 0.01), daemon=True)
    thread.start()
    deadline = time.monotonic() + 5
    while not medusa.completed and time.monotonic() < deadline:
        time.sleep(0.01)
    stop.set()
    thread.join(5)

    assert len(medusa.completed) == 1
