#!/usr/bin/env python3
"""Generates high-detail 3D game buildings, units, and convoy carts for 'Living Arteries'
using Forma (Forma-Pipe -> watertight .glb) + Blender 5.2 Cycles GPU -> crisp 320x320 isometric .webp sprites.
"""
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[2]
FORMA_CLI = pathlib.Path(r"C:\Users\crown\AppData\Local\Forma\upstream\bin\forma.mjs")
BLENDER_EXE = pathlib.Path(r"D:\Blender\blender.exe")
BUILD_DIR = ROOT / "build" / "rts-forma"
SRC_DIR = BUILD_DIR / "sources"
GLB_DIR = BUILD_DIR / "glb"
PNG_DIR = BUILD_DIR / "png"
OUT_ASSETS = ROOT / "app" / "src" / "main" / "assets" / "rts"
WEB_ASSETS = ROOT / "web" / "rts"

MODELS = {
    "citadel_1": """
units("m")
plinth = cyl(0.48, 0.08, segs=8, z0=0) | bevel(top_rim, 0.015) | mat("earth_stone", color=(0.48,0.44,0.36), roughness=0.9)
step = box(0.24, 0.14, 0.04, at=(0,-0.34,0.04)) | mat("stone_step", color=(0.60,0.58,0.54), roughness=0.85)
keep = box(0.42, 0.36, 0.28, z0=0.08) | bevel(vertical, 0.015) | mat("timber", color=(0.58,0.38,0.21), roughness=0.82)
roof = cone(0.35, 0.02, 0.24, z0=0.36) | scale(1.06, 0.94, 1.0) | mat("roof_wood", color=(0.82,0.38,0.18), roughness=0.7)
ridge = box(0.32, 0.04, 0.04, at=(0,0,0.58)) | mat("gold_trim", color=(0.94,0.74,0.22), metallic=0.7, roughness=0.35)
chimney = box(0.07, 0.07, 0.16, at=(0.14,0.10,0.48)) | mat("brick", color=(0.56,0.34,0.28), roughness=0.86)
_post = cyl(0.055, 0.34, segs=12, z0=0.06) | mat("log", color=(0.44,0.28,0.16), roughness=0.86)
_cap = cone(0.075, 0.005, 0.10, z0=0.40) | mat("roof_gold", color=(0.90,0.56,0.20), roughness=0.62)
corners = [(-0.28,-0.24,0), (0.28,-0.24,0), (-0.28,0.24,0), (0.28,0.24,0)]
inst(_post, at=corners, name="posts")
inst(_cap, at=corners, name="caps")
_pal = cyl(0.024, 0.16, segs=8, z0=0.06) | mat("palisade", color=(0.52,0.35,0.19), roughness=0.88)
inst(_pal, at=[(-0.16,-0.32,0),(0.16,-0.32,0),(-0.34,0,0),(0.34,0,0)], name="palisades")
door = box(0.12, 0.05, 0.17, at=(0,-0.18,0.165)) | mat("door", color=(0.28,0.18,0.11), roughness=0.85)
win1 = box(0.07, 0.03, 0.08, at=(-0.13,-0.18,0.25)) | mat("warm_win", color=(1.0,0.82,0.38), emissive=(0.85,0.55,0.12))
win2 = box(0.07, 0.03, 0.08, at=(0.13,-0.18,0.25)) | mat("warm_win", color=(1.0,0.82,0.38), emissive=(0.85,0.55,0.12))
banner = box(0.02, 0.13, 0.16, at=(0, 0, 0.66)) | mat("banner", color=(0.95,0.74,0.22), emissive=(0.18,0.10,0.02))
""",
    "citadel_2": """
units("m")
base = box(0.78, 0.78, 0.09, z0=0) | bevel(top_rim, 0.02) | mat("stone_base", color=(0.50,0.52,0.58), roughness=0.85)
keep = box(0.48, 0.48, 0.42, z0=0.09) | bevel(vertical, 0.02) | mat("limestone", color=(0.80,0.78,0.74), roughness=0.74)
spire = cone(0.36, 0.02, 0.30, z0=0.51) | mat("royal_blue", color=(0.20,0.46,0.82), roughness=0.52)
_twr = cyl(0.12, 0.46, segs=16, z0=0.08) | mat("stone_twr", color=(0.72,0.70,0.67), roughness=0.76)
_troof = cone(0.155, 0.01, 0.19, z0=0.54) | mat("royal_blue", color=(0.22,0.50,0.86), roughness=0.5)
_finial = sphere(0.028, z0=0.74) | mat("gold", color=(0.98,0.78,0.24), metallic=0.88, roughness=0.22)
pts = [(-0.27,-0.27,0), (0.27,-0.27,0), (-0.27,0.27,0), (0.27,0.27,0)]
inst(_twr, at=pts, name="towers")
inst(_troof, at=pts, name="troofs")
inst(_finial, at=pts, name="finials")
_merlon = box(0.08, 0.05, 0.07, z0=0.51) | mat("limestone", color=(0.82,0.80,0.76), roughness=0.74)
inst(_merlon, at=[(-0.12,-0.24,0),(0.12,-0.24,0),(0,-0.24,0),(-0.24,-0.10,0),(-0.24,0.10,0)], name="merlons")
gate = box(0.16, 0.08, 0.22, at=(0,-0.24,0.20)) | mat("iron_gate", color=(0.24,0.23,0.22), metallic=0.65, roughness=0.48)
t1 = sphere(0.032, at=(-0.12,-0.28,0.26)) | mat("torch", color=(1.0,0.72,0.22), emissive=(0.95,0.48,0.06))
t2 = sphere(0.032, at=(0.12,-0.28,0.26)) | mat("torch", color=(1.0,0.72,0.22), emissive=(0.95,0.48,0.06))
win = box(0.09, 0.04, 0.11, at=(0,-0.24,0.39)) | mat("warm_win", color=(1.0,0.85,0.42), emissive=(0.85,0.55,0.12))
crest = sphere(0.06, at=(0,0,0.84)) | mat("gold", color=(0.98,0.78,0.24), metallic=0.88, roughness=0.22)
""",
    "citadel_3": """
units("m")
base = cyl(0.50, 0.12, segs=8, z0=0) | bevel(top_rim, 0.02) | mat("dark_iron", color=(0.26,0.29,0.34), metallic=0.72, roughness=0.42)
body = box(0.54, 0.54, 0.40, z0=0.12) | bevel(all, 0.02) | mat("brass_hull", color=(0.76,0.58,0.32), metallic=0.68, roughness=0.36)
rib = box(0.58, 0.58, 0.05, at=(0,0,0.32)) | mat("dark_iron", color=(0.30,0.33,0.38), metallic=0.76, roughness=0.38)
dome = sphere(0.25, at=(0,0,0.52)) | mat("copper", color=(0.86,0.46,0.24), metallic=0.8, roughness=0.28)
wheel = gear(14, m=0.028, h=0.05, bore=0.06) | rot(90,0,0) | move(0,-0.29,0.34) | mat("gold_gear", color=(0.96,0.76,0.26), metallic=0.88, roughness=0.24)
stack1 = pipe(0.065, 0.04, 0.44, at=(-0.22, 0.18, 0.57)) | mat("steel", color=(0.38,0.41,0.46), metallic=0.82, roughness=0.34)
stack2 = pipe(0.065, 0.04, 0.38, at=(0.22, 0.18, 0.54)) | mat("steel", color=(0.38,0.41,0.46), metallic=0.82, roughness=0.34)
collar1 = torus(0.072, 0.018, at=(-0.22, 0.18, 0.74)) | mat("brass_ring", color=(0.94,0.74,0.26), metallic=0.86)
collar2 = torus(0.072, 0.018, at=(0.22, 0.18, 0.68)) | mat("brass_ring", color=(0.94,0.74,0.26), metallic=0.86)
slit1 = box(0.08, 0.04, 0.10, at=(-0.17,-0.27,0.28)) | mat("steam_glow", color=(0.35,0.92,1.0), emissive=(0.45,0.88,1.0))
slit2 = box(0.08, 0.04, 0.10, at=(0.17,-0.27,0.28)) | mat("steam_glow", color=(0.35,0.92,1.0), emissive=(0.45,0.88,1.0))
core = cyl(0.095, 0.15, at=(0,0,0.77)) | mat("steam_glow", color=(0.35,0.92,1.0), emissive=(0.45,0.88,1.0))
""",
    "lumber": """
units("m")
deck = box(0.70, 0.60, 0.07, z0=0) | bevel(top_rim, 0.012) | mat("plank", color=(0.62,0.43,0.24), roughness=0.84)
cabin = box(0.34, 0.32, 0.24, at=(-0.12, 0.06, 0.19)) | bevel(vertical, 0.01) | mat("wood", color=(0.54,0.35,0.18), roughness=0.82)
roof = cone(0.28, 0.02, 0.16, at=(-0.12, 0.06, 0.39)) | mat("roof_green", color=(0.26,0.60,0.32), roughness=0.66)
chimney = box(0.055, 0.055, 0.12, at=(-0.20,0.12,0.45)) | mat("brick", color=(0.54,0.34,0.28), roughness=0.86)
win = box(0.07, 0.03, 0.07, at=(-0.12,-0.10,0.21)) | mat("warm_win", color=(1.0,0.82,0.38), emissive=(0.8,0.5,0.1))
saw_tbl = box(0.18, 0.14, 0.09, at=(0.16,-0.12,0.115)) | mat("timber", color=(0.48,0.30,0.16), roughness=0.85)
saw = gear(18, m=0.013, h=0.016, bore=0.02) | rot(90,0,0) | move(0.16, -0.10, 0.19) | mat("steel_saw", color=(0.86,0.90,0.94), metallic=0.92, roughness=0.2)
_log = cyl(0.045, 0.28, axis=x) | mat("pine_log", color=(0.70,0.49,0.26), roughness=0.78)
inst(_log, at=[(0.15, 0.14, 0.115), (0.15, 0.22, 0.115), (0.15, 0.18, 0.185)], name="logs")
stump = cyl(0.065, 0.09, at=(-0.24,-0.20,0.115)) | mat("pine_log", color=(0.68,0.48,0.26), roughness=0.82)
crate = box(0.11, 0.11, 0.10, at=(-0.05,-0.20,0.12)) | mat("crate", color=(0.72,0.52,0.28), roughness=0.78)
""",
    "mine": """
units("m")
rock = cone(0.45, 0.16, 0.48, z0=0) | scale(1.02, 0.92, 1.0) | mat("granite", color=(0.46,0.50,0.56), roughness=0.86)
rock2 = cone(0.24, 0.04, 0.34, at=(-0.20,0.10,0.17)) | mat("granite_dark", color=(0.38,0.41,0.48), roughness=0.88)
portal = box(0.30, 0.16, 0.28, at=(0, -0.22, 0.14)) | mat("beam", color=(0.52,0.33,0.17), roughness=0.84)
shaft = box(0.20, 0.12, 0.21, at=(0, -0.26, 0.11)) | mat("dark", color=(0.07,0.08,0.11), roughness=0.95)
lantern = sphere(0.032, at=(0.12,-0.28,0.24)) | mat("torch", color=(1.0,0.82,0.34), emissive=(0.95,0.6,0.1))
rail1 = box(0.025, 0.36, 0.02, at=(-0.06, -0.35, 0.015)) | mat("iron", color=(0.36,0.38,0.42), metallic=0.78)
rail2 = box(0.025, 0.36, 0.02, at=(0.06, -0.35, 0.015)) | mat("iron", color=(0.36,0.38,0.42), metallic=0.78)
ore_cart = box(0.15, 0.16, 0.09, at=(0,-0.40,0.065)) | bevel(all, 0.01) | mat("iron", color=(0.34,0.36,0.42), metallic=0.75)
cart_gold = sphere(0.055, at=(0,-0.40,0.12)) | mat("gold_vein", color=(0.98,0.80,0.22), metallic=0.88, roughness=0.22, emissive=(0.18,0.12,0.01))
ore1 = sphere(0.078, at=(0.20, 0.06, 0.35)) | mat("gold_vein", color=(0.98,0.80,0.22), metallic=0.88, roughness=0.22, emissive=(0.2,0.13,0.01))
ore2 = sphere(0.058, at=(-0.18, -0.05, 0.28)) | mat("gold_vein", color=(0.98,0.80,0.22), metallic=0.88, roughness=0.22)
""",
    "farm": """
units("m")
pad = cyl(0.45, 0.06, segs=16, z0=0) | mat("meadow", color=(0.54,0.74,0.30), roughness=0.88)
tower = cone(0.20, 0.15, 0.42, z0=0.06) | mat("plaster", color=(0.92,0.87,0.76), roughness=0.76)
band = torus(0.18, 0.02, at=(0,0,0.26)) | mat("oak", color=(0.48,0.30,0.16), roughness=0.84)
cap = cone(0.20, 0.01, 0.17, z0=0.48) | mat("thatch", color=(0.88,0.66,0.26), roughness=0.74)
door = box(0.08, 0.04, 0.13, at=(0,-0.17,0.125)) | mat("oak", color=(0.42,0.26,0.14), roughness=0.84)
win = box(0.06, 0.03, 0.06, at=(0.10,-0.14,0.32)) | mat("warm_win", color=(1.0,0.84,0.40), emissive=(0.85,0.55,0.12))
hub = cyl(0.04, 0.09, axis=y, at=(0, -0.18, 0.38)) | mat("oak", color=(0.48,0.30,0.16))
blade1 = box(0.48, 0.018, 0.065, at=(0, -0.22, 0.38), rot=(0,35,0)) | mat("sail", color=(0.98,0.94,0.84), roughness=0.68)
blade2 = box(0.065, 0.018, 0.48, at=(0, -0.22, 0.38), rot=(0,35,0)) | mat("sail", color=(0.98,0.94,0.84), roughness=0.68)
hay1 = sphere(0.095, at=(0.24, -0.14, 0.10)) | scale(1.1,1.1,0.8) | mat("gold_hay", color=(0.94,0.78,0.28), roughness=0.84)
hay2 = sphere(0.075, at=(0.28, 0.02, 0.09)) | scale(1.1,1.1,0.8) | mat("gold_hay", color=(0.92,0.74,0.26), roughness=0.84)
barrel = cyl(0.055, 0.11, at=(-0.24,-0.14,0.115)) | mat("oak", color=(0.56,0.36,0.18), roughness=0.82)
""",
    "barracks": """
units("m")
yard = box(0.72, 0.64, 0.07, z0=0) | bevel(top_rim, 0.015) | mat("cobble", color=(0.62,0.60,0.56), roughness=0.86)
hall = box(0.46, 0.36, 0.26, at=(-0.06, 0.08, 0.20)) | bevel(vertical, 0.015) | mat("stone_wall", color=(0.78,0.74,0.68), roughness=0.76)
roof = cone(0.36, 0.04, 0.21, at=(-0.06, 0.08, 0.43)) | scale(1.15, 0.9, 1.0) | mat("crimson", color=(0.84,0.22,0.18), roughness=0.6)
ridge = box(0.28, 0.035, 0.035, at=(-0.06,0.08,0.55)) | mat("gold_trim", color=(0.94,0.74,0.22), metallic=0.75)
door = box(0.12, 0.05, 0.16, at=(-0.06,-0.10,0.15)) | mat("iron_door", color=(0.28,0.22,0.18), roughness=0.8)
win = box(0.07, 0.03, 0.07, at=(-0.20,-0.10,0.24)) | mat("warm_win", color=(1.0,0.82,0.38), emissive=(0.85,0.55,0.12))
dummy = cyl(0.045, 0.18, at=(0.22, -0.14, 0.16)) | mat("straw", color=(0.86,0.70,0.34), roughness=0.85)
shield = cyl(0.068, 0.02, axis=y, at=(0.22, -0.19, 0.18)) | mat("red_shield", color=(0.88,0.24,0.18), metallic=0.35, roughness=0.48)
pole = cyl(0.018, 0.36, at=(-0.26,-0.22,0.25)) | mat("oak", color=(0.48,0.30,0.16))
flag = box(0.12, 0.02, 0.10, at=(-0.20,-0.22,0.38)) | mat("crimson", color=(0.86,0.22,0.18), roughness=0.6)
""",
    "tower_1": """
units("m")
pad = box(0.48, 0.48, 0.06, z0=0) | bevel(top_rim, 0.01) | mat("turf", color=(0.46,0.68,0.28), roughness=0.88)
_leg = cyl(0.04, 0.38, z0=0.06) | mat("timber", color=(0.50,0.32,0.17), roughness=0.85)
inst(_leg, at=[(-0.14,-0.14,0),(0.14,-0.14,0),(-0.14,0.14,0),(0.14,0.14,0)], name="legs")
brace = box(0.30, 0.03, 0.03, at=(0,-0.14,0.22)) | mat("timber", color=(0.48,0.30,0.16), roughness=0.85)
deck = box(0.40, 0.40, 0.12, z0=0.40) | bevel(vertical, 0.01) | mat("wood_light", color=(0.68,0.46,0.24), roughness=0.8)
shield = cyl(0.075, 0.022, axis=y, at=(0,-0.21,0.46)) | mat("gold_shield", color=(0.90,0.66,0.22), metallic=0.45)
roof = cone(0.30, 0.01, 0.19, z0=0.52) | mat("roof_orange", color=(0.88,0.44,0.18), roughness=0.66)
torch = sphere(0.036, at=(0.18,-0.18,0.52)) | mat("torch", color=(1.0,0.74,0.24), emissive=(0.95,0.52,0.08))
""",
    "tower_2": """
units("m")
base = cyl(0.29, 0.10, segs=8, z0=0) | bevel(top_rim, 0.012) | mat("dark_stone", color=(0.46,0.49,0.55), roughness=0.85)
shaft = cyl(0.22, 0.42, segs=8, z0=0.10) | mat("ashlar", color=(0.78,0.76,0.72), roughness=0.75)
slit = box(0.04, 0.04, 0.14, at=(0,-0.21,0.32)) | mat("dark", color=(0.12,0.13,0.16))
crown = cyl(0.27, 0.10, segs=8, z0=0.50) | bevel(top_rim, 0.012) | mat("ashlar", color=(0.74,0.72,0.69), roughness=0.76)
_merlon = box(0.07, 0.05, 0.06, z0=0.60) | mat("ashlar", color=(0.80,0.78,0.74))
inst(_merlon, at=[(-0.14,-0.18,0),(0.14,-0.18,0),(-0.18,0.10,0),(0.18,0.10,0)], name="merlons")
bow = box(0.30, 0.045, 0.04, at=(0, -0.08, 0.65)) | mat("brass", color=(0.90,0.70,0.24), metallic=0.78, roughness=0.32)
bolt = cyl(0.025, 0.30, axis=y, at=(0, -0.04, 0.65)) | mat("steel", color=(0.56,0.60,0.66), metallic=0.84, roughness=0.28)
pennant = box(0.02, 0.10, 0.08, at=(0.18,0.12,0.68)) | mat("royal_blue", color=(0.22,0.50,0.88), roughness=0.55)
""",
    "mortar_3": """
units("m")
plinth = cyl(0.35, 0.10, segs=12, z0=0) | bevel(top_rim, 0.018) | mat("iron_base", color=(0.26,0.29,0.34), metallic=0.76, roughness=0.4)
ring = gear(16, m=0.018, h=0.05, bore=0.08, z0=0.10) | mat("brass_ring", color=(0.88,0.68,0.26), metallic=0.84, roughness=0.28)
cheek = box(0.26, 0.28, 0.16, z0=0.15) | bevel(all, 0.015) | mat("gunmetal", color=(0.36,0.39,0.44), metallic=0.8, roughness=0.36)
barrel = pipe(0.125, 0.072, 0.38) | rot(38, 0, 0) | move(0, -0.04, 0.35) | mat("bronze_cannon", color=(0.84,0.52,0.24), metallic=0.85, roughness=0.26)
tank = cyl(0.075, 0.22, at=(0.18, 0.10, 0.24)) | mat("copper_tank", color=(0.88,0.46,0.24), metallic=0.82, roughness=0.28)
_ball = sphere(0.042) | mat("iron_ball", color=(0.20,0.22,0.26), metallic=0.85, roughness=0.3)
inst(_ball, at=[(-0.20,-0.16,0.13),(-0.13,-0.21,0.13),(-0.17,-0.18,0.19)], name="balls")
""",
    "bridge": """
units("m")
deck = box(0.78, 0.48, 0.06, z0=0.06) | bevel(top_rim, 0.01) | mat("oak_deck", color=(0.62,0.42,0.22), roughness=0.82)
rail1 = box(0.78, 0.048, 0.095, at=(0, -0.22, 0.13)) | mat("stone_rail", color=(0.78,0.74,0.66), roughness=0.76)
rail2 = box(0.78, 0.048, 0.095, at=(0, 0.22, 0.13)) | mat("stone_rail", color=(0.78,0.74,0.66), roughness=0.76)
pier1 = box(0.11, 0.52, 0.16, at=(-0.33, 0, 0.08)) | mat("pier", color=(0.56,0.54,0.50), roughness=0.85)
pier2 = box(0.11, 0.52, 0.16, at=(0.33, 0, 0.08)) | mat("pier", color=(0.56,0.54,0.50), roughness=0.85)
_lamp = sphere(0.032, z0=0.21) | mat("torch", color=(1.0,0.82,0.34), emissive=(0.95,0.6,0.1))
inst(_lamp, at=[(-0.33,-0.22,0),(0.33,-0.22,0),(-0.33,0.22,0),(0.33,0.22,0)], name="lamps")
""",
    "cart": """
units("m")
bed = box(0.40, 0.25, 0.10, z0=0.09) | bevel(top_rim, 0.01) | mat("wagon_oak", color=(0.62,0.40,0.20), roughness=0.8)
_wheel = cyl(0.072, 0.032, axis=y) | mat("wheel", color=(0.40,0.26,0.14), roughness=0.85)
inst(_wheel, at=[(-0.13,-0.14,0.072),(0.13,-0.14,0.072),(-0.13,0.14,0.072),(0.13,0.14,0.072)], name="wheels")
gold1 = box(0.12, 0.14, 0.08, at=(-0.08, 0, 0.21)) | bevel(all, 0.01) | mat("cargo_gold", color=(0.98,0.80,0.22), metallic=0.88, roughness=0.22, emissive=(0.16,0.10,0.01))
barrel = cyl(0.068, 0.14, at=(0.09, 0, 0.22)) | mat("cargo_barrel", color=(0.74,0.48,0.24), roughness=0.74)
lamp = sphere(0.028, at=(0.20,-0.10,0.16)) | mat("torch", color=(1.0,0.82,0.34), emissive=(0.95,0.6,0.1))
""",
    "unit_militia": """
units("m")
boots = box(0.14, 0.09, 0.08, z0=0) | mat("leather", color=(0.38,0.24,0.14), roughness=0.85)
torso = cyl(0.092, 0.21, z0=0.08) | mat("tunic_blue", color=(0.24,0.52,0.86), roughness=0.66)
belt = cyl(0.096, 0.035, z0=0.14) | mat("leather", color=(0.42,0.26,0.14), roughness=0.8)
head = sphere(0.075, at=(0,0,0.34)) | mat("skin", color=(0.94,0.78,0.64), roughness=0.68)
helm = cone(0.092, 0.02, 0.085, z0=0.36) | mat("iron_helm", color=(0.66,0.70,0.76), metallic=0.8, roughness=0.32)
shield = cyl(0.105, 0.026, axis=y, at=(-0.09,-0.08,0.20)) | mat("wood_shield", color=(0.88,0.66,0.24), metallic=0.45, roughness=0.45)
sword = box(0.025, 0.03, 0.25, at=(0.11,-0.05,0.26), rot=(20,0,0)) | mat("blade", color=(0.88,0.92,0.96), metallic=0.92, roughness=0.18)
""",
    "unit_saboteur": """
units("m")
boots = box(0.13, 0.08, 0.06, z0=0) | mat("leather", color=(0.24,0.18,0.14), roughness=0.86)
cloak = cone(0.125, 0.06, 0.26, z0=0.05) | mat("hood_dark", color=(0.24,0.22,0.30), roughness=0.8)
hood = cone(0.09, 0.01, 0.12, z0=0.30) | mat("crimson_hood", color=(0.86,0.22,0.22), roughness=0.62)
keg = cyl(0.085, 0.15, axis=x, at=(0, 0.09, 0.23)) | mat("powder_keg", color=(0.90,0.36,0.14), roughness=0.58, emissive=(0.18,0.05,0.01))
fuse = sphere(0.034, at=(0.085, 0.09, 0.29)) | mat("spark", color=(1.0,0.88,0.24), emissive=(0.9,0.62,0.08))
""",
    "unit_knight": """
units("m")
greaves = box(0.17, 0.11, 0.09, z0=0) | mat("plate", color=(0.72,0.76,0.82), metallic=0.86, roughness=0.28)
armor = box(0.20, 0.16, 0.23, z0=0.09) | bevel(all, 0.025) | mat("plate", color=(0.78,0.82,0.88), metallic=0.88, roughness=0.24)
helm = cyl(0.082, 0.13, z0=0.32) | bevel(top_rim, 0.015) | mat("plate", color=(0.82,0.86,0.92), metallic=0.9, roughness=0.22)
plume = box(0.032, 0.11, 0.095, at=(0,0.02,0.48)) | mat("gold_plume", color=(0.98,0.74,0.20), roughness=0.5)
shield = box(0.14, 0.032, 0.22, at=(-0.11,-0.09,0.20)) | bevel(all, 0.01) | mat("royal_shield", color=(0.20,0.48,0.88), metallic=0.48, roughness=0.38)
blade = box(0.03, 0.035, 0.31, at=(0.13,-0.06,0.28), rot=(15,0,0)) | mat("steel_blade", color=(0.92,0.95,0.99), metallic=0.94, roughness=0.16)
""",
    "unit_golem": """
units("m")
legs = box(0.26, 0.18, 0.14, z0=0.02) | bevel(all, 0.02) | mat("iron_cast", color=(0.34,0.36,0.40), metallic=0.78, roughness=0.4)
hull = cyl(0.185, 0.26, segs=12, z0=0.16) | bevel(top_rim, 0.025) | mat("bronze_hull", color=(0.80,0.52,0.24), metallic=0.84, roughness=0.3)
visor = box(0.16, 0.06, 0.05, at=(0,-0.16,0.33)) | mat("furnace", color=(1.0,0.62,0.16), emissive=(0.9,0.42,0.05))
core = sphere(0.055, at=(0,-0.17,0.23)) | mat("furnace", color=(1.0,0.68,0.18), emissive=(0.9,0.48,0.06))
cog = gear(12, m=0.016, h=0.04, bore=0.03) | rot(0,90,0) | move(-0.20, 0, 0.32) | mat("brass_cog", color=(0.96,0.76,0.26), metallic=0.88, roughness=0.24)
hammer = cyl(0.085, 0.19, axis=x, at=(0.22,-0.08,0.26)) | mat("heavy_steel", color=(0.50,0.54,0.60), metallic=0.86, roughness=0.28)
stack = pipe(0.045, 0.025, 0.19, at=(0, 0.08, 0.48)) | mat("iron_pipe", color=(0.30,0.32,0.36), metallic=0.82)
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
except Exception as e:
    print("Cycles GPU fallback:", e)
    scene.cycles.samples = 24

scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.resolution_x = 320
scene.render.resolution_y = 320

def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m, do_unlink=True)
    for mat in list(bpy.data.materials):
        bpy.data.materials.remove(mat, do_unlink=True)

    cam_data = bpy.data.cameras.new("IsoCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 1.18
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
    catcher = bpy.context.active_object
    catcher.is_shadow_catcher = True

    return cam_data

for fname in sorted(os.listdir(glb_dir)):
    if not fname.endswith(".glb"):
        continue
    name = fname[:-4]
    cam_data = reset_scene()
    if name.startswith("unit_") or name == "cart":
        cam_data.ortho_scale = 0.78
    elif name.startswith("citadel_"):
        cam_data.ortho_scale = 1.30
    else:
        cam_data.ortho_scale = 1.12

    bpy.ops.import_scene.gltf(filepath=os.path.join(glb_dir, fname))
    scene.render.filepath = os.path.join(png_dir, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("Rendered:", name)
'''


def main():
    for d in (SRC_DIR, GLB_DIR, PNG_DIR, OUT_ASSETS, WEB_ASSETS):
        d.mkdir(parents=True, exist_ok=True)

    print(f"[1/3] Evaluating {len(MODELS)} high-detail watertight 3D models via Forma...")
    for name, code in MODELS.items():
        src_path = SRC_DIR / f"{name}.forma"
        glb_path = GLB_DIR / f"{name}.glb"
        src_path.write_text(code.strip() + "\n", encoding="utf-8")
        subprocess.run(
            ["node", str(FORMA_CLI), "eval", "--strict", "--scene", "--out", str(glb_path), str(src_path)],
            check=True,
        )

    blender_py = BUILD_DIR / "_render_rts_batch.py"
    blender_py.write_text(BLENDER_SCRIPT, encoding="utf-8")
    print("[2/3] Rendering 320x320 isometric sprites in Blender 5.2 Cycles...")
    subprocess.run(
        [str(BLENDER_EXE), "--background", "--python", str(blender_py), "--", str(GLB_DIR), str(PNG_DIR)],
        check=True,
    )

    print("[3/3] Converting RGBA PNGs to optimized WebP assets...")
    from PIL import Image
    total_bytes = 0
    for png_path in sorted(PNG_DIR.glob("*.png")):
        im = Image.open(png_path).convert("RGBA")
        for dest in (OUT_ASSETS, WEB_ASSETS):
            webp_path = dest / f"{png_path.stem}.webp"
            im.save(webp_path, "WEBP", quality=90, method=6)
        total_bytes += (OUT_ASSETS / f"{png_path.stem}.webp").stat().st_size
    print(f"Done! {len(MODELS)} high-detail WebP sprites written ({total_bytes / 1024:.1f} KiB total)")


if __name__ == "__main__":
    main()
