import io
import json
import math
import shutil
import struct
import threading
import time

import pytest
from conftest import box_stl, make_job
from PIL import Image, ImageChops

from render_worker.client import Halted
from render_worker.compose import compose
from render_worker.studio import RejectedPiece, RenderFailed, Studio

WALL = (200, 30, 30)


@pytest.fixture
def background(tmp_path):
    path = tmp_path / "background.png"
    Image.new("RGB", (1080, 1440), WALL).save(path)
    return path


@pytest.fixture
def make_piece(tmp_path):
    def make(*parts, views=None):
        folder = tmp_path / "piece"
        folder.mkdir()
        listed = []
        for index, (material, content) in enumerate(parts):
            file = folder / f"part-{index}.stl"
            file.write_bytes(content)
            listed.append({"file": file, "material": material})
        return {"folder": folder, "views": views or {}, "parts": listed}

    return make


@pytest.fixture
def fake_blender(tmp_path):
    def make(body):
        path = tmp_path / "blender"
        path.write_text(f"#!/bin/sh\n{body}\n")
        path.chmod(0o755)
        return str(path)

    return make


def near(pixel, color, margin=6):
    return all(abs(a - b) <= margin for a, b in zip(pixel, color, strict=True))


def test_places_the_piece_over_the_background(tmp_path):
    layer = Image.new("RGBA", (1080, 1440), (0, 0, 0, 0))
    layer.paste((0, 0, 255, 255), (500, 700, 600, 800))
    layer.save(tmp_path / "layer.png")

    photo = Image.open(
        io.BytesIO(compose(Image.new("RGBA", (1080, 1440), WALL), tmp_path / "layer.png"))
    )

    assert (photo.format, photo.size) == ("JPEG", (1080, 1440))
    assert near(photo.getpixel((10, 10)), WALL)
    assert near(photo.getpixel((550, 750)), (0, 0, 255))


def test_the_close_up_uses_its_piece_of_the_background(tmp_path):
    background = Image.new("RGBA", (1080, 1440), WALL)
    background.paste((30, 200, 30), (300, 400, 750, 1000))
    Image.new("RGBA", (900, 1200), (0, 0, 0, 0)).save(tmp_path / "layer.png")

    photo = Image.open(
        io.BytesIO(compose(background, tmp_path / "layer.png", (300, 400, 450, 600)))
    )

    assert photo.size == (900, 1200)
    assert near(photo.getpixel((450, 600)), (30, 200, 30))


def test_refuses_a_background_with_another_size(tmp_path):
    Image.new("RGB", (100, 100)).save(tmp_path / "small.png")

    with pytest.raises(ValueError, match="1080x1440"):
        Studio("blender", tmp_path / "small.png")


@pytest.mark.parametrize(
    ("body", "message"),
    [("exit 1", "Blender failed"), ("kill -9 $$", "Blender ran out of memory")],
)
def test_explains_why_blender_failed(background, make_piece, fake_blender, body, message):
    studio = Studio(fake_blender(body), background)

    with pytest.raises(RenderFailed, match=message):
        studio.measure(make_piece(("body", b"")), threading.Event())


def test_stops_blender_when_it_takes_too_long(background, make_piece, fake_blender):
    studio = Studio(fake_blender("sleep 30"), background, timeout=0.3)
    started = time.monotonic()

    with pytest.raises(RenderFailed, match="took more than"):
        studio.measure(make_piece(("body", b"")), threading.Event())

    assert time.monotonic() - started < 5


def test_stops_blender_when_asked_and_leaves_no_files(background, make_piece, fake_blender):
    piece = make_piece(("body", b""))
    stop = threading.Event()
    threading.Timer(0.3, stop.set).start()

    with pytest.raises(Halted):
        Studio(fake_blender("sleep 30"), background).measure(piece, stop)

    assert [file.name for file in piece["folder"].iterdir()] == ["part-0.stl"]


def test_blender_never_sees_the_secret(background, make_piece, fake_blender, monkeypatch):
    monkeypatch.setenv("RENDER_SECRET", "hidden")
    body = """printf '{"size": "[%s]"}' "$RENDER_SECRET" > result.json"""

    size = Studio(fake_blender(body), background).measure(
        make_piece(("body", b"")), threading.Event()
    )

    assert size == "[]"


@pytest.fixture
def studio(background):
    blender = shutil.which("blender")
    if not blender:
        pytest.skip("Blender is not installed")
    return Studio(blender, background, threads=4, samples=1)


def stl(triangles):
    body = b"".join(struct.pack("<12fH", 0, 0, 0, *sum(t, ()), 0) for t in triangles)
    return b"\0" * 80 + struct.pack("<I", len(triangles)) + body


def broken_box():
    content = bytearray(box_stl(40, 20, 30))
    struct.pack_into("<f", content, 84 + 50 * 5 + 12, math.nan)
    return bytes(content)


def ball_stl(radius, steps, centre):
    def point(row, column):
        tilt, turn = math.pi * row / steps, 2 * math.pi * (column % steps) / steps
        ring = math.sin(tilt) if row % steps else 0
        return (
            centre[0] + radius * ring * math.cos(turn),
            centre[1] + radius * ring * math.sin(turn),
            centre[2] + radius * math.cos(tilt),
        )

    triangles = []
    for row in range(steps):
        for column in range(steps):
            a, b = point(row, column), point(row, column + 1)
            c, d = point(row + 1, column), point(row + 1, column + 1)
            triangles += [(a, c, d)] * (row < steps - 1) + [(a, d, b)] * (row > 0)
    return stl(triangles)


