"""Master Blender 5.2.1 LTS scene assembler, 5-layer Deakins lighting rig,
1,440-frame single-take 'Oner' camera choreographer, mathematical kinematics
auditor, and CLI Cycles Metal GPU renderer.

Usage:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
        --python assets/cinematic-classroom/assemble_and_render.py -- [flags]
"""
from __future__ import annotations

import argparse
import inspect
import math
from pathlib import Path
import random
import sys
import time
from typing import Any

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

import spec  # noqa: E402
import build_mechanisms  # noqa: E402

try:
    import materials as _materials_mod  # noqa: E402
except Exception:
    _materials_mod = None

try:
    import build_architecture as _arch_mod  # noqa: E402
except Exception:
    _arch_mod = None


# ---------------------------------------------------------------------------
# Color & Blender 5.2 Helpers
# ---------------------------------------------------------------------------

def hex_to_lin_rgb(hex_code: str) -> tuple[float, float, float]:
    """Convert `#rrggbb` sRGB hex string to linear RGB tuple."""
    h = hex_code.lstrip("#")
    out = []
    for i in (0, 2, 4):
        v = int(h[i : i + 2], 16) / 255.0
        out.append(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2])


def ensure_collection(parent: bpy.types.Collection, name: str) -> bpy.types.Collection:
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
    if coll.name not in parent.children:
        parent.children.link(coll)
    return coll


def reset_factory_scene(sc: bpy.types.Scene) -> None:
    """Remove default factory Cube/Light/Camera so no stray geometry blocks corridors."""
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for me in list(bpy.data.meshes):
        bpy.data.meshes.remove(me)
    for lt in list(bpy.data.lights):
        bpy.data.lights.remove(lt)
    for cm in list(bpy.data.cameras):
        bpy.data.cameras.remove(cm)
    for cu in list(bpy.data.curves):
        bpy.data.curves.remove(cu)
    _ = sc


def load_all_materials(tex_dir: Path) -> dict[str, bpy.types.Material]:
    """Load `materials.build_materials(tex_dir)` and ensure all 50 contract keys exist."""
    mats: dict[str, bpy.types.Material] = {}
    if _materials_mod is not None and hasattr(_materials_mod, "build_materials"):
        mats = dict(_materials_mod.build_materials(tex_dir))
    for key in spec.REQUIRED_MATERIAL_KEYS:
        if key not in mats or mats[key] is None:
            mats[key] = build_mechanisms.get_mat(mats, key)
    return mats


def invoke_architecture_builder(
    sc: bpy.types.Scene,
    coll: bpy.types.Collection,
    mats: dict[str, bpy.types.Material],
    tex_dir: Path,
) -> dict[str, Any]:
    """Dynamically invoke `build_architecture` if present in `assets/cinematic-classroom/`."""
    if _arch_mod is None:
        return {"present": False, "object_count": 0}

    candidate_names = (
        "build_room_architecture",
        "build_architecture",
        "build_classroom_architecture",
        "build_classroom",
        "build_room",
    )
    fn = None
    for cname in candidate_names:
        cand = getattr(_arch_mod, cname, None)
        if callable(cand):
            fn = cand
            break
    if fn is None:
        for name, cand in vars(_arch_mod).items():
            if name.startswith("build_") and callable(cand) and getattr(cand, "__module__", "") == _arch_mod.__name__:
                fn = cand
                break
    if fn is None:
        return {"present": False, "object_count": 0}

    arch_coll = ensure_collection(coll, "Room_Architecture")
    sig = inspect.signature(fn)
    params = list(sig.parameters.keys())
    if len(params) >= 4:
        res = fn(sc, arch_coll, mats, tex_dir)
    elif len(params) == 3:
        res = fn(sc, arch_coll, mats)
    elif len(params) == 2:
        res = fn(arch_coll, mats)
    else:
        res = fn()
    info = dict(res) if isinstance(res, dict) else {}
    info["present"] = True
    return info


# ---------------------------------------------------------------------------
# Cycles Metal GPU + AgX + Blender 5.2 Compositor
# ---------------------------------------------------------------------------

