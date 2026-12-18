"""Photorealistic Cycles Principled BSDF v2 shader library for Blender 5.2.1 LTS.

Implements `build_materials(tex_dir: Path) -> dict[str, bpy.types.Material]` returning
all 50 keys defined in `spec.REQUIRED_MATERIAL_KEYS`. Automatically loads 4K/2K image
textures from `tex_dir` when present on disk, and falls back gracefully to multi-scale
procedural shader networks whenever textures have not yet been generated.
"""
from __future__ import annotations

from pathlib import Path
import sys
import bpy

_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

import spec  # noqa: E402


def srgb_to_lin(hex_code: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    """Convert a 6-digit hex color string (with or without '#') to linear RGBA."""
    h = hex_code.lstrip("#")
    vals = []
    for i in (0, 2, 4):
        v = int(h[i : i + 2], 16) / 255.0
        lin = v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
        vals.append(lin)
    return (vals[0], vals[1], vals[2], alpha)


def get_in(node: bpy.types.Node, names: str | tuple[str, ...] | list[str]):
    """Safely look up an input socket by one or more candidate Blender 5.2 socket names."""
    if isinstance(names, str):
        names = (names,)
    for name in names:
        sock = node.inputs.get(name)
        if sock is not None:
            return sock
    return None


def get_out(node: bpy.types.Node, names: str | tuple[str, ...] | list[str]):
    """Safely look up an output socket by one or more candidate names."""
    if isinstance(names, str):
        names = (names,)
    for name in names:
        sock = node.outputs.get(name)
        if sock is not None:
            return sock
    return None


def set_in(node: bpy.types.Node, names: str | tuple[str, ...] | list[str], val):
    """Safely assign a default value to a node input socket without raising KeyError."""
    sock = get_in(node, names)
    if sock is None:
        return None
    try:
        cur = sock.default_value
        if hasattr(cur, "__len__") and not isinstance(cur, (str, bytes)):
            n_cur = len(cur)
            if isinstance(val, (int, float)):
                sock.default_value = tuple([float(val)] * n_cur)
            elif len(val) == 3 and n_cur == 4:
                sock.default_value = (float(val[0]), float(val[1]), float(val[2]), 1.0)
            elif len(val) == 4 and n_cur == 3:
                sock.default_value = (float(val[0]), float(val[1]), float(val[2]))
            else:
                sock.default_value = val
        else:
            sock.default_value = val
    except Exception:
        pass
    return sock


def _new_material(name: str, viewport_hex: str = "#808080") -> tuple[bpy.types.Material, bpy.types.NodeTree, bpy.types.Node, bpy.types.Node]:
    """Create a fresh Cycles material and return `(mat, node_tree, principled_bsdf, material_output)`."""
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    mat.diffuse_color = srgb_to_lin(viewport_hex)
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (620, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (240, 0)
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    return mat, nt, bsdf, out


def _load_tex_node(
    nt: bpy.types.NodeTree,
    tex_dir: Path,
    tex_key: str,
    non_color: bool = False,
    loc: tuple[float, float] = (-620, 0),
    vec_socket=None,
) -> bpy.types.Node | None:
    """Load an image texture node from `tex_dir / spec.TEXTURE_FILES[tex_key]` if it exists."""
    rel = spec.TEXTURE_FILES.get(tex_key, tex_key)
    img_path = tex_dir / rel
    if not img_path.is_file():
        return None
    img = bpy.data.images.load(str(img_path), check_existing=True)
    try:
        img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    except Exception:
        pass
    node = nt.nodes.new("ShaderNodeTexImage")
    node.location = loc
    node.image = img
    if vec_socket is not None:
        nt.links.new(vec_socket, node.inputs[0])
    return node


def _add_coords(
    nt: bpy.types.NodeTree,
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
    mode: str = "Object",
    loc: tuple[float, float] = (-1100, 0),
):
    """Create Texture Coordinate -> Mapping nodes and return the mapped Vector output."""
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = loc
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.location = (loc[0] + 180, loc[1])
    set_in(mp, "Scale", scale)
    src = get_out(tc, mode) or tc.outputs[0]
    nt.links.new(src, mp.inputs[0])
    return tc, mp, mp.outputs[0]


def _add_map_range(
    nt: bpy.types.NodeTree,
    val_socket,
    to_min: float,
    to_max: float,
    from_min: float = 0.0,
    from_max: float = 1.0,
    loc: tuple[float, float] = (-220, -120),
):
    """Map a scalar socket `[from_min, from_max] -> [to_min, to_max]`."""
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.location = loc
    mr.clamp = True
    mr.inputs[1].default_value = from_min
    mr.inputs[2].default_value = from_max
    mr.inputs[3].default_value = to_min
    mr.inputs[4].default_value = to_max
    nt.links.new(val_socket, mr.inputs[0])
    return mr.outputs[0]


def _add_color_ramp(
    nt: bpy.types.NodeTree,
    fac_socket,
    stops: list[tuple[float, str]],
    loc: tuple[float, float] = (-340, 120),
):
    """Build a 2+ stop ColorRamp from `(position, hex_color)` tuples."""
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.location = loc
    elems = cr.color_ramp.elements
    elems[0].position = stops[0][0]
    elems[0].color = srgb_to_lin(stops[0][1])
    elems[1].position = stops[-1][0]
    elems[1].color = srgb_to_lin(stops[-1][1])
    for pos, hx in stops[1:-1]:
        el = elems.new(pos)
        el.color = srgb_to_lin(hx)
    nt.links.new(fac_socket, cr.inputs[0])
    return cr.outputs[0]


def _add_object_hsv_variation(
    nt: bpy.types.NodeTree,
    color_socket,
    val_span: float = 0.06,
    hue_span: float = 0.008,
    sat_span: float = 0.04,
    loc: tuple[float, float] = (-80, 180),
):
    """Apply subtle per-object Random HSV warmth & value variation (`±val_span`)."""
    obj_info = nt.nodes.new("ShaderNodeObjectInfo")
    obj_info.location = (loc[0] - 380, loc[1] + 120)
    rnd = get_out(obj_info, "Random")

    val_out = _add_map_range(nt, rnd, 1.0 - val_span, 1.0 + val_span, loc=(loc[0] - 190, loc[1] + 100))
    hue_out = _add_map_range(nt, rnd, 0.5 - hue_span, 0.5 + hue_span, loc=(loc[0] - 190, loc[1] + 220))
    sat_out = _add_map_range(nt, rnd, 1.0 - sat_span, 1.0 + sat_span, loc=(loc[0] - 190, loc[1] - 10))

    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.location = loc
    nt.links.new(hue_out, hsv.inputs[0])
    nt.links.new(sat_out, hsv.inputs[1])
    nt.links.new(val_out, hsv.inputs[2])
    hsv.inputs[3].default_value = 1.0
    nt.links.new(color_socket, hsv.inputs[4])
    return hsv.outputs[0]


def _add_bump(
    nt: bpy.types.NodeTree,
    height_socket,
    strength: float = 0.06,
    distance: float = 0.004,
    invert: bool = False,
    normal_socket=None,
    loc: tuple[float, float] = (0, -260),
):
    """Create a Bump node and return its Normal output socket."""
    bmp = nt.nodes.new("ShaderNodeBump")
    bmp.location = loc
    bmp.invert = invert
    set_in(bmp, "Strength", strength)
    set_in(bmp, "Distance", distance)
    ht_in = get_in(bmp, "Height")
    if ht_in is not None:
        nt.links.new(height_socket, ht_in)
    if normal_socket is not None:
        nrm_in = get_in(bmp, "Normal")
        if nrm_in is not None:
            nt.links.new(normal_socket, nrm_in)
    return bmp.outputs[0]


def _mix_shadow_transparent(
    nt: bpy.types.NodeTree,
    bsdf: bpy.types.Node,
    out: bpy.types.Node,
    tint_rgba: tuple[float, float, float, float],
    shadow_factor: float = 0.72,
    include_diffuse_singular: bool = False,
):
    """Mix a refractive/glass BSDF with a tinted Transparent BSDF for clean zero-firefly GI/shadows."""
    lp = nt.nodes.new("ShaderNodeLightPath")
    lp.location = (60, 340)
    ray_sock = get_out(lp, "Is Shadow Ray")

    if include_diffuse_singular:
        mx1 = nt.nodes.new("ShaderNodeMath")
        mx1.operation = "MAXIMUM"
        mx1.location = (240, 360)
        nt.links.new(ray_sock, mx1.inputs[0])
        nt.links.new(get_out(lp, "Is Diffuse Ray"), mx1.inputs[1])

        mx2 = nt.nodes.new("ShaderNodeMath")
        mx2.operation = "MAXIMUM"
        mx2.location = (400, 360)
        nt.links.new(mx1.outputs[0], mx2.inputs[0])
        nt.links.new(get_out(lp, "Is Singular Ray"), mx2.inputs[1])
        fac_sock = mx2.outputs[0]
    elif shadow_factor < 0.999:
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.location = (260, 340)
        nt.links.new(ray_sock, mul.inputs[0])
        mul.inputs[1].default_value = shadow_factor
        fac_sock = mul.outputs[0]
    else:
        fac_sock = ray_sock

    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    tr.location = (260, -240)
    set_in(tr, "Color", tint_rgba)

    mix_sh = nt.nodes.new("ShaderNodeMixShader")
    mix_sh.location = (500, 40)
    nt.links.new(fac_sock, mix_sh.inputs[0])
    nt.links.new(bsdf.outputs[0], mix_sh.inputs[1])
    nt.links.new(tr.outputs[0], mix_sh.inputs[2])

    out.location = (720, 40)
    nt.links.new(mix_sh.outputs[0], out.inputs[0])


# ---------------------------------------------------------------------------
# Specific Shader Builders
# ---------------------------------------------------------------------------

def _build_wood_shader(
    tex_dir: Path,
    name: str,
    color_key: str | None,
    rough_key: str | None,
    norm_key: str | None,
    stops: list[tuple[float, str]],
    grain_scale: tuple[float, float, float],
    rough_range: tuple[float, float],
    coat_weight: float = 0.14,
    coat_rough: float = 0.32,
    val_span: float = 0.06,
) -> bpy.types.Material:
    mat, nt, bsdf, _ = _new_material(name, stops[1][1])
    set_in(bsdf, "IOR", 1.50)
    set_in(bsdf, ("Coat Weight", "Clearcoat"), coat_weight)
    set_in(bsdf, ("Coat Roughness", "Clearcoat Roughness"), coat_rough)

    tc, _, obj_vec = _add_coords(nt, scale=grain_scale, mode="Object", loc=(-1160, 40))
    uv_vec = get_out(tc, "UV")

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (-740, -60)
    set_in(noise, "Scale", 4.2)
    set_in(noise, "Detail", 10.0)
    set_in(noise, "Roughness", 0.62)
    set_in(noise, "Distortion", 0.35)
    nt.links.new(obj_vec, noise.inputs[0])

    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.location = (-740, -300)
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    set_in(wave, "Scale", 3.4)
    set_in(wave, "Distortion", 4.8)
    set_in(wave, "Detail", 6.0)
    nt.links.new(obj_vec, wave.inputs[0])

    mix_fac = nt.nodes.new("ShaderNodeMath")
    mix_fac.operation = "MULTIPLY_ADD"
    mix_fac.location = (-520, -140)
    nt.links.new(noise.outputs[0], mix_fac.inputs[0])
    mix_fac.inputs[1].default_value = 0.72
    nt.links.new(wave.outputs[1], mix_fac.inputs[2])

    tex_col = _load_tex_node(nt, tex_dir, color_key, non_color=False, loc=(-560, 240), vec_socket=uv_vec) if color_key else None
    if tex_col is not None:
        base_col_sock = tex_col.outputs[0]
    else:
        base_col_sock = _add_color_ramp(nt, mix_fac.outputs[0], stops, loc=(-360, 200))

    varied_col = _add_object_hsv_variation(nt, base_col_sock, val_span=val_span, loc=(-40, 220))
    nt.links.new(varied_col, get_in(bsdf, "Base Color"))

    tex_rgh = _load_tex_node(nt, tex_dir, rough_key, non_color=True, loc=(-560, -20), vec_socket=uv_vec) if rough_key else None
    if tex_rgh is not None:
        rgh_out = _add_map_range(nt, tex_rgh.outputs[0], rough_range[0], rough_range[1], loc=(-160, -20))
    else:
        rgh_out = _add_map_range(nt, noise.outputs[0], rough_range[0], rough_range[1], loc=(-160, -40))
    nt.links.new(rgh_out, get_in(bsdf, "Roughness"))

    tex_nrm = _load_tex_node(nt, tex_dir, norm_key, non_color=True, loc=(-560, -320), vec_socket=uv_vec) if norm_key else None
    if tex_nrm is not None:
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-180, -300)
        set_in(nmap, "Strength", 0.32)
        nt.links.new(tex_nrm.outputs[0], get_in(nmap, "Color"))
        nt.links.new(nmap.outputs[0], get_in(bsdf, "Normal"))
    else:
        bmp_out = _add_bump(nt, mix_fac.outputs[0], strength=0.065, distance=0.003, loc=(-80, -280))
        nt.links.new(bmp_out, get_in(bsdf, "Normal"))

    return mat


def _build_terrazzo(tex_dir: Path) -> bpy.types.Material:
    mat, nt, bsdf, _ = _new_material("Honed_Terrazzo", "#bfb49e")
    set_in(bsdf, "IOR", 1.54)
    set_in(bsdf, ("Coat Weight", "Clearcoat"), 0.08)
    set_in(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.26)

    tc, _, obj_vec = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-1100, 0))
    uv_vec = get_out(tc, "UV")

    tex_col = _load_tex_node(nt, tex_dir, "terrazzo_color", non_color=False, loc=(-560, 240), vec_socket=uv_vec)
    tex_rgh = _load_tex_node(nt, tex_dir, "terrazzo_rough", non_color=True, loc=(-560, -20), vec_socket=uv_vec)
    tex_nrm = _load_tex_node(nt, tex_dir, "terrazzo_normal", non_color=True, loc=(-560, -280), vec_socket=uv_vec)

    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.location = (-740, 60)
    set_in(vor, "Scale", 34.0)
    nt.links.new(obj_vec, vor.inputs[0])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (-740, -180)
    set_in(noise, "Scale", 14.0)
    set_in(noise, "Detail", 8.0)
    nt.links.new(obj_vec, noise.inputs[0])

    if tex_col is not None:
        nt.links.new(tex_col.outputs[0], get_in(bsdf, "Base Color"))
    else:
        col_out = _add_color_ramp(
            nt,
            get_out(vor, "Distance") or vor.outputs[0],
            [(0.0, "#7b7466"), (0.28, "#dcd4c3"), (0.48, "#bfb49e"), (1.0, "#b7ac96")],
            loc=(-340, 180),
        )
        nt.links.new(col_out, get_in(bsdf, "Base Color"))

    if tex_rgh is not None:
        rgh_out = _add_map_range(nt, tex_rgh.outputs[0], 0.22, 0.44, loc=(-160, -20))
    else:
        rgh_out = _add_map_range(nt, noise.outputs[0], 0.22, 0.44, loc=(-160, -60))
    nt.links.new(rgh_out, get_in(bsdf, "Roughness"))

    if tex_nrm is not None:
        nmap = nt.nodes.new("ShaderNodeNormalMap")
        nmap.location = (-160, -280)
        set_in(nmap, "Strength", 0.28)
        nt.links.new(tex_nrm.outputs[0], get_in(nmap, "Color"))
        nt.links.new(nmap.outputs[0], get_in(bsdf, "Normal"))
    else:
        bmp_out = _add_bump(nt, noise.outputs[0], strength=0.035, distance=0.002, loc=(-100, -260))
        nt.links.new(bmp_out, get_in(bsdf, "Normal"))

    return mat