def read_glb(content):
    magic, _, length = struct.unpack("<4sII", content[:12])
    size = struct.unpack("<I", content[12:16])[0]
    assert (magic, length) == (b"glTF", len(content))
    return json.loads(content[20 : 20 + size])


@pytest.mark.blender
def test_measures_the_whole_piece_in_millimetres(studio, make_piece):
    piece = make_piece(("body", box_stl(40, 20, 30)), ("top", box_stl(10, 10, 20, (15, 5, 30))))

    size = studio.measure(piece, threading.Event())

    assert size == pytest.approx({"width": 40, "depth": 20, "height": 50}, abs=0.01)


@pytest.mark.blender
@pytest.mark.parametrize(
    ("content", "reason"),
    [
        (b"not a model", "empty"),
        (b"\0" * 84, "empty"),
        (box_stl(0.04, 0.02, 0.05), "millimetres"),
        (box_stl(4000, 2000, 5000), "millimetres"),
        (stl([((0, 0, 0), (100, 0, 0), (0, 100, 0))]), "flat"),
        (stl([((0, 0, 0), (100, 0, 0), (0, 0, 100))]), "flat"),
        (stl([((0, 0, 0), (100, 0, 100), (0, 100, 100))]), "flat"),
        (box_stl(100, 0.001, 0.001), "flat"),
        (broken_box(), "damaged"),
    ],
    ids=[
        "garbage",
        "no triangles",
        "metres",
        "microns",
        "lying",
        "standing",
        "tilted",
        "needle",
        "nan",
    ],
)
def test_rejects_a_piece_that_cannot_be_right(studio, make_piece, content, reason):
    with pytest.raises(RejectedPiece, match=reason):
        studio.measure(make_piece(("body", content)), threading.Event())


@pytest.mark.blender
def test_the_model_is_centred_on_the_floor_in_metres_with_one_material_per_part(studio, make_piece):
    parts = (
        ("body", box_stl(40, 20, 30, (100, 100, 7))),
        ("top", box_stl(10, 10, 20, (115, 105, 37))),
    )

    document = read_glb(studio.model(make_piece(*parts), threading.Event()))

    positions = [
        document["accessors"][primitive["attributes"]["POSITION"]]
        for mesh in document["meshes"]
        for primitive in mesh["primitives"]
    ]
    low = [min(p["min"][axis] for p in positions) for axis in range(3)]
    high = [max(p["max"][axis] for p in positions) for axis in range(3)]
    assert sorted(material["name"] for material in document["materials"]) == ["body", "top"]
    assert low == pytest.approx([-0.02, 0, -0.01], abs=1e-5)
    assert high == pytest.approx([0.02, 0.05, 0.01], abs=1e-5)


@pytest.mark.blender
def test_a_detailed_piece_is_lightened_for_the_web_and_keeps_its_size(studio, make_piece):
    parts = (("body", ball_stl(30, 180, (0, 0, 30))), ("top", ball_stl(15, 120, (0, 0, 75))))

    document = read_glb(studio.model(make_piece(*parts), threading.Event()))

    primitives = [p for mesh in document["meshes"] for p in mesh["primitives"]]
    accessors = document["accessors"]
    triangles = sum(accessors[p["indices"]]["count"] // 3 for p in primitives)
    top = max(accessors[p["attributes"]["POSITION"]]["max"][1] for p in primitives)
    assert len(primitives) == 2
    assert 70_000 < triangles <= 75_000
    assert top == pytest.approx(0.09, abs=0.0005)


@pytest.mark.blender
@pytest.mark.parametrize(("view", "size"), [("entera", (1080, 1440)), ("detalle", (900, 1200))])
def test_photographs_the_piece_in_its_colour_over_the_background(studio, make_piece, view, size):
    materials = {"body": {"hex": "00FF00", "roughness": 0.6}}
    combination = make_job()["combinations"][0] | {"materials": materials}
    piece = make_piece(("body", box_stl(40, 30, 50)))

    photo = Image.open(io.BytesIO(studio.photo(piece, combination, view, threading.Event())))

    red, green, blue = photo.getpixel((size[0] // 2, size[1] // 2))
    assert photo.size == size
    assert green > 2 * max(red, blue)
    if view == "entera":
        assert near(photo.getpixel((10, 10)), WALL)


@pytest.mark.blender
@pytest.mark.parametrize("view", ["entera", "frente"])
@pytest.mark.parametrize("size", [(40, 40, 40), (200, 200, 20), (20, 200, 20)])
def test_the_whole_piece_fits_in_the_photo(studio, make_piece, view, size):
    materials = {"body": {"hex": "00FF00", "roughness": 0.6}}
    combination = make_job()["combinations"][0] | {"materials": materials}
    piece = make_piece(("body", box_stl(*size)))

    photo = Image.open(io.BytesIO(studio.photo(piece, combination, view, threading.Event())))

    red, green, blue = photo.split()
    others = ImageChops.lighter(red, blue).point(lambda value: min(2 * value, 255))
    painted = ImageChops.subtract(green, others).point(lambda value: 255 * (value > 10))
    left, _, right, _ = painted.getbbox()
    assert left >= 30
    assert right <= 1050
