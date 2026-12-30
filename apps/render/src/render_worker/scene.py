import json
import math
import struct
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

WIDTH, HEIGHT = 1080, 1440
FOCAL, HORIZON, GROUND = 3000, 340, 1090
CLOSE_UP = (450, 600)
PIECE_WIDTH, PIECE_HEIGHT = 740, 780
SIDE_MARGIN = 40
CAMERA_DRIFT = 0.01
SMALLEST_MM, BIGGEST_MM, THINNEST_MM = 5, 1000, 0.2
WEB_TRIANGLES = 75_000
ANGLES = {"entera": -25, "frente": -62, "detalle": -25}


class Rejected(Exception):
    pass


def linear(hex_color):
    values = [int(hex_color[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values], 1.0)


def part_file(index):
    return Path.cwd() / f"part-{index}.stl"


def load_parts(parts):
    objects = []
    for index, part in enumerate(parts):
        before = set(bpy.data.objects)
        try:
            bpy.ops.wm.stl_import(filepath=str(part_file(index)))
        except RuntimeError as error:
            raise Rejected("One of the STL files is empty or damaged") from error
        added = set(bpy.data.objects) - before
        if not added or not all(ob.data.polygons for ob in added):
            raise Rejected("One of the STL files is empty or damaged")
        for ob in added:
            name = part["material"]
            material = bpy.data.materials.get(name) or bpy.data.materials.new(name)
            ob.data.materials.clear()
            ob.data.materials.append(material)
            objects.append(ob)
    return objects


def check_files(count):
    for index in range(count):
        content = part_file(index).read_bytes()
        triangles = int.from_bytes(content[80:84], "little")
        if len(content) != 84 + 50 * triangles:
            continue
        for facet in struct.iter_unpack("<12x9f2x", content[84:]):
            if not math.isfinite(sum(facet)):
                raise Rejected("One of the STL files is empty or damaged")


def limits(objects):
    points = [vertex.co for ob in objects for vertex in ob.data.vertices]
    low = Vector([min(p[i] for p in points) for i in range(3)])
    high = Vector([max(p[i] for p in points) for i in range(3)])
    return low, high


def check_size(size):
    longest = max(size)
    if not SMALLEST_MM <= longest <= BIGGEST_MM:
        raise Rejected(f"The piece measures {longest:g} mm; export it in millimetres")


def check_volume(objects):
    points = np.array([vertex.co for ob in objects for vertex in ob.data.vertices])
    points -= points.mean(axis=0)
    thinnest = np.linalg.eigh(points.T @ points)[1][:, 0]
    if np.ptp(points @ thinnest) < THINNEST_MM:
        raise Rejected("The piece is flat; it has no volume to print")


def stand_on_floor(objects, low, high, scale):
    offset = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    for ob in objects:
        for vertex in ob.data.vertices:
            vertex.co = (vertex.co - offset) * scale


def smooth(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))


def export_model(objects, path):
    total = sum(len(ob.data.polygons) for ob in objects)
    if total > WEB_TRIANGLES:
        for ob in objects:
            bpy.context.view_layer.objects.active = ob
            modifier = ob.modifiers.new("web", "DECIMATE")
            modifier.ratio = WEB_TRIANGLES / total
            bpy.ops.object.modifier_apply(modifier=modifier.name)
    smooth(objects)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB")


def paint(materials, colors, scale):
    for material in materials:
        color = colors[material.name]
        material.use_nodes = True
        nodes, links = material.node_tree.nodes, material.node_tree.links
        surface = nodes["Principled BSDF"].inputs
        surface["Base Color"].default_value = linear(color["hex"])
        surface["Roughness"].default_value = color["roughness"]
        surface["Specular IOR Level"].default_value = 0.35
        coords = nodes.new("ShaderNodeTexCoord")
        grain = nodes.new("ShaderNodeTexNoise")
        grain.inputs["Scale"].default_value = 1 / (0.45 * scale)
        grain.inputs["Detail"].default_value = 4
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.6
        bump.inputs["Distance"].default_value = 0.10 * scale
        links.new(coords.outputs["Object"], grain.inputs["Vector"])
        links.new(grain.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], surface["Normal"])