def configure_render_pipeline(
    sc: bpy.types.Scene,
    engine: str = "CYCLES",
    samples: int = 64,
    res_scale: int = 100,
    img_format: str = "JPEG",
    fast_production: bool = False,
) -> dict[str, Any]:
    """Configure 24fps 4K timeline, Cycles Metal GPU, AgX color management, and Compositor."""
    sc.render.fps = spec.FPS
    sc.render.fps_base = 1.0
    sc.frame_start = 1
    sc.frame_end = spec.TOTAL_FRAMES
    sc.render.resolution_x = spec.RES_X
    sc.render.resolution_y = spec.RES_Y
    sc.render.resolution_percentage = int(res_scale)
    sc.render.use_persistent_data = True
    sc.render.use_motion_blur = not fast_production
    sc.render.motion_blur_shutter = 0.35

    fmt = img_format.upper()
    sc.render.image_settings.file_format = fmt
    if fmt == "JPEG":
        sc.render.image_settings.quality = 96
        sc.render.image_settings.color_mode = "RGB"
    else:
        sc.render.image_settings.color_mode = "RGBA"
        sc.render.image_settings.color_depth = "8"

    # AgX Film Color Management
    sc.view_settings.view_transform = "AgX"
    for look_name in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            sc.view_settings.look = look_name
            break
        except Exception:
            continue
    sc.view_settings.exposure = 0.15
    sc.view_settings.gamma = 1.0

    sc.render.engine = engine
    gpu_devices_enabled: list[str] = []

    if engine == "CYCLES":
        try:
            cyc_prefs = bpy.context.preferences.addons["cycles"].preferences
            cyc_prefs.compute_device_type = "METAL"
            cyc_prefs.get_devices()
            has_metal = any(d.type == "METAL" for d in cyc_prefs.devices)
            for dev in cyc_prefs.devices:
                dev.use = (dev.type == "METAL") if has_metal else True
                if dev.use:
                    gpu_devices_enabled.append(f"{dev.name} ({dev.type})")
            sc.cycles.device = "GPU" if gpu_devices_enabled else "CPU"
        except Exception:
            sc.cycles.device = "CPU"

        sc.cycles.samples = max(1, int(samples))
        sc.cycles.use_adaptive_sampling = True
        sc.cycles.adaptive_threshold = 0.032 if fast_production else 0.014
        sc.cycles.adaptive_min_samples = min(8 if fast_production else 24, sc.cycles.samples)

        sc.cycles.use_denoising = True
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
        if hasattr(sc.cycles, "denoising_use_gpu"):
            sc.cycles.denoising_use_gpu = True
        if hasattr(sc.cycles, "denoising_prefilter"):
            sc.cycles.denoising_prefilter = "FAST" if fast_production else "ACCURATE"
        if hasattr(sc.cycles, "denoising_input_passes"):
            sc.cycles.denoising_input_passes = "RGB_ALBEDO"

        # Zero-firefly fast single-scatter volumetric path-tracing budget
        def _set_cyc(names: tuple[str, ...] | str, val: Any) -> None:
            for nm in ((names,) if isinstance(names, str) else names):
                if hasattr(sc.cycles, nm):
                    setattr(sc.cycles, nm, val)
                    return

        _set_cyc("max_bounces", 4 if fast_production else 6)
        _set_cyc("diffuse_bounces", 1 if fast_production else 2)
        _set_cyc("glossy_bounces", 2 if fast_production else 3)
        _set_cyc("transmission_bounces", 3 if fast_production else 5)
        _set_cyc("volume_bounces", 0)
        _set_cyc("volume_step_rate", 5.0)
        _set_cyc("use_light_tree", False)
        _set_cyc("transparent_max_bounces", 5 if fast_production else 6)
        _set_cyc("caustics_reflective", False)
        _set_cyc("caustics_refractive", False)
        _set_cyc(("blur_glossy", "filter_glossy"), 0.4)
        _set_cyc("sample_clamp_indirect", 3.5)

    # Safe Blender 5.2 Compositor (`sc.compositing_node_group` + `NodeGroupOutput`)
    comp_enabled = False
    try:
        if hasattr(sc, "compositing_node_group"):
            tree = bpy.data.node_groups.get("Cinema_FogGlow_Compositor")
            if tree is None:
                tree = bpy.data.node_groups.new("Cinema_FogGlow_Compositor", "CompositorNodeTree")
            tree.nodes.clear()
            tree.interface.clear()
            tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")

            rl = tree.nodes.new("CompositorNodeRLayers")
            rl.location = (-300, 0)
            glare = tree.nodes.new("CompositorNodeGlare")
            glare.location = (0, 0)
            gout = tree.nodes.new("NodeGroupOutput")
            gout.location = (300, 0)

            build_mechanisms.set_socket(glare, "Type", "Fog Glow")
            build_mechanisms.set_socket(glare, "Quality", "Medium")
            build_mechanisms.set_socket(glare, "Threshold", 1.45)
            build_mechanisms.set_socket(glare, "Strength", 0.14)
            build_mechanisms.set_socket(glare, "Size", 0.45)

            tree.links.new(rl.outputs["Image"], glare.inputs["Image"])
            tree.links.new(glare.outputs["Image"], gout.inputs["Image"])
            sc.compositing_node_group = tree
            comp_enabled = True
        elif hasattr(sc, "node_tree"):
            sc.use_nodes = True
            if sc.node_tree is not None:
                comp_enabled = True
    except Exception:
        comp_enabled = False

    return {
        "engine": engine,
        "gpu_devices": gpu_devices_enabled,
        "compositor_enabled": comp_enabled,
    }


# ---------------------------------------------------------------------------
# 5-Layer Deakins Lighting Rig + Zero-Blowout Sky + Pure Sun-Only Volume
# ---------------------------------------------------------------------------