def _build_plaster() -> bpy.types.Material:
    mat, nt, bsdf, _ = _new_material("Limewash_Plaster", "#e6e0d0")
    _, _, obj_vec = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-1040, 0))

    n_macro = nt.nodes.new("ShaderNodeTexNoise")
    n_macro.location = (-660, 140)
    set_in(n_macro, "Scale", 4.5)
    set_in(n_macro, "Detail", 7.0)
    set_in(n_macro, "Roughness", 0.58)
    nt.links.new(obj_vec, n_macro.inputs[0])

    n_micro = nt.nodes.new("ShaderNodeTexNoise")
    n_micro.location = (-660, -140)
    set_in(n_micro, "Scale", 38.0)
    set_in(n_micro, "Detail", 10.0)
    set_in(n_micro, "Roughness", 0.68)
    nt.links.new(obj_vec, n_micro.inputs[0])

    blend = nt.nodes.new("ShaderNodeMath")
    blend.operation = "MULTIPLY_ADD"
    blend.location = (-440, 0)
    nt.links.new(n_macro.outputs[0], blend.inputs[0])
    blend.inputs[1].default_value = 0.65
    nt.links.new(n_micro.outputs[0], blend.inputs[2])

    col_out = _add_color_ramp(nt, n_macro.outputs[0], [(0.15, "#dfd8c6"), (0.85, "#ebe5d5")], loc=(-260, 180))
    rgh_out = _add_map_range(nt, blend.outputs[0], 0.78, 0.94, from_min=0.1, from_max=1.3, loc=(-200, -20))
    bmp_out = _add_bump(nt, n_micro.outputs[0], strength=0.06, distance=0.004, loc=(-60, -240))

    nt.links.new(col_out, get_in(bsdf, "Base Color"))
    nt.links.new(rgh_out, get_in(bsdf, "Roughness"))
    nt.links.new(bmp_out, get_in(bsdf, "Normal"))
    return mat


