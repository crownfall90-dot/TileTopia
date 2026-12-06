#!/usr/bin/env python3
"""Generates high-detail 3D terrain biome props (pine forest, taiga snow forest, multi-peak ore mountain, desert oasis)
using Forma (watertight .glb) + Blender 5.2 Cycles GPU -> crisp 320x320 isometric .webp sprites.
"""
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[2]
FORMA_CLI = pathlib.Path(r"C:\Users\crown\AppData\Local\Forma\upstream\bin\forma.mjs")
BLENDER_EXE = pathlib.Path(r"D:\Blender\blender.exe")
BUILD_DIR = ROOT / "build" / "rts-props"
SRC_DIR = BUILD_DIR / "sources"
GLB_DIR = BUILD_DIR / "glb"
PNG_DIR = BUILD_DIR / "png"
OUT_ASSETS = ROOT / "app" / "src" / "main" / "assets" / "rts"
WEB_ASSETS = ROOT / "web" / "rts"

PROPS = {
    "prop_forest": """
units("m")
t1 = cyl(0.045, 0.16, segs=10, z0=0) | mat("bark", color=(0.42,0.26,0.14), roughness=0.9)
f1a = cone(0.21, 0.04, 0.24, z0=0.12) | mat("pine_dark", color=(0.14,0.40,0.19), roughness=0.82)
f1b = cone(0.16, 0.02, 0.22, z0=0.26) | mat("pine_mid", color=(0.20,0.52,0.24), roughness=0.78)
f1c = cone(0.11, 0.005, 0.18, z0=0.39) | mat("pine_lit", color=(0.28,0.64,0.32), roughness=0.74)
t2 = cyl(0.038, 0.14, segs=10, at=(-0.19,-0.12,0.07)) | mat("bark", color=(0.42,0.26,0.14), roughness=0.9)
f2a = cone(0.17, 0.03, 0.20, at=(-0.19,-0.12,0.20)) | mat("pine_dark", color=(0.13,0.38,0.18), roughness=0.84)
f2b = cone(0.12, 0.01, 0.19, at=(-0.19,-0.12,0.32)) | mat("pine_lit", color=(0.26,0.62,0.30), roughness=0.76)
t3 = cyl(0.035, 0.12, segs=10, at=(0.19,0.10,0.06)) | mat("bark", color=(0.42,0.26,0.14), roughness=0.9)
f3a = cone(0.16, 0.02, 0.22, at=(0.19,0.10,0.19)) | mat("pine_mid", color=(0.19,0.48,0.23), roughness=0.8)
f3b = cone(0.11, 0.005, 0.16, at=(0.19,0.10,0.31)) | mat("pine_lit", color=(0.28,0.64,0.32), roughness=0.74)
t4 = cyl(0.032, 0.11, segs=8, at=(-0.14,0.18,0.055)) | mat("bark", color=(0.42,0.26,0.14), roughness=0.9)
f4a = cone(0.14, 0.01, 0.22, at=(-0.14,0.18,0.19)) | mat("pine_mid", color=(0.18,0.46,0.22), roughness=0.82)
rock = sphere(0.085, at=(0.08,-0.18,0.05)) | scale(1.25,0.92,0.72) | mat("moss_rock", color=(0.50,0.54,0.52), roughness=0.88)
bush = sphere(0.065, at=(-0.06,-0.22,0.045)) | mat("pine_lit", color=(0.28,0.62,0.30), roughness=0.78)
""",
    "prop_forest_snow": """
units("m")
t1 = cyl(0.045, 0.16, segs=10, z0=0) | mat("bark", color=(0.38,0.25,0.16), roughness=0.9)
f1a = cone(0.21, 0.04, 0.22, z0=0.12) | mat("taiga_dark", color=(0.14,0.34,0.28), roughness=0.82)
f1b = cone(0.16, 0.02, 0.20, z0=0.25) | mat("snow_cap", color=(0.90,0.95,1.0), roughness=0.62)
f1c = cone(0.10, 0.005, 0.16, z0=0.38) | mat("snow_cap", color=(0.95,0.98,1.0), roughness=0.58)
t2 = cyl(0.035, 0.14, segs=10, at=(-0.18,-0.11,0.07)) | mat("bark", color=(0.38,0.25,0.16), roughness=0.9)
f2a = cone(0.16, 0.02, 0.20, at=(-0.18,-0.11,0.20)) | mat("taiga_dark", color=(0.12,0.30,0.25), roughness=0.84)
f2b = cone(0.11, 0.01, 0.17, at=(-0.18,-0.11,0.32)) | mat("snow_cap", color=(0.92,0.96,1.0), roughness=0.6)
t3 = cyl(0.034, 0.12, segs=10, at=(0.18,0.10,0.06)) | mat("bark", color=(0.38,0.25,0.16), roughness=0.9)
f3a = cone(0.15, 0.01, 0.22, at=(0.18,0.10,0.20)) | mat("snow_cap", color=(0.92,0.96,1.0), roughness=0.62)
rock = sphere(0.09, at=(0.14,-0.15,0.05)) | scale(1.25,1.0,0.72) | mat("ice_rock", color=(0.66,0.76,0.88), roughness=0.7)
""",
    "prop_mountain": """
units("m")
peak_main = cone(0.38, 0.04, 0.58, z0=0) | scale(1.08, 0.94, 1.0) | mat("granite", color=(0.45,0.48,0.56), roughness=0.86)
peak_left = cone(0.25, 0.03, 0.40, at=(-0.21,-0.12,0.19)) | mat("granite_dark", color=(0.36,0.39,0.47), roughness=0.88)
peak_right = cone(0.22, 0.03, 0.34, at=(0.22,0.10,0.16)) | mat("granite_mid", color=(0.42,0.45,0.52), roughness=0.86)
cap_main = cone(0.155, 0.02, 0.20, z0=0.40) | mat("snow", color=(0.94,0.97,1.0), roughness=0.58)
cap_left = cone(0.09, 0.01, 0.12, at=(-0.21,-0.12,0.33)) | mat("snow", color=(0.94,0.97,1.0), roughness=0.58)
boulder1 = sphere(0.085, at=(-0.26,0.12,0.05)) | scale(1.2,0.95,0.75) | mat("granite_dark", color=(0.38,0.41,0.48), roughness=0.88)
boulder2 = sphere(0.075, at=(0.24,-0.16,0.045)) | scale(1.1,0.9,0.75) | mat("granite", color=(0.46,0.49,0.56), roughness=0.86)
vein1 = sphere(0.075, at=(0.18,-0.10,0.20)) | scale(1.2,0.9,0.8) | mat("gold_ore", color=(0.98,0.80,0.20), metallic=0.88, roughness=0.22, emissive=(0.2,0.12,0.01))
vein2 = sphere(0.058, at=(-0.10,-0.23,0.14)) | mat("crystal_ore", color=(0.42,0.82,1.0), metallic=0.75, roughness=0.2, emissive=(0.12,0.32,0.45))
vein3 = sphere(0.052, at=(0.10,0.16,0.25)) | mat("gold_ore", color=(0.98,0.80,0.20), metallic=0.88, roughness=0.22)
""",
    "prop_oasis": """
units("m")
dune = cone(0.40, 0.12, 0.14, z0=0) | scale(1.12, 0.96, 1.0) | mat("sand_dune", color=(0.88,0.74,0.44), roughness=0.84)
pool = cyl(0.21, 0.03, segs=20, z0=0.11) | mat("oasis_water", color=(0.18,0.76,0.88), roughness=0.16, emissive=(0.05,0.16,0.20))
rock = sphere(0.07, at=(-0.18,-0.10,0.12)) | scale(1.2,0.9,0.7) | mat("sandstone", color=(0.74,0.58,0.38), roughness=0.86)
trunk1 = cyl(0.036, 0.38, segs=10, at=(0.15,-0.08,0.27), rot=(14,-12,0)) | mat("palm_bark", color=(0.56,0.38,0.22), roughness=0.86)
trunk2 = cyl(0.028, 0.28, segs=10, at=(-0.12,0.14,0.22), rot=(-12,14,0)) | mat("palm_bark", color=(0.54,0.36,0.20), roughness=0.86)
frond1 = box(0.30, 0.085, 0.02, at=(0.24,-0.12,0.45), rot=(10,20,15)) | mat("palm_leaf", color=(0.26,0.70,0.30), roughness=0.7)
frond2 = box(0.30, 0.085, 0.02, at=(0.12,-0.18,0.45), rot=(-18,12,75)) | mat("palm_leaf", color=(0.22,0.64,0.26), roughness=0.7)
frond3 = box(0.28, 0.085, 0.02, at=(0.18,0.02,0.45), rot=(16,-15,135)) | mat("palm_leaf", color=(0.30,0.74,0.34), roughness=0.7)
frond4 = box(0.24, 0.075, 0.02, at=(-0.16,0.18,0.35), rot=(-12,-15,45)) | mat("palm_leaf", color=(0.28,0.70,0.32), roughness=0.7)
""",
}