def light(scene):
    bpy.ops.mesh.primitive_plane_add(size=40)
    floor = bpy.context.object
    floor.is_shadow_catcher = True
    stone = bpy.data.materials.new("floor")
    stone.use_nodes = True
    surface = stone.node_tree.nodes["Principled BSDF"].inputs
    surface["Base Color"].default_value = linear("EBCFB3")
    surface["Roughness"].default_value = 0.3
    floor.data.materials.append(stone)

    scene.world = bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes["Background"].inputs
    sky["Color"].default_value = linear("FAF3EC")
    sky["Strength"].default_value = 0.42

    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy, sun.angle, sun.color = 2.35, math.radians(11), (1.0, 0.97, 0.93)
    lamp = bpy.data.objects.new("Sun", sun)
    lamp.rotation_euler = Vector((0.74, 0.50, -0.66)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(lamp)


def distance_to_fit(objects):
    bpy.context.view_layer.update()
    points = np.array([ob.matrix_world @ v.co for ob in objects for v in ob.data.vertices])
    half, drift = WIDTH / 2 - SIDE_MARGIN, FOCAL * CAMERA_DRIFT
    across, away = FOCAL * points[:, 0], half * points[:, 1]
    left = (-across - away) / (half - drift)
    right = (across - away) / (half + drift)
    return max(left.max(), right.max())


def place_camera(scene, objects, width, height, wanted_width):
    data = bpy.data.cameras.new("Camera")
    camera = bpy.data.objects.new("Camera", data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    data.sensor_fit = "HORIZONTAL"
    data.lens = 36 * FOCAL / WIDTH
    data.shift_y = (HORIZON - HEIGHT / 2) / WIDTH
    wanted = FOCAL / min(PIECE_HEIGHT / height, wanted_width / width)
    distance = max(wanted, distance_to_fit(objects))
    camera.location = (CAMERA_DRIFT * distance, -distance, (GROUND - HORIZON) * distance / FOCAL)
    camera.rotation_euler = (math.radians(90), 0, 0)
    return camera


def frame_close_up(scene, camera, objects, focus):
    bpy.context.view_layer.update()
    spots = [
        world_to_camera_view(scene, camera, ob.matrix_world @ vertex.co)
        for ob in objects
        for vertex in ob.data.vertices
    ]
    xs, ys = [p.x * WIDTH for p in spots], [(1 - p.y) * HEIGHT for p in spots]
    x = min(xs) + (max(xs) - min(xs)) * focus[0]
    y = min(ys) + (max(ys) - min(ys)) * focus[1]
    left = round(min(max(x - CLOSE_UP[0] / 2, 0), WIDTH - CLOSE_UP[0]))
    top = round(min(max(y - CLOSE_UP[1] / 2, 0), HEIGHT - CLOSE_UP[1]))
    render = scene.render
    render.resolution_percentage = 200
    render.use_border = render.use_crop_to_border = True
    render.border_min_x, render.border_max_x = left / WIDTH, (left + CLOSE_UP[0]) / WIDTH
    render.border_min_y = 1 - (top + CLOSE_UP[1]) / HEIGHT
    render.border_max_y = 1 - top / HEIGHT
    return [left, top, *CLOSE_UP]


def take_photo(objects, size, scale, task, path):
    scene = bpy.context.scene
    smooth(objects)
    paint({ob.data.materials[0] for ob in objects}, task["materials"], scale)
    light(scene)
    views = task["views"]
    angle = math.radians(views.get(task["view"], ANGLES[task["view"]]))
    pivot = bpy.data.objects.new("Pivot", None)
    scene.collection.objects.link(pivot)
    for ob in objects:
        ob.parent = pivot
    pivot.rotation_euler.z = angle
    camera = place_camera(
        scene,
        objects,
        max(size.x, size.y) * scale,
        size.z * scale,
        views.get("width", PIECE_WIDTH),
    )

    render = scene.render
    render.engine = "CYCLES"
    scene.cycles.samples = task["samples"]
    scene.cycles.use_denoising = True
    render.film_transparent = True
    render.resolution_x, render.resolution_y = WIDTH, HEIGHT
    render.resolution_percentage = 100
    render.image_settings.file_format = "PNG"
    render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    crop = None
    if task["view"] == "detalle":
        crop = frame_close_up(scene, camera, objects, views.get("focus", [0.68, 0.32]))
    render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    return crop


def run(task, output):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if task["action"] == "measure":
        check_files(len(task["parts"]))
    objects = load_parts(task["parts"])
    low, high = limits(objects)
    size = high - low
    check_size(size)
    check_volume(objects)
    if task["action"] == "model":
        stand_on_floor(objects, low, high, 0.001)
        export_model(objects, output / "model.glb")
        return {}
    if task["action"] == "photo":
        scale = 2 / size.length
        stand_on_floor(objects, low, high, scale)
        return {"crop": take_photo(objects, size, scale, task, output / "layer.png")}
    return {"size": {"width": size.x, "depth": size.y, "height": size.z}}


def main():
    output = Path.cwd()
    task = json.loads((output / "task.json").read_text())
    try:
        result = run(task, output)
    except Rejected as reason:
        result = {"rejected": str(reason)}
    (output / "result.json").write_text(json.dumps(result))


main()