def _build_brushed_brass(name: str, hex_main: str, hex_dark: str, rgh_min: float, rgh_max: float, aniso: float = 0.55) -> bpy.types.Material:
    mat, nt, bsdf, _ = _new_material(name, hex_main)
    set_in(bsdf, "Metallic", 0.94)
    set_in(bsdf, "Anisotropic", aniso)

    _, _, vec = _add_coords(nt, scale=(18.0, 220.0, 18.0), mode="Object", loc=(-1020, 0))
    n_brush = nt.nodes.new("ShaderNodeTexNoise")
    n_brush.location = (-620, 40)
    set_in(n_brush, "Scale", 1.0)
    set_in(n_brush, "Detail", 10.0)
    set_in(n_brush, "Roughness", 0.65)
    nt.links.new(vec, n_brush.inputs[0])

    col_out = _add_color_ramp(nt, n_brush.outputs[0], [(0.15, hex_dark), (0.85, hex_main)], loc=(-320, 160))
    rgh_out = _add_map_range(nt, n_brush.outputs[0], rgh_min, rgh_max, loc=(-240, -60))
    bmp_out = _add_bump(nt, n_brush.outputs[0], strength=0.04, distance=0.0015, loc=(-60, -240))

    nt.links.new(col_out, get_in(bsdf, "Base Color"))
    nt.links.new(rgh_out, get_in(bsdf, "Roughness"))
    nt.links.new(bmp_out, get_in(bsdf, "Normal"))
    return mat