BLENDER_SCRIPT = r'''
import bpy, math, os, sys

argv = sys.argv[sys.argv.index("--") + 1:]
glb_dir, png_dir = argv[0], argv[1]
os.makedirs(png_dir, exist_ok=True)

scene = bpy.context.scene
try:
    scene.render.engine = 'CYCLES'
    pref = bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type = 'CUDA'
    pref.get_devices()
    for d in pref.devices:
        d.use = True
    scene.cycles.device = 'GPU'
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
except Exception:
    scene.cycles.samples = 24

scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.resolution_x = 320
scene.render.resolution_y = 320

def reset_scene():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m, do_unlink=True)
    for mat in list(bpy.data.materials): bpy.data.materials.remove(mat, do_unlink=True)

    cam_data = bpy.data.cameras.new("IsoCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 1.12
    cam = bpy.data.objects.new("IsoCam", cam_data)
    cam.location = (2.4, -2.4, 2.25)
    cam.rotation_euler = (math.radians(56.0), 0.0, math.radians(45.0))
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    sun_d = bpy.data.lights.new("KeySun", type='SUN')
    sun_d.energy = 4.6
    sun_d.color = (1.0, 0.96, 0.88)
    sun_d.angle = math.radians(10.0)
    sun = bpy.data.objects.new("KeySun", sun_d)
    sun.rotation_euler = (math.radians(42), math.radians(15), math.radians(28))
    bpy.context.collection.objects.link(sun)

    fill_d = bpy.data.lights.new("SkyFill", type='SUN')
    fill_d.energy = 1.75
    fill_d.color = (0.72, 0.86, 1.0)
    fill = bpy.data.objects.new("SkyFill", fill_d)
    fill.rotation_euler = (math.radians(65), math.radians(-30), math.radians(-135))
    bpy.context.collection.objects.link(fill)

    rim_d = bpy.data.lights.new("RimSun", type='SUN')
    rim_d.energy = 1.45
    rim_d.color = (1.0, 0.88, 0.68)
    rim = bpy.data.objects.new("RimSun", rim_d)
    rim.rotation_euler = (math.radians(-38), math.radians(22), math.radians(-145))
    bpy.context.collection.objects.link(rim)

    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0, 0, 0))
    bpy.context.active_object.is_shadow_catcher = True

for fname in sorted(os.listdir(glb_dir)):
    if not fname.endswith(".glb"): continue
    name = fname[:-4]
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=os.path.join(glb_dir, fname))
    scene.render.filepath = os.path.join(png_dir, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("Rendered:", name)
'''