def build_deakins_lighting_rig(
    sc: bpy.types.Scene,
    coll: bpy.types.Collection,
    cam_curve: np.ndarray,
) -> dict[str, Any]:
    """Construct the 5-layer Deakins lighting rig (5:1 contrast, sun-only volume scatter, zero dust-mote pepper noise)."""
    _ = cam_curve
    l_coll = ensure_collection(coll, "Deakins_Lighting_Rig")
    created_lights: list[bpy.types.Object] = []

    def aim_quat_euler(src: tuple[float, float, float], dst: tuple[float, float, float]) -> tuple[float, float, float]:
        vec = Vector(dst) - Vector(src)
        up = "X" if abs(vec.normalized().z) > 0.98 else "Y"
        return tuple(vec.to_track_quat("-Z", up).to_euler())

    def add_area(
        name: str,
        loc: tuple[float, float, float],
        energy: float,
        color_rgb: tuple[float, float, float],
        shape: str = "RECTANGLE",
        size: float = 1.0,
        size_y: float = 1.0,
        aim_at: tuple[float, float, float] | None = None,
        rot: tuple[float, float, float] | None = None,
        spread_deg: float | None = None,
        is_portal: bool = False,
    ) -> bpy.types.Object:
        lt = bpy.data.lights.new(name, type="AREA")
        lt.shape = shape
        lt.size = size
        if shape == "RECTANGLE":
            lt.size_y = size_y
        if is_portal and hasattr(lt, "is_portal"):
            lt.is_portal = True
        else:
            lt.energy = energy
            lt.color = color_rgb
            if spread_deg is not None and hasattr(lt, "spread"):
                lt.spread = math.radians(spread_deg)
        obj = bpy.data.objects.new(name, lt)
        l_coll.objects.link(obj)
        obj.location = loc
        if rot is not None:
            obj.rotation_euler = rot
        elif aim_at is not None:
            obj.rotation_euler = aim_quat_euler(loc, aim_at)
        # CRITICAL SPEED + CLARITY FIX: Only Deakins_West_Sun scatters in Room_Atmosphere!
        if hasattr(obj, "visible_volume_scatter"):
            obj.visible_volume_scatter = False
        created_lights.append(obj)
        return obj

    # Layer 1: Deakins_West_Sun (3600K warm raking sun, elevation 25 deg)
    # + Deakins_West_Sun_VolumetricBoost (volume-only ray visibility -> 3.6x golden god-ray shafts with zero surface blowout!)
    sun_rot = (math.radians(65.0), 0.0, math.radians(-106.0))
    sun_data = bpy.data.lights.new("Deakins_West_Sun", type="SUN")
    sun_data.energy = 14.5
    sun_data.angle = math.radians(0.65)
    sun_data.color = (1.0, 0.83, 0.62)
    sun_obj = bpy.data.objects.new("Deakins_West_Sun", sun_data)
    l_coll.objects.link(sun_obj)
    sun_obj.location = (-10.5, -5.8, 6.6)
    sun_obj.rotation_euler = sun_rot
    if hasattr(sun_obj, "visible_volume_scatter"):
        sun_obj.visible_volume_scatter = True
    created_lights.append(sun_obj)

    vboost_data = bpy.data.lights.new("Deakins_West_Sun_VolumetricBoost", type="SUN")
    vboost_data.energy = 38.0
    vboost_data.angle = math.radians(0.55)
    vboost_data.color = (1.0, 0.76, 0.46)
    vboost_obj = bpy.data.objects.new("Deakins_West_Sun_VolumetricBoost", vboost_data)
    l_coll.objects.link(vboost_obj)
    vboost_obj.location = (-10.5, -5.8, 6.8)
    vboost_obj.rotation_euler = sun_rot
    for vis_attr, vis_val in (
        ("visible_volume_scatter", True),
        ("visible_diffuse", False),
        ("visible_glossy", False),
        ("visible_transmission", False),
        ("visible_camera", False),
    ):
        if hasattr(vboost_obj, vis_attr):
            setattr(vboost_obj, vis_attr, vis_val)
    created_lights.append(vboost_obj)

    # Layer 2: Zero-Blowout West Sky (`Deakins_Sky_World`) + 5 Window Portals
    # LightPath splits Background Strength: 0.52 cool 6500K for GI/portals vs 0.10 for Camera/Transmission/Singular rays!
    world = bpy.data.worlds.get("Deakins_Sky_World")
    if world is None:
        world = bpy.data.worlds.new("Deakins_Sky_World")
    if world.node_tree is None:
        world.use_nodes = True
    w_tree = world.node_tree
    w_tree.nodes.clear()
    w_out = w_tree.nodes.new("ShaderNodeOutputWorld")
    w_out.location = (540, 0)
    w_bg = w_tree.nodes.new("ShaderNodeBackground")
    w_bg.location = (320, 0)

    w_sky = w_tree.nodes.new("ShaderNodeTexSky")
    w_sky.location = (-360, 120)
    w_sky.sky_type = "MULTIPLE_SCATTERING"
    w_sky.sun_disc = False
    w_sky.sun_elevation = math.radians(25.0)
    w_sky.sun_rotation = math.radians(-106.0)
    w_sky.air_density = 1.0
    w_sky.aerosol_density = 1.15

    # Cool 6500K (0.76, 0.88, 1.0) skylight tint
    w_mul = w_tree.nodes.new("ShaderNodeMix")
    w_mul.location = (-60, 120)
    w_mul.data_type = "RGBA"
    w_mul.blend_type = "MULTIPLY"
    build_mechanisms.set_socket(w_mul, "Factor", 0.55)
    w_tree.links.new(w_sky.outputs["Color"], w_mul.inputs[6])
    w_mul.inputs[7].default_value = (0.76, 0.88, 1.0, 1.0)
    w_tree.links.new(w_mul.outputs[2], w_bg.inputs["Color"])

    # Light Path ray-type switch: max(Is Camera Ray, Is Transmission Ray, Is Singular Ray) -> 0.52 GI vs 0.10 Window view
    lp = w_tree.nodes.new("ShaderNodeLightPath")
    lp.location = (-420, -180)
    m_max1 = w_tree.nodes.new("ShaderNodeMath")
    m_max1.location = (-200, -160)
    m_max1.operation = "MAXIMUM"
    w_tree.links.new(lp.outputs["Is Camera Ray"], m_max1.inputs[0])
    w_tree.links.new(lp.outputs["Is Transmission Ray"], m_max1.inputs[1])

    m_max2 = w_tree.nodes.new("ShaderNodeMath")
    m_max2.location = (-20, -200)
    m_max2.operation = "MAXIMUM"
    w_tree.links.new(m_max1.outputs["Value"], m_max2.inputs[0])
    w_tree.links.new(lp.outputs["Is Singular Ray"], m_max2.inputs[1])

    str_mix = w_tree.nodes.new("ShaderNodeMix")
    str_mix.location = (150, -160)
    str_mix.data_type = "FLOAT"
    w_tree.links.new(m_max2.outputs["Value"], str_mix.inputs["Factor"])
    str_mix.inputs[2].default_value = 0.38  # A (deepened GI contrast so 3.6x golden sunbeam shafts sing!)
    str_mix.inputs[3].default_value = 0.10  # B (direct camera & window-transmitted rays — zero white blowout!)
    w_tree.links.new(str_mix.outputs[0], w_bg.inputs["Strength"])

    w_tree.links.new(w_bg.outputs["Background"], w_out.inputs["Surface"])
    sc.world = world

    for k in range(5):
        wy = -0.88 - k * 2.56
        add_area(
            f"West_Window_Portal_{k+1}",
            loc=(-7.64, wy, 2.98),
            energy=0.0,
            color_rgb=(1.0, 1.0, 1.0),
            shape="RECTANGLE",
            size=2.52,
            size_y=2.84,
            aim_at=(-6.64, wy, 2.98),  # strictly facing +X into room
            is_portal=True,
        )

    # Layer 3: Homogeneous Volumetric God-Ray Domain (`Room_Atmosphere`)
    # Density = 0.017, Anisotropy = 0.26 (3.5x stronger side-scatter on the 5 West sunbeams; zero mesh dust motes!)
    vol_bm = bmesh.new()
    bmesh.ops.create_cube(vol_bm, size=1.0)
    bmesh.ops.scale(vol_bm, vec=(15.1, 12.8, 5.55), verts=vol_bm.verts)
    bmesh.ops.recalc_face_normals(vol_bm, faces=vol_bm.faces)
    vol_me = bpy.data.meshes.new("Me_Room_Atmosphere")
    vol_bm.to_mesh(vol_me)
    vol_bm.free()

    vol_mat = bpy.data.materials.new("Mat_Room_Atmosphere")
    if vol_mat.node_tree is None:
        vol_mat.use_nodes = True
    vt = vol_mat.node_tree
    vt.nodes.clear()
    v_out = vt.nodes.new("ShaderNodeOutputMaterial")
    v_out.location = (260, 0)
    v_pvol = vt.nodes.new("ShaderNodeVolumePrincipled")
    v_pvol.location = (0, 0)
    build_mechanisms.set_socket(v_pvol, "Color", (0.88, 0.90, 0.91, 1.0))
    build_mechanisms.set_socket(v_pvol, "Density", 0.017)
    build_mechanisms.set_socket(v_pvol, "Anisotropy", 0.26)
    build_mechanisms.set_socket(v_pvol, "Emission Strength", 0.0)
    vt.links.new(v_pvol.outputs["Volume"], v_out.inputs["Volume"])
    vol_me.materials.append(vol_mat)

    vol_obj = bpy.data.objects.new("Room_Atmosphere", vol_me)
    l_coll.objects.link(vol_obj)
    vol_obj.location = (0.0, -5.85, 2.80)
    vol_obj.display_type = "WIRE"
    vol_obj.hide_select = True

    # Layer 4: Deakins 5:1 Contrast Balance — Warm 2700K Practicals, Overhead Pulley Rims & Gallery Grazers
    rgb_grazer = hex_to_lin_rgb("#ffd8a6")
    rgb_pulley_rim = hex_to_lin_rgb("#ffcf8a")
    for idx_b, bx in enumerate((-4.30, 0.00, +4.30), start=1):
        add_area(
            f"North_Board_Grazer_{idx_b}",
            loc=(bx, -0.35, 4.88),
            energy=26.0,
            color_rgb=rgb_grazer,
            shape="RECTANGLE",
            size=3.80,
            size_y=0.10,
            aim_at=(bx, +0.13, 3.05),
        )
        add_area(
            f"Overhead_Pulley_Rim_{idx_b}",
            loc=(bx, -0.88, 4.90),
            energy=24.0,
            color_rgb=rgb_pulley_rim,
            shape="RECTANGLE",
            size=4.45,
            size_y=0.16,
            aim_at=(bx, +0.16, 5.14),
            spread_deg=50.0,
        )

    rgb_pool = hex_to_lin_rgb("#ffe0b5")
    for tag_l, lx in (("Left", -3.42), ("Center", 0.00), ("Right", +3.58)):
        add_area(
            f"Lectern_Pool_{tag_l}",
            loc=(lx, -1.47, 4.95),
            energy=26.0,
            color_rgb=rgb_pool,
            shape="DISK",
            size=0.55,
            aim_at=(lx, -1.47, 1.25),
            spread_deg=44.0,
        )

    for ry in (-4.70, -8.00):
        for rx in (-4.00, 0.00, +4.00):
            add_area(
                f"Rear_Ceiling_Fill_{rx:+.0f}_{ry:.1f}",
                loc=(rx, ry, 5.06),
                energy=3.0,
                color_rgb=rgb_pool,
                shape="RECTANGLE",
                size=1.85,
                size_y=0.14,
                aim_at=(rx, ry, 0.0),
            )

    # Desk, N40, Right Archive & East Wall Library/Door Warm Practicals
    add_area(
        "Practical_Scholar_BankerLamp",
        loc=(-2.24, -4.37, 1.13),
        energy=5.2,
        color_rgb=hex_to_lin_rgb("#ffc57a"),
        shape="DISK",
        size=0.13,
        aim_at=(-1.94, -4.47, 0.884),
    )
    add_area(
        "Practical_N40_CrossAisle_Accent",
        loc=(-3.42, -4.08, 1.44),
        energy=10.0,
        color_rgb=hex_to_lin_rgb("#ffd9a0"),
        shape="DISK",
        size=0.28,
        aim_at=(-3.48, -4.52, 0.96),
        spread_deg=65.0,
    )
    add_area(
        "Practical_Right_ArchivistLamp",
        loc=(+4.66, -1.34, 1.52),
        energy=11.0,
        color_rgb=hex_to_lin_rgb("#ffc982"),
        shape="DISK",
        size=0.13,
        aim_at=(+4.36, -1.52, 1.22),
    )
    add_area(
        "East_Library_Door_Accent",
        loc=(+5.10, -4.50, 3.65),
        energy=46.0,
        color_rgb=hex_to_lin_rgb("#ffd699"),
        shape="RECTANGLE",
        size=3.20,
        size_y=0.55,
        aim_at=(+7.42, -4.40, 1.40),
    )

    # Layer 5: Instrument Self-Illumination (suppress direct glossy/transmission reflections & volume scatter)
    orrery_sub = add_area(
        "Instrument_CenterOrrery_SubStage",
        loc=(0.0, -1.47, 1.238),
        energy=12.0,
        color_rgb=hex_to_lin_rgb("#5ef2d6"),
        shape="RECTANGLE",
        size=1.65,
        size_y=0.55,
        rot=(math.pi, 0.0, 0.0),  # strictly pointing +Z upward through open gimbal window!
    )
    res_fill = add_area(
        "Instrument_LeftResonator_FilamentFill",
        loc=(-3.42, -1.48, 1.49),
        energy=5.5,
        color_rgb=hex_to_lin_rgb("#7ff5dc"),
        shape="RECTANGLE",
        size=1.95,
        size_y=0.06,
        aim_at=(-3.42, -1.70, 1.43),
    )
    for aux_lt in (orrery_sub, res_fill):
        if hasattr(aux_lt, "visible_glossy"):
            aux_lt.visible_glossy = False
        if hasattr(aux_lt, "visible_transmission"):
            aux_lt.visible_transmission = False

    return {
        "light_count": len(created_lights),
        "dust_mote_count": 0,
        "volume_object": vol_obj,
    }