def _build_board(tex_dir: Path, idx: int) -> bpy.types.Material:
    mat, nt, bsdf, _ = _new_material(f"Chalkboard_{idx}", "#2c3e38")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-980, 0)
    uv_vec = get_out(tc, "UV")
    obj_vec = get_out(tc, "Object")

    tex_col = _load_tex_node(nt, tex_dir, f"board{idx}", non_color=False, loc=(-560, 220), vec_socket=uv_vec)
    tex_rgh = _load_tex_node(nt, tex_dir, "board_rough", non_color=True, loc=(-560, -20), vec_socket=uv_vec)
    tex_bmp = _load_tex_node(nt, tex_dir, "board_bump", non_color=True, loc=(-560, -280), vec_socket=uv_vec)

    n_slate = nt.nodes.new("ShaderNodeTexNoise")
    n_slate.location = (-620, -140)
    set_in(n_slate, "Scale", 28.0)
    set_in(n_slate, "Detail", 9.0)
    nt.links.new(obj_vec, n_slate.inputs[0])

    if tex_col is not None:
        nt.links.new(tex_col.outputs[0], get_in(bsdf, "Base Color"))
    else:
        col_out = _add_color_ramp(nt, n_slate.outputs[0], [(0.2, "#263631"), (0.85, "#364b44")], loc=(-300, 180))
        nt.links.new(col_out, get_in(bsdf, "Base Color"))

    if tex_rgh is not None:
        rgh_out = _add_map_range(nt, tex_rgh.outputs[0], 0.72, 0.95, loc=(-180, -20))
    else:
        rgh_out = _add_map_range(nt, n_slate.outputs[0], 0.76, 0.93, loc=(-180, -20))
    nt.links.new(rgh_out, get_in(bsdf, "Roughness"))

    bmp_src = tex_bmp.outputs[0] if tex_bmp is not None else n_slate.outputs[0]
    bmp_out = _add_bump(nt, bmp_src, strength=0.08, distance=0.0025, loc=(-80, -260))
    nt.links.new(bmp_out, get_in(bsdf, "Normal"))
    return mat


def _build_plaque(tex_dir: Path, name: str, tex_key: str) -> bpy.types.Material:
    mat, nt, bsdf, _ = _new_material(name, "#c59b57")
    set_in(bsdf, "Anisotropic", 0.35)
    set_in(bsdf, "Metallic", 0.65)
    set_in(bsdf, "Roughness", 0.32)
    set_in(bsdf, ("Emission Strength",), 0.08)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-920, 0)
    uv_vec = get_out(tc, "UV")
    tex_col = _load_tex_node(nt, tex_dir, tex_key, non_color=False, loc=(-560, 140), vec_socket=uv_vec)

    if tex_col is not None:
        nt.links.new(tex_col.outputs[0], get_in(bsdf, "Base Color"))
        nt.links.new(tex_col.outputs[0], get_in(bsdf, ("Emission Color",)))
        bw = nt.nodes.new("ShaderNodeRGBToBW")
        bw.location = (-300, -40)
        nt.links.new(tex_col.outputs[0], bw.inputs[0])
        bmp_out = _add_bump(nt, bw.outputs[0], strength=0.035, distance=0.001, loc=(-60, -240))
        nt.links.new(bmp_out, get_in(bsdf, "Normal"))
    else:
        brass_lin = srgb_to_lin("#c59b57")
        set_in(bsdf, "Base Color", brass_lin)
        set_in(bsdf, ("Emission Color",), brass_lin)
    return mat


def _build_woven_fabric(
    name: str,
    hex_a: str,
    hex_b: str,
    roughness: float = 0.88,
    sheen: float = 0.45,
    weave_scale: float = 95.0,
    bump_strength: float = 0.09,
    use_obj_var: bool = False,
) -> bpy.types.Material:
    mat, nt, bsdf, _ = _new_material(name, hex_b)
    set_in(bsdf, "Roughness", roughness)
    set_in(bsdf, ("Sheen Weight", "Sheen"), sheen)
    set_in(bsdf, "Sheen Roughness", 0.65)

    _, _, vec = _add_coords(nt, scale=(weave_scale, weave_scale, weave_scale), mode="Object", loc=(-1080, 0))
    wx = nt.nodes.new("ShaderNodeTexWave")
    wx.location = (-680, 120)
    wx.bands_direction = "X"
    set_in(wx, "Scale", 1.0)
    nt.links.new(vec, wx.inputs[0])

    wy = nt.nodes.new("ShaderNodeTexWave")
    wy.location = (-680, -120)
    wy.bands_direction = "Y"
    set_in(wy, "Scale", 1.0)
    nt.links.new(vec, wy.inputs[0])

    weave = nt.nodes.new("ShaderNodeMath")
    weave.operation = "MULTIPLY_ADD"
    weave.location = (-460, 0)
    nt.links.new(wx.outputs[1], weave.inputs[0])
    weave.inputs[1].default_value = 0.5
    nt.links.new(wy.outputs[1], weave.inputs[2])

    col_out = _add_color_ramp(nt, weave.outputs[0], [(0.0, hex_a), (1.2, hex_b)], loc=(-280, 160))
    if use_obj_var:
        col_out = _add_object_hsv_variation(nt, col_out, val_span=0.08, hue_span=0.018, sat_span=0.06, loc=(-40, 180))
    bmp_out = _add_bump(nt, weave.outputs[0], strength=bump_strength, distance=0.0012, loc=(-60, -220))

    nt.links.new(col_out, get_in(bsdf, "Base Color"))
    nt.links.new(bmp_out, get_in(bsdf, "Normal"))
    return mat