def main():
    for d in (SRC_DIR, GLB_DIR, PNG_DIR, OUT_ASSETS, WEB_ASSETS):
        d.mkdir(parents=True, exist_ok=True)
    print(f"[1/3] Evaluating {len(PROPS)} high-detail biome props via Forma...")
    for name, code in PROPS.items():
        src_path = SRC_DIR / f"{name}.forma"
        glb_path = GLB_DIR / f"{name}.glb"
        src_path.write_text(code.strip() + "\n", encoding="utf-8")
        subprocess.run(
            ["node", str(FORMA_CLI), "eval", "--strict", "--scene", "--out", str(glb_path), str(src_path)],
            check=True,
        )
    blender_py = BUILD_DIR / "_render_props_batch.py"
    blender_py.write_text(BLENDER_SCRIPT, encoding="utf-8")
    print("[2/3] Rendering 320x320 biome props in Blender 5.2 Cycles...")
    subprocess.run(
        [str(BLENDER_EXE), "--background", "--python", str(blender_py), "--", str(GLB_DIR), str(PNG_DIR)],
        check=True,
    )
    print("[3/3] Converting to WebP...")
    from PIL import Image
    total = 0
    for png_path in sorted(PNG_DIR.glob("*.png")):
        im = Image.open(png_path).convert("RGBA")
        for dest in (OUT_ASSETS, WEB_ASSETS):
            out_p = dest / f"{png_path.stem}.webp"
            im.save(out_p, "WEBP", quality=90, method=6)
        total += (OUT_ASSETS / f"{png_path.stem}.webp").stat().st_size
    print(f"Done! {len(PROPS)} high-detail props written ({total / 1024:.1f} KiB)")


if __name__ == "__main__":
    main()