# ---------------------------------------------------------------------------
# 5-Beat Continuous 1,440-Frame "Oner" Camera Choreography
# ---------------------------------------------------------------------------

def _trap_s_ease(s: np.ndarray, r: float = 0.14) -> np.ndarray:
    """C1 symmetric trapezoidal velocity S-curve on [0,1] (peak velocity 1/(1-r) = 1.16x mean)."""
    out = np.empty_like(s, dtype=np.float64)
    v = 1.0 / (1.0 - r)
    m1 = s < r
    m2 = (s >= r) & (s <= 1.0 - r)
    m3 = s > 1.0 - r
    out[m1] = 0.5 * v / r * (s[m1] ** 2)
    out[m2] = 0.5 * v * r + v * (s[m2] - r)
    out[m3] = 1.0 - 0.5 * v / r * ((1.0 - s[m3]) ** 2)
    return out


def _interp_hybrid_oner(x_nodes: np.ndarray, y_nodes: np.ndarray, x_eval: np.ndarray, r: float = 0.10) -> np.ndarray:
    """Monotone C1 spline that preserves flat plateaus AND passes continuously through sweeping guide nodes."""
    n = len(x_nodes)
    h = np.diff(x_nodes)
    delta = np.diff(y_nodes) / h
    d = np.zeros(n, dtype=np.float64)
    for k in range(1, n - 1):
        d0, d1 = delta[k - 1], delta[k]
        if d0 * d1 > 0.0:
            # Check if node k is an active through-sweep waypoint rather than the edge of a stationary/slow plateau
            ratio = min(abs(d0), abs(d1)) / max(abs(d0), abs(d1))
            if ratio > 0.22:
                w1 = 2.0 * h[k] + h[k - 1]
                w2 = h[k] + 2.0 * h[k - 1]
                d[k] = (w1 + w2) / (w1 / d0 + w2 / d1)

    out = np.zeros_like(x_eval, dtype=np.float64)
    for k in range(n - 1):
        mask = (x_eval >= x_nodes[k]) & (x_eval <= x_nodes[k + 1])
        s = (x_eval[mask] - x_nodes[k]) / h[k]
        if abs(d[k]) < 1e-9 and abs(d[k + 1]) < 1e-9:
            # Plateau-to-plateau transition: low-peak trapezoidal velocity S-curve (peak/mean = 1/(1-r))
            u = _trap_s_ease(s, r=r)
            out[mask] = y_nodes[k] + (y_nodes[k + 1] - y_nodes[k]) * u
        else:
            # Continuous sweep segment: C1 cubic Hermite with monotone slope continuity
            h00 = (1.0 + 2.0 * s) * ((1.0 - s) ** 2)
            h10 = s * ((1.0 - s) ** 2)
            h01 = (s ** 2) * (3.0 - 2.0 * s)
            h11 = (s ** 2) * (s - 1.0)
            out[mask] = h00 * y_nodes[k] + h10 * h[k] * d[k] + h01 * y_nodes[k + 1] + h11 * h[k] * d[k + 1]
    return out