# ---------------------------------------------------------------------------
# Public Entry Point
# ---------------------------------------------------------------------------

def build_materials(tex_dir: Path) -> dict[str, bpy.types.Material]:
    """Construct and return all 50 photorealistic materials required by `spec.REQUIRED_MATERIAL_KEYS`."""
    tex_dir = Path(tex_dir)
    mats: dict[str, bpy.types.Material] = {}

    # 1. Timbers
    mats["oak"] = _build_wood_shader(
        tex_dir,
        "QuarterSawn_Oak",
        "oak_color",
        "oak_rough",
        "oak_normal",
        [(0.12, "#7f5c38"), (0.52, "#a27b50"), (0.90, "#b89164")],
        grain_scale=(1.6, 14.0, 1.6),
        rough_range=(0.34, 0.52),
        coat_weight=0.14,
        coat_rough=0.32,
        val_span=0.06,
    )
    mats["walnut"] = _build_wood_shader(
        tex_dir,
        "Oiled_Walnut",
        "walnut_color",
        None,
        None,
        [(0.10, "#382316"), (0.50, "#543723"), (0.90, "#6c4830")],
        grain_scale=(2.0, 16.0, 2.0),
        rough_range=(0.28, 0.44),
        coat_weight=0.14,
        coat_rough=0.32,
        val_span=0.06,
    )
    mats["bentwood_edge"] = _build_wood_shader(
        tex_dir,
        "Bentwood_Ply_Shell",
        "oak_color",
        "oak_rough",
        None,
        [(0.15, "#8b653d"), (0.55, "#aa8357"), (0.92, "#c0996c")],
        grain_scale=(3.2, 22.0, 3.2),
        rough_range=(0.30, 0.44),
        coat_weight=0.18,
        coat_rough=0.28,
        val_span=0.05,
    )

    # 2. Architectural Stone, Limewash, Felt & Slate
    mats["terrazzo"] = _build_terrazzo(tex_dir)
    mats["plaster"] = _build_plaster()
    mats["acoustic_felt"] = _build_woven_fabric(
        "Acoustic_Wool_Felt", "#1e2221", "#2b302e", roughness=0.95, sheen=0.35, weave_scale=160.0, bump_strength=0.12
    )

    m_slate, nt, bsdf, _ = _new_material("Slate_Backing", "#263833")
    _, _, svec = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-960, 0))
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.location = (-580, 0)
    set_in(ns, "Scale", 22.0)
    set_in(ns, "Detail", 9.0)
    nt.links.new(svec, ns.inputs[0])
    nt.links.new(_add_color_ramp(nt, ns.outputs[0], [(0.15, "#21312c"), (0.85, "#2f443e")], loc=(-300, 140)), get_in(bsdf, "Base Color"))
    nt.links.new(_add_map_range(nt, ns.outputs[0], 0.72, 0.86, loc=(-200, -40)), get_in(bsdf, "Roughness"))
    nt.links.new(_add_bump(nt, ns.outputs[0], strength=0.05, distance=0.002, loc=(-60, -220)), get_in(bsdf, "Normal"))
    mats["slate_backing"] = m_slate

    # 3. Metals
    mats["brass"] = _build_brushed_brass("Naval_Brass", "#c59b57", "#a9803f", 0.18, 0.34, aniso=0.55)
    mats["brass_aged"] = _build_brushed_brass("Aged_Instrument_Brass", "#8f6d39", "#6e5126", 0.26, 0.45, aniso=0.45)

    m_gun, nt, bsdf, _ = _new_material("Gunmetal_Steel", "#2d3538")
    set_in(bsdf, "Base Color", srgb_to_lin("#2d3538"))
    set_in(bsdf, "Metallic", 0.88)
    _, _, gvec = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-920, 0))
    ng = nt.nodes.new("ShaderNodeTexNoise")
    ng.location = (-540, 0)
    set_in(ng, "Scale", 26.0)
    set_in(ng, "Detail", 8.0)
    nt.links.new(gvec, ng.inputs[0])
    nt.links.new(_add_map_range(nt, ng.outputs[0], 0.30, 0.38, loc=(-220, -20)), get_in(bsdf, "Roughness"))
    nt.links.new(_add_bump(nt, ng.outputs[0], strength=0.03, distance=0.0015, loc=(-60, -200)), get_in(bsdf, "Normal"))
    mats["gunmetal"] = m_gun

    m_ci, nt, bsdf, _ = _new_material("Foundry_Cast_Iron", "#222527")
    set_in(bsdf, "Base Color", srgb_to_lin("#222527"))
    set_in(bsdf, "Metallic", 0.82)
    set_in(bsdf, "Roughness", 0.58)
    _, _, cvec = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-940, 0))
    v_ci = nt.nodes.new("ShaderNodeTexVoronoi")
    v_ci.location = (-560, -80)
    set_in(v_ci, "Scale", 145.0)
    nt.links.new(cvec, v_ci.inputs[0])
    nt.links.new(_add_bump(nt, get_out(v_ci, "Distance") or v_ci.outputs[0], strength=0.11, distance=0.002, loc=(-80, -200)), get_in(bsdf, "Normal"))
    mats["cast_iron"] = m_ci

    m_sc, nt, bsdf, _ = _new_material("Braided_Steel_Cable", "#8a9296")
    set_in(bsdf, "Base Color", srgb_to_lin("#8a9296"))
    set_in(bsdf, "Metallic", 0.92)
    set_in(bsdf, "Roughness", 0.28)
    set_in(bsdf, "Anisotropic", 0.65)
    _, _, scvec = _add_coords(nt, scale=(24.0, 24.0, 24.0), mode="Object", loc=(-940, 0))
    wv_sc = nt.nodes.new("ShaderNodeTexWave")
    wv_sc.location = (-540, -60)
    wv_sc.bands_direction = "DIAGONAL"
    set_in(wv_sc, "Scale", 8.0)
    nt.links.new(scvec, wv_sc.inputs[0])
    nt.links.new(_add_bump(nt, wv_sc.outputs[1], strength=0.18, distance=0.002, loc=(-80, -200)), get_in(bsdf, "Normal"))
    mats["steel_cable"] = m_sc

    m_al, _, bsdf, _ = _new_material("Specular_Aluminum_Louver", "#d8dde0")
    set_in(bsdf, "Base Color", srgb_to_lin("#d8dde0"))
    set_in(bsdf, "Metallic", 0.96)
    set_in(bsdf, "Roughness", 0.11)
    set_in(bsdf, "Anisotropic", 0.42)
    mats["aluminum_louver"] = m_al

    m_gf, _, bsdf, _ = _new_material("Gold_Foil_18k", "#e2b64e")
    set_in(bsdf, "Base Color", srgb_to_lin("#e2b64e"))
    set_in(bsdf, "Metallic", 0.98)
    set_in(bsdf, "Roughness", 0.15)
    mats["gold_foil"] = m_gf

    # 4. Six North Chalkboards
    for i in range(1, 7):
        mats[f"board_{i}"] = _build_board(tex_dir, i)

    # 5. Architectural & Optical Glasses
    m_wg, nt, bsdf, out = _new_material("Architectural_Window_Glass", "#eef7f6")
    set_in(bsdf, "Base Color", srgb_to_lin("#eef7f6"))
    set_in(bsdf, "Roughness", 0.015)
    set_in(bsdf, "IOR", 1.52)
    set_in(bsdf, "Metallic", 0.0)
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.95)
    _mix_shadow_transparent(nt, bsdf, out, (1.0, 1.0, 1.0, 1.0), shadow_factor=1.0, include_diffuse_singular=True)
    mats["window_glass"] = m_wg

    m_jade, nt, bsdf, out = _new_material("Dichroic_Jade_Glass", "#3dc7a6")
    set_in(bsdf, "Base Color", (0.78, 0.97, 0.91, 1.0))
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.95)
    set_in(bsdf, "Roughness", 0.014)
    set_in(bsdf, "IOR", 1.58)
    set_in(bsdf, ("Thin Film Thickness",), 540.0)
    set_in(bsdf, ("Thin Film IOR",), 1.42)
    set_in(bsdf, ("Emission Strength",), 0.0)
    _mix_shadow_transparent(nt, bsdf, out, (0.35, 0.85, 0.74, 1.0), shadow_factor=0.72, include_diffuse_singular=True)
    vol_jade = nt.nodes.new("ShaderNodeVolumeAbsorption")
    vol_jade.location = (480, -220)
    set_in(vol_jade, "Color", (0.08, 0.66, 0.54, 1.0))
    set_in(vol_jade, "Density", 4.2)
    vol_sock = get_in(out, "Volume") or out.inputs[1]
    nt.links.new(vol_jade.outputs[0], vol_sock)
    mats["dichroic_jade_glass"] = m_jade

    m_em, nt, bsdf, out = _new_material("Emerald_Blade_Glass", "#1fad7a")
    set_in(bsdf, "Base Color", (0.12, 0.68, 0.48, 1.0))
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.88)
    set_in(bsdf, "Roughness", 0.05)
    set_in(bsdf, "IOR", 1.55)
    set_in(bsdf, ("Thin Film Thickness",), 480.0)
    set_in(bsdf, ("Thin Film IOR",), 1.40)
    set_in(bsdf, ("Emission Color",), (0.06, 0.36, 0.26, 1.0))
    set_in(bsdf, ("Emission Strength",), 0.16)
    _mix_shadow_transparent(nt, bsdf, out, (0.22, 0.78, 0.58, 1.0), shadow_factor=0.72, include_diffuse_singular=True)
    mats["emerald_blade_glass"] = m_em

    m_am, nt, bsdf, out = _new_material("Amber_78_Barrier_Glass", "#eb540d")
    set_in(bsdf, "Base Color", (0.96, 0.34, 0.05, 1.0))
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.88)
    set_in(bsdf, "Roughness", 0.04)
    set_in(bsdf, "IOR", 1.53)
    set_in(bsdf, ("Emission Color",), (0.92, 0.28, 0.03, 1.0))
    set_in(bsdf, ("Emission Strength",), 0.36)
    _mix_shadow_transparent(nt, bsdf, out, (0.96, 0.45, 0.14, 1.0), shadow_factor=0.72, include_diffuse_singular=True)
    mats["amber_78_glass"] = m_am

    m_qz, nt, bsdf, out = _new_material("Fused_Quartz_Stage_Glass", "#edf7fa")
    set_in(bsdf, "Base Color", (0.93, 0.97, 0.98, 1.0))
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.92)
    set_in(bsdf, "Roughness", 0.04)
    set_in(bsdf, "IOR", 1.458)
    _mix_shadow_transparent(nt, bsdf, out, (0.95, 0.98, 0.99, 1.0), shadow_factor=0.80, include_diffuse_singular=True)
    mats["quartz_stage_glass"] = m_qz

    m_sp, nt, bsdf, out = _new_material("Sapphire_Optical_Lens", "#f0f8ff")
    set_in(bsdf, "Base Color", (0.94, 0.97, 1.0, 1.0))
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.96)
    set_in(bsdf, "Roughness", 0.012)
    set_in(bsdf, "IOR", 1.77)
    set_in(bsdf, ("Thin Film Thickness",), 320.0)
    set_in(bsdf, ("Thin Film IOR",), 1.38)
    _mix_shadow_transparent(nt, bsdf, out, (0.97, 0.99, 1.0, 1.0), shadow_factor=0.85, include_diffuse_singular=True)
    mats["sapphire_lens"] = m_sp

    # 6. Emissive Optical Filaments & Lamp Shaders
    m_las, _, bsdf, _ = _new_material("Laser_Cyan_Gold", "#4df2dc")
    set_in(bsdf, "Base Color", (0.30, 0.95, 0.88, 1.0))
    set_in(bsdf, "Roughness", 0.12)
    set_in(bsdf, ("Emission Color",), (0.32, 0.96, 0.86, 1.0))
    set_in(bsdf, ("Emission Strength",), 6.5)
    mats["laser_cyan_gold"] = m_las

    m_cap, _, bsdf, _ = _new_material("Amber_Capillary_Glow", "#ff4705")
    set_in(bsdf, "Base Color", (1.0, 0.28, 0.02, 1.0))
    set_in(bsdf, "Roughness", 0.10)
    set_in(bsdf, ("Emission Color",), (1.0, 0.28, 0.02, 1.0))
    set_in(bsdf, ("Emission Strength",), 1.90)
    mats["amber_capillary_glow"] = m_cap

    m_ndl, _, bsdf, _ = _new_material("Cyan_Needle_Glow", "#14dbf5")
    set_in(bsdf, "Base Color", (0.08, 0.86, 0.96, 1.0))
    set_in(bsdf, "Roughness", 0.10)
    set_in(bsdf, ("Emission Color",), (0.08, 0.86, 0.96, 1.0))
    set_in(bsdf, ("Emission Strength",), 2.6)
    mats["cyan_needle_glow"] = m_ndl

    m_fil, _, bsdf, _ = _new_material("Warm_Tungsten_Filament", "#ffc77a")
    set_in(bsdf, "Base Color", (1.0, 0.78, 0.48, 1.0))
    set_in(bsdf, "Roughness", 0.22)
    set_in(bsdf, ("Emission Color",), (1.0, 0.78, 0.48, 1.0))
    set_in(bsdf, ("Emission Strength",), 0.55)
    mats["lamp_warm_filament"] = m_fil

    m_grn, nt, bsdf, out = _new_material("Emeralite_Cased_Green_Shade", "#12703d")
    set_in(bsdf, "Base Color", (0.07, 0.44, 0.24, 1.0))
    set_in(bsdf, ("Subsurface Weight", "Subsurface"), 0.45)
    set_in(bsdf, "Subsurface Scale", 0.015)
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.42)
    set_in(bsdf, "Roughness", 0.10)
    set_in(bsdf, "IOR", 1.52)
    set_in(bsdf, ("Coat Weight", "Clearcoat"), 0.55)
    set_in(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.06)
    set_in(bsdf, ("Emission Color",), (0.14, 0.52, 0.24, 1.0))
    set_in(bsdf, ("Emission Strength",), 0.65)
    _mix_shadow_transparent(nt, bsdf, out, (0.18, 0.58, 0.32, 1.0), shadow_factor=0.45)
    mats["lamp_green_shade"] = m_grn

    # 7. Upholstery, Bookbinding Leathers, Linens, Porcelain, Tea & Chalk
    mats["upholstery_olive"] = _build_woven_fabric(
        "Upholstery_Olive_Wool", "#4d5947", "#65735e", roughness=0.88, sheen=0.45, weave_scale=95.0, bump_strength=0.10
    )

    m_ox, nt, bsdf, _ = _new_material("Oxblood_Morocco_Leather", "#591d1e")
    set_in(bsdf, ("Coat Weight", "Clearcoat"), 0.16)
    set_in(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.36)
    _, _, oxvec = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-980, 0))
    vox = nt.nodes.new("ShaderNodeTexVoronoi")
    vox.location = (-580, 80)
    set_in(vox, "Scale", 130.0)
    nt.links.new(oxvec, vox.inputs[0])
    nox = nt.nodes.new("ShaderNodeTexNoise")
    nox.location = (-580, -140)
    set_in(nox, "Scale", 9.0)
    nt.links.new(oxvec, nox.inputs[0])
    ox_col = _add_color_ramp(nt, nox.outputs[0], [(0.15, "#451415"), (0.85, "#662223")], loc=(-320, 160))
    ox_col = _add_object_hsv_variation(nt, ox_col, val_span=0.07, loc=(-60, 180))
    nt.links.new(ox_col, get_in(bsdf, "Base Color"))
    nt.links.new(_add_map_range(nt, nox.outputs[0], 0.36, 0.52, loc=(-200, -40)), get_in(bsdf, "Roughness"))
    nt.links.new(_add_bump(nt, get_out(vox, "Distance") or vox.outputs[0], strength=0.06, distance=0.001, loc=(-60, -220)), get_in(bsdf, "Normal"))
    mats["leather_oxblood"] = m_ox

    mats["linen_archival"] = _build_woven_fabric(
        "Archival_Book_Linen", "#bfb69f", "#d6ceb9", roughness=0.86, sheen=0.30, weave_scale=120.0, bump_strength=0.07, use_obj_var=True
    )
    mats["buckram_teal"] = _build_woven_fabric(
        "Library_Teal_Buckram", "#214b46", "#326962", roughness=0.82, sheen=0.28, weave_scale=110.0, bump_strength=0.07, use_obj_var=True
    )

    m_por, _, bsdf, _ = _new_material("Glazed_Bone_Porcelain", "#f6f3eb")
    set_in(bsdf, "Base Color", srgb_to_lin("#f6f3eb"))
    set_in(bsdf, ("Subsurface Weight", "Subsurface"), 0.32)
    set_in(bsdf, "Subsurface Scale", 0.008)
    set_in(bsdf, "Roughness", 0.08)
    set_in(bsdf, "IOR", 1.53)
    set_in(bsdf, ("Coat Weight", "Clearcoat"), 0.60)
    set_in(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.05)
    mats["porcelain"] = m_por

    m_tea, nt, bsdf, out = _new_material("Darjeeling_Tea_Amber", "#8a3309")
    set_in(bsdf, "Base Color", (0.48, 0.16, 0.03, 1.0))
    set_in(bsdf, ("Transmission Weight", "Transmission"), 0.90)
    set_in(bsdf, "Roughness", 0.02)
    set_in(bsdf, "IOR", 1.335)
    _mix_shadow_transparent(nt, bsdf, out, (0.62, 0.26, 0.07, 1.0), shadow_factor=0.65)
    mats["tea_amber"] = m_tea

    for ckey, chex in [("chalk_white", "#f2efe6"), ("chalk_ochre", "#d4874c"), ("chalk_cyan", "#6cc2bd")]:
        mc, nt, bsdf, _ = _new_material(f"Chalk_{ckey}", chex)
        set_in(bsdf, "Base Color", srgb_to_lin(chex))
        set_in(bsdf, "Roughness", 0.94)
        set_in(bsdf, "Diffuse Roughness", 0.65)
        _, _, chv = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-900, 0))
        nch = nt.nodes.new("ShaderNodeTexNoise")
        nch.location = (-520, -80)
        set_in(nch, "Scale", 160.0)
        nt.links.new(chv, nch.inputs[0])
        nt.links.new(_add_bump(nt, nch.outputs[0], strength=0.06, distance=0.001, loc=(-80, -180)), get_in(bsdf, "Normal"))
        mats[ckey] = mc

    # 8. Manuscript, Screens, Handouts, Engraved Plaques & Foliage Gobo
    m_ms, nt, bsdf, _ = _new_material("Manuscript_1859_Spread", "#e8dec3")
    set_in(bsdf, ("Subsurface Weight", "Subsurface"), 0.08)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-940, 0)
    tex_ms = _load_tex_node(nt, tex_dir, "manuscript_1859", non_color=False, loc=(-540, 180), vec_socket=get_out(tc, "UV"))
    n_rag = nt.nodes.new("ShaderNodeTexNoise")
    n_rag.location = (-540, -120)
    set_in(n_rag, "Scale", 110.0)
    set_in(n_rag, "Detail", 8.0)
    nt.links.new(get_out(tc, "Object"), n_rag.inputs[0])
    if tex_ms is not None:
        nt.links.new(tex_ms.outputs[0], get_in(bsdf, "Base Color"))
    else:
        nt.links.new(_add_color_ramp(nt, n_rag.outputs[0], [(0.15, "#dfd3b4"), (0.85, "#efe6ce")], loc=(-260, 160)), get_in(bsdf, "Base Color"))
    nt.links.new(_add_map_range(nt, n_rag.outputs[0], 0.78, 0.90, loc=(-200, -40)), get_in(bsdf, "Roughness"))
    nt.links.new(_add_bump(nt, n_rag.outputs[0], strength=0.03, distance=0.001, loc=(-60, -220)), get_in(bsdf, "Normal"))
    mats["manuscript_1859"] = m_ms

    m_term, nt, bsdf, _ = _new_material("Terminal_Lean_Display", "#101e1b")
    set_in(bsdf, "Roughness", 0.09)
    set_in(bsdf, ("Coat Weight", "Clearcoat"), 0.50)
    set_in(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.06)
    set_in(bsdf, ("Emission Strength",), 1.65)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-880, 0)
    tex_term = _load_tex_node(nt, tex_dir, "terminal_lean", non_color=False, loc=(-500, 120), vec_socket=get_out(tc, "UV"))
    if tex_term is not None:
        nt.links.new(tex_term.outputs[0], get_in(bsdf, "Base Color"))
        nt.links.new(tex_term.outputs[0], get_in(bsdf, ("Emission Color",)))
    else:
        set_in(bsdf, "Base Color", srgb_to_lin("#122420"))
        set_in(bsdf, ("Emission Color",), srgb_to_lin("#24594e"))
    mats["terminal_lean"] = m_term

    m_proj, nt, bsdf, _ = _new_material("East_Optical_Projection", "#dcd8cc")
    set_in(bsdf, "Roughness", 0.48)
    set_in(bsdf, ("Sheen Weight", "Sheen"), 0.18)
    set_in(bsdf, ("Emission Strength",), 0.55)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-880, 0)
    tex_proj = _load_tex_node(nt, tex_dir, "east_projection", non_color=False, loc=(-500, 120), vec_socket=get_out(tc, "UV"))
    if tex_proj is not None:
        nt.links.new(tex_proj.outputs[0], get_in(bsdf, "Base Color"))
        nt.links.new(tex_proj.outputs[0], get_in(bsdf, ("Emission Color",)))
    else:
        set_in(bsdf, "Base Color", srgb_to_lin("#e0dcd0"))
        set_in(bsdf, ("Emission Color",), srgb_to_lin("#d6d0c0"))
    mats["east_projection"] = m_proj

    m_ho, nt, bsdf, _ = _new_material("Handout_Cotton_Paper", "#efead9")
    set_in(bsdf, "Roughness", 0.84)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-880, 0)
    tex_ho = _load_tex_node(nt, tex_dir, "handout_sheet", non_color=False, loc=(-500, 120), vec_socket=get_out(tc, "UV"))
    if tex_ho is not None:
        nt.links.new(tex_ho.outputs[0], get_in(bsdf, "Base Color"))
    else:
        set_in(bsdf, "Base Color", srgb_to_lin("#efead9"))
    mats["handout_paper"] = m_ho

    for pkey in ["plaque_n40", "plaque_left", "plaque_center", "plaque_right", "plaque_door"]:
        mats[pkey] = _build_plaque(tex_dir, f"Engraved_{pkey}", pkey)

    m_fol, nt, bsdf, out = _new_material("Exterior_Foliage_Gobo", "#3e592d")
    set_in(bsdf, ("Subsurface Weight", "Subsurface"), 0.38)
    set_in(bsdf, "Roughness", 0.52)
    _, _, fvec = _add_coords(nt, scale=(1.0, 1.0, 1.0), mode="Object", loc=(-1000, 0))
    n_leaf = nt.nodes.new("ShaderNodeTexNoise")
    n_leaf.location = (-600, 60)
    set_in(n_leaf, "Scale", 5.8)
    set_in(n_leaf, "Detail", 7.0)
    nt.links.new(fvec, n_leaf.inputs[0])
    nt.links.new(_add_color_ramp(nt, n_leaf.outputs[0], [(0.2, "#2f4722"), (0.8, "#526e38")], loc=(-300, 160)), get_in(bsdf, "Base Color"))

    # Crisp procedural dappled leaf cutout mask so exterior leaf clusters cast organic gobo rays
    alpha_mask = _add_color_ramp(nt, n_leaf.outputs[0], [(0.43, "#000000"), (0.49, "#ffffff")], loc=(-240, -140))
    tr_fol = nt.nodes.new("ShaderNodeBsdfTransparent")
    tr_fol.location = (240, -220)
    mix_fol = nt.nodes.new("ShaderNodeMixShader")
    mix_fol.location = (480, 20)
    nt.links.new(alpha_mask, mix_fol.inputs[0])
    nt.links.new(tr_fol.outputs[0], mix_fol.inputs[1])
    nt.links.new(bsdf.outputs[0], mix_fol.inputs[2])
    out.location = (700, 20)
    nt.links.new(mix_fol.outputs[0], out.inputs[0])
    mats["foliage_gobo"] = m_fol

    missing = [k for k in spec.REQUIRED_MATERIAL_KEYS if k not in mats]
    if missing:
        raise RuntimeError(f"build_materials missing required keys: {missing}")

    return mats