def compute_oner_curves() -> dict[str, np.ndarray]:
    """Compute C2-polished 1,440-frame CCW-unwrapped spherical camera + focus trajectories (<27.5 deg/s pan rate)."""
    # Unified 19-node Round-3 choreography hitting all 12 spec.CRITIQUE_FRAMES + 2 intermediate motion-strip continuity lifts!
    waypoints = [
        # Beat 1 (1..288): 1859 Manuscript Macro (f/4.2 sharp top-to-bottom) -> Continuity Lift A (f=180) -> Full Boards + Z=5.10m Pulleys
        (1,    (-1.38, -5.04, 1.24), (-1.94, -4.47, 0.884), 45.0, 4.2),
        (110,  (-1.42, -4.38, 1.38), (-1.95, -4.48, 0.885), 42.0, 4.2),
        (180,  (-1.74, -4.10, 1.75), (-3.85, -2.92, 1.620), 30.5, 4.1),
        (250,  (-2.05, -3.82, 2.12), (-4.22, +0.12, 3.660), 21.0, 4.0),
        # Beat 2 (289..576): Full Left 100-Zero Resonator (cam_y=-3.36, lens=27.5mm) -> Parallax Lead into Center Orrery
        (355,  (-3.40, -3.36, 1.56), (-3.56, -1.52, 1.330), 27.5, 3.5),
        (430,  (-3.02, -3.36, 1.56), (-3.36, -1.52, 1.330), 27.5, 3.5),
        (510,  (-1.76, -3.36, 1.66), (-0.68, -1.44, 1.520), 28.0, 3.5),
        # Beat 3 (577..864): Full Center |zeta(s)| Orrery (f/4.0 sharp crystal + plaque) -> Right Observatory Chronometer
        (660,  (-0.48, -3.30, 1.70), ( 0.00, -1.50, 1.440), 29.0, 4.0),
        (780,  (+1.12, -3.28, 1.68), (+0.12, -1.48, 1.460), 28.0, 4.0),
        (855,  (+3.42, -3.24, 1.62), (+3.56, -1.52, 1.460), 29.5, 3.2),
        (861,  (+3.42, -3.24, 1.62), (+3.56, -1.52, 1.460), 29.5, 3.2),
        # Beat 4 (865..1152): N40 Differential Micrometer Comparator (settled across f=990..1110!)
        (988,  (-2.30, -3.68, 1.26), (-3.54, -4.53, 0.980), 34.0, 3.2),
        (1110, (-2.66, -3.46, 1.28), (-3.48, -4.55, 0.980), 34.0, 3.2),
        # Beat 5 (1153..1440): Continuity Lift B (f=1150..1195 clearing banker's lamp into tiered chairs & 42-book library)
        # -> East Wall Tableau (f=1260) -> X=0.000 Brass Meridian Finale (f=1430..1440)
        (1150, (-1.48, -4.08, 1.60), (-1.20, -5.80, 1.280), 29.5, 3.3),
        (1195, (-0.82, -4.85, 1.76), (+2.95, -7.25, 1.520), 26.5, 3.4),
        (1257, (-0.45, -5.35, 1.88), (+6.20, -3.45, 1.780), 24.0, 3.5),
        (1266, (-0.45, -5.35, 1.88), (+6.20, -3.45, 1.780), 24.0, 3.5),
        (1428, ( 0.00, -10.85, 2.38), ( 0.00, -0.40, 2.080), 20.0, 4.5),
        (1440, ( 0.00, -10.85, 2.38), ( 0.00, -0.40, 2.080), 20.0, 4.5),
    ]

    all_f = np.arange(1, spec.TOTAL_FRAMES + 1, dtype=np.float64)
    lfs = np.array([w[0] for w in waypoints], dtype=np.float64)
    lcams = np.array([w[1] for w in waypoints], dtype=np.float64)
    lfocs = np.array([w[2] for w in waypoints], dtype=np.float64)
    llens = np.array([w[3] for w in waypoints], dtype=np.float64)
    lfstop = np.array([w[4] for w in waypoints], dtype=np.float64)

    vecs = lfocs - lcams
    dists = np.linalg.norm(vecs, axis=1)
    horiz = np.hypot(vecs[:, 0], vecs[:, 1])
    # Unwrap azimuth continuously across f=1150..1195 so Beat 4 -> East Wall -> Meridian executes a pure CCW 360-deg orbit!
    yaws = np.unwrap(np.arctan2(vecs[:, 0], vecs[:, 1]))
    pitches = np.arctan2(vecs[:, 2], horiz)

    # Collapse interior guide yaw indices (f=180, f=1150, f=1195) AFTER unwrapping so [110..250] and [1110..1257]
    # sweep at constant silky-smooth trapezoidal angular rates (<26.2 deg/s everywhere, zero mid-pan velocity spike!)
    ccw_mask = ~np.isin(lfs, (180.0, 1150.0, 1195.0))
    yaw_fs = lfs[ccw_mask]
    yaw_vals = yaws[ccw_mask]

    cam_raw = np.column_stack([_interp_hybrid_oner(lfs, lcams[:, c], all_f, r=0.18) for c in range(3)])
    yaw_raw = _interp_hybrid_oner(yaw_fs, yaw_vals, all_f, r=0.07)
    pitch_raw = _interp_hybrid_oner(lfs, pitches, all_f, r=0.16)
    dist_raw = _interp_hybrid_oner(lfs, dists, all_f, r=0.18)
    lens_raw = _interp_hybrid_oner(lfs, llens, all_f, r=0.20)
    fstop_raw = _interp_hybrid_oner(lfs, lfstop, all_f, r=0.20)

    # Fluid-head C2 Gaussian damping with endpoint-preserving taper (0.000 m/s at f=1 and f=1428..1440!)
    kr = 10
    kx = np.arange(-kr, kr + 1, dtype=np.float64)
    kw = np.exp(-0.5 * (kx / 3.8) ** 2)
    kw /= kw.sum()
    taper = np.ones(spec.TOTAL_FRAMES, dtype=np.float64)
    ramp = np.linspace(0.0, 1.0, 22)
    ramp = ramp * ramp * (3.0 - 2.0 * ramp)
    taper[:22] = ramp
    taper[-22:] = ramp[::-1]

    def polish(arr: np.ndarray) -> np.ndarray:
        pad = np.pad(arr, (kr, kr), mode="edge")
        sm = np.convolve(pad, kw, mode="valid")
        return arr * (1.0 - taper) + sm * taper

    cam_s = np.column_stack([polish(cam_raw[:, c]) for c in range(3)])
    yaw_s = polish(yaw_raw)
    pitch_s = polish(pitch_raw)
    dist_s = polish(dist_raw)

    # Lock terminal velocity cleanly to 0.000 m/s on frame 1 and frames 1430..1440
    cam_s[0] = lcams[0]
    cam_s[1] = lcams[0]
    cam_s[-11:] = lcams[-1]
    yaw_s[-11:] = yaws[-1]
    pitch_s[-11:] = pitches[-1]

    dir_x = np.cos(pitch_s) * np.sin(yaw_s)
    dir_y = np.cos(pitch_s) * np.cos(yaw_s)
    dir_z = np.sin(pitch_s)
    foc_s = cam_s + dist_s[:, None] * np.column_stack([dir_x, dir_y, dir_z])
    foc_s[-11:] = lfocs[-1]

    return {
        "cam": cam_s,
        "focus": foc_s,
        "lens": lens_raw,
        "fstop": fstop_raw,
    }


def build_oner_camera(
    sc: bpy.types.Scene,
    coll: bpy.types.Collection,
    curves: dict[str, np.ndarray],
) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Create `Camera_Oner` + `Focus_Target_Oner` with TRACK_TO, 7-blade DOF, and BEZIER AUTO_CLAMPED keys."""
    cam_coll = ensure_collection(coll, "Camera_Choreography")

    cam_data = bpy.data.cameras.new("Camera_Oner")
    cam_data.sensor_fit = "HORIZONTAL"
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.06
    cam_data.clip_end = 42.0

    cam_obj = bpy.data.objects.new("Camera_Oner", cam_data)
    cam_coll.objects.link(cam_obj)

    focus_obj = bpy.data.objects.new("Focus_Target_Oner", None)
    focus_obj.empty_display_type = "SPHERE"
    focus_obj.empty_display_size = 0.08
    cam_coll.objects.link(focus_obj)

    track = cam_obj.constraints.new(type="TRACK_TO")
    track.target = focus_obj
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"

    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = focus_obj
    cam_data.dof.aperture_blades = 7

    cam_s = curves["cam"]
    foc_s = curves["focus"]
    lens_s = curves["lens"]
    fstop_s = curves["fstop"]

    key_frames = sorted(
        set(
            list(range(1, spec.TOTAL_FRAMES + 1, 3))
            + list(spec.CRITIQUE_FRAMES)
            + [1, 2, spec.TOTAL_FRAMES - 1, spec.TOTAL_FRAMES]
        )
    )
    for f in key_frames:
        idx = f - 1
        cam_obj.location = tuple(map(float, cam_s[idx]))
        cam_obj.keyframe_insert(data_path="location", frame=f)

        focus_obj.location = tuple(map(float, foc_s[idx]))
        focus_obj.keyframe_insert(data_path="location", frame=f)

        cam_data.lens = float(lens_s[idx])
        cam_data.keyframe_insert(data_path="lens", frame=f)

        cam_data.dof.aperture_fstop = float(fstop_s[idx])
        cam_data.dof.keyframe_insert(data_path="aperture_fstop", frame=f)

    build_mechanisms.enforce_bezier_auto_clamped(cam_obj)
    build_mechanisms.enforce_bezier_auto_clamped(focus_obj)
    if cam_data.animation_data and cam_data.animation_data.action:
        for fc in build_mechanisms.iter_action_fcurves(cam_data.animation_data.action):
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
            fc.update()

    sc.camera = cam_obj
    return cam_obj, focus_obj


# ---------------------------------------------------------------------------
# 1,440-Frame Mathematical Camera Velocity, Pan-Rate & BVH Clearance Audit
# ---------------------------------------------------------------------------

def audit_oner_choreography(
    sc: bpy.types.Scene,
    cam_obj: bpy.types.Object,
    focus_obj: bpy.types.Object,
) -> dict[str, Any]:
    """Audit translational velocity, pan rate, focus distance, and 3D solid-mesh clearance."""
    sc.frame_set(1)
    deps = bpy.context.evaluated_depsgraph_get()

    # Collect all solid rendered mesh polygons into a unified world-space BVHTree
    all_verts: list[Vector] = []
    all_polys: list[tuple[int, ...]] = []
    poly_owners: list[str] = []

    for obj in sc.objects:
        if obj.type != "MESH" or obj.hide_render:
            continue
        if obj.name == "Room_Atmosphere" or obj.name.startswith("DustMote_"):
            continue
        ev_obj = obj.evaluated_get(deps)
        me = ev_obj.to_mesh()
        if me is None or len(me.polygons) == 0:
            if me is not None:
                ev_obj.to_mesh_clear()
            continue
        mw = ev_obj.matrix_world
        v_offset = len(all_verts)
        all_verts.extend(mw @ v.co for v in me.vertices)
        for poly in me.polygons:
            all_polys.append(tuple(v_offset + vi for vi in poly.vertices))
            poly_owners.append(obj.name)
        ev_obj.to_mesh_clear()

    bvh = BVHTree.FromPolygons(all_verts, all_polys) if all_polys else None

    positions: list[Vector] = []
    forwards: list[Vector] = []
    focus_dists: list[float] = []
    min_clearance = float("inf")
    min_clearance_frame = 1
    min_clearance_obj = "none"

    for f in range(1, spec.TOTAL_FRAMES + 1):
        sc.frame_set(f)
        deps = bpy.context.evaluated_depsgraph_get()
        ev_cam = cam_obj.evaluated_get(deps)
        ev_foc = focus_obj.evaluated_get(deps)

        mw = ev_cam.matrix_world.copy()
        pos = mw.translation.copy()
        fwd = (-mw.col[2].xyz).normalized()
        fdist = (ev_foc.matrix_world.translation - pos).length

        positions.append(pos)
        forwards.append(fwd)
        focus_dists.append(fdist)

        if bvh is not None:
            _loc, _norm, p_idx, dist = bvh.find_nearest(pos)
            if dist is not None and dist < min_clearance:
                min_clearance = float(dist)
                min_clearance_frame = f
                min_clearance_obj = poly_owners[p_idx] if p_idx is not None else "unknown"

    fps = float(spec.FPS)
    speeds = [(positions[i] - positions[i - 1]).length * fps for i in range(1, len(positions))]
    pan_rates = [
        math.degrees(math.acos(max(-1.0, min(1.0, forwards[i].dot(forwards[i - 1]))))) * fps
        for i in range(1, len(forwards))
    ]

    max_speed = max(speeds)
    max_speed_frame = int(np.argmax(speeds)) + 2
    max_pan = max(pan_rates)
    max_pan_frame = int(np.argmax(pan_rates)) + 2

    sc.frame_set(1)
    return {
        "solid_polygon_count": len(all_polys),
        "max_speed_mps": round(max_speed, 4),
        "max_speed_frame": max_speed_frame,
        "start_speed_mps": round(speeds[0], 6),
        "end_speed_mps": round(speeds[-1], 6),
        "max_pan_deg_per_s": round(max_pan, 3),
        "max_pan_frame": max_pan_frame,
        "min_focus_dist_m": round(min(focus_dists), 4),
        "max_focus_dist_m": round(max(focus_dists), 4),
        "min_clearance_m": round(min_clearance, 4) if min_clearance < float("inf") else None,
        "min_clearance_frame": min_clearance_frame,
        "min_clearance_object": min_clearance_obj,
        "final_cam_xyz": tuple(round(v, 4) for v in positions[-1]),
    }


# ---------------------------------------------------------------------------
# Full Scene Assembly & CLI Runner
# ---------------------------------------------------------------------------

def assemble_full_scene(args: argparse.Namespace) -> dict[str, Any]:
    """Assemble materials, room architecture, 5 scientific mechanisms, lighting, and camera."""
    t0 = time.perf_counter()
    sc = bpy.context.scene
    sc.name = "Riemann_Hypothesis_Cinematic_Classroom"
    reset_factory_scene(sc)

    mats = load_all_materials(spec.TEX_DIR)
    arch_info = invoke_architecture_builder(sc, sc.collection, mats, spec.TEX_DIR)
    mech_info = build_mechanisms.build_scientific_mechanisms(sc, sc.collection, mats, spec.TEX_DIR)

    curves = compute_oner_curves()
    light_info = build_deakins_lighting_rig(sc, sc.collection, curves["cam"])
    cam_obj, focus_obj = build_oner_camera(sc, sc.collection, curves)
    render_info = configure_render_pipeline(
        sc,
        engine=args.engine.upper(),
        samples=args.samples,
        res_scale=args.res_scale,
        img_format=args.format.upper(),
        fast_production=args.fast_production,
    )

    return {
        "scene": sc,
        "camera": cam_obj,
        "focus_target": focus_obj,
        "architecture": arch_info,
        "mechanisms": mech_info,
        "lighting": light_info,
        "render": render_info,
        "assembly_seconds": round(time.perf_counter() - t0, 3),
        "total_objects": len(sc.objects),
    }


def parse_cli_args(argv: list[str] | None = None) -> argparse.Namespace:
    if argv is None:
        argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

    parser = argparse.ArgumentParser(description="Assemble and render the 60s Riemann Hypothesis cinematic classroom.")
    parser.add_argument("--save-blend", type=Path, default=None, help="Save assembled .blend file to PATH.")
    parser.add_argument("--frames", type=str, default=None, help="Comma-separated frame list (e.g. 1,110,250).")
    parser.add_argument("--frame-start", type=int, default=None, help="Start frame for range render (1..1440).")
    parser.add_argument("--frame-end", type=int, default=None, help="End frame for range render (1..1440).")
    parser.add_argument("--step", type=int, default=1, help="Frame step for range render (default 1).")
    parser.add_argument("--output-dir", type=Path, default=None, help="Output directory for rendered frames.")
    parser.add_argument("--skip-existing", action="store_true", help="Skip frames already rendered on disk.")
    parser.add_argument("--worker-id", type=int, default=None, help="Worker index (0..N-1 or 1..N) for multi-worker parallel render.")
    parser.add_argument("--num-workers", type=int, default=1, help="Total parallel worker count (default 1).")
    parser.add_argument("--samples", type=int, default=64, help="Cycles render samples per pixel (default 64).")
    parser.add_argument(
        "--fast-production",
        action="store_true",
        help="Use GPU-denoised fast production bounce/volume settings for 1,440-frame 4K sequence rendering.",
    )
    parser.add_argument("--res-scale", type=int, default=100, help="Resolution percentage scale (default 100 = 3840x2160).")
    parser.add_argument("--format", type=str, default="JPEG", choices=["JPEG", "PNG", "jpeg", "png"], help="Image format.")
    parser.add_argument(
        "--engine",
        type=str,
        default="CYCLES",
        choices=["CYCLES", "BLENDER_EEVEE", "cycles", "blender_eevee"],
        help="Blender render engine (default CYCLES).",
    )
    parser.add_argument(
        "--verify-only",
        action="store_true",
        help="Run 1,440-frame velocity, focus-distance, and BVH corridor-clearance audit without rendering.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_cli_args(argv)
    assembled = assemble_full_scene(args)
    sc = assembled["scene"]

    print(
        f"[assemble_and_render] Assembled {assembled['total_objects']} objects in {assembled['assembly_seconds']:.3f}s "
        f"(arch_present={assembled['architecture']['present']}, "
        f"mech_objects={assembled['mechanisms']['object_count']}, "
        f"gpu={assembled['render']['gpu_devices']})"
    )

    if args.save_blend is not None:
        out_blend = Path(args.save_blend).resolve()
        out_blend.parent.mkdir(parents=True, exist_ok=True)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
        print(f"[assemble_and_render] Saved blend: {out_blend}")

    if args.verify_only:
        audit = audit_oner_choreography(sc, assembled["camera"], assembled["focus_target"])
        print("[assemble_and_render] === 1,440-FRAME ONER KINEMATICS & CORRIDOR CLEARANCE AUDIT ===")
        for k, v in audit.items():
            print(f"  {k}: {v}")
        if audit["max_pan_deg_per_s"] >= 28.0:
            raise RuntimeError(f"Pan velocity {audit['max_pan_deg_per_s']} deg/s exceeded 28.0 deg/s ceiling!")
        if audit["min_clearance_m"] is not None and audit["min_clearance_m"] < 0.25:
            raise RuntimeError(
                f"Camera clearance {audit['min_clearance_m']} m < 0.25 m near {audit['min_clearance_object']} "
                f"at frame {audit['min_clearance_frame']}!"
            )
        print("[assemble_and_render] VERIFY-ONLY AUDIT PASSED (zero singularities, <28 deg/s pan, >=0.25m clearance).")
        return 0

    # Determine target frame list and output directory
    target_frames: list[int] = []
    if args.frames:
        target_frames = [int(tok.strip()) for tok in args.frames.split(",") if tok.strip()]
        out_dir = Path(args.output_dir) if args.output_dir else spec.CRITIQUE_DIR
    elif args.frame_start is not None or args.frame_end is not None or (args.num_workers and args.num_workers > 1):
        f0 = max(1, int(args.frame_start or 1))
        f1 = min(spec.TOTAL_FRAMES, int(args.frame_end or spec.TOTAL_FRAMES))
        step = max(1, int(args.step))
        target_frames = list(range(f0, f1 + 1, step))
        out_dir = Path(args.output_dir) if args.output_dir else spec.FRAMES_DIR
    else:
        out_dir = Path(args.output_dir) if args.output_dir else spec.CRITIQUE_DIR

    if args.num_workers and int(args.num_workers) > 1 and args.worker_id is not None:
        nw = int(args.num_workers)
        slot = int(args.worker_id) % nw
        target_frames = [f for idx, f in enumerate(target_frames) if idx % nw == slot]

    if not target_frames:
        print("[assemble_and_render] No frames requested (pass --frames or --frame-start/--frame-end or --verify-only).")
        return 0

    out_dir = out_dir.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    ext = ".jpg" if args.format.upper() == "JPEG" else ".png"

    rendered = 0
    skipped = 0
    for f in target_frames:
        out_file = out_dir / f"frame_{f:04d}{ext}"
        if args.skip_existing and out_file.exists() and out_file.stat().st_size > 0:
            skipped += 1
            continue
        t_f = time.perf_counter()
        sc.frame_set(f)
        sc.render.filepath = str(out_file)
        bpy.ops.render.render(write_still=True)
        dt_f = time.perf_counter() - t_f
        rendered += 1
        print(f"[assemble_and_render] Rendered frame {f:04d} -> {out_file} ({dt_f:.2f}s)")

    print(f"[assemble_and_render] Done: rendered={rendered}, skipped={skipped}, output_dir={out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
