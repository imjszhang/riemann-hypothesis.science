"""Watchmaker & observatory-grade kinetic scientific mechanisms for Blender 5.2.1 LTS.

Implements `build_scientific_mechanisms(sc, coll, mats, tex_dir) -> dict` constructing
all 5 data-driven kinetic scientific exhibits from frozen verified datasets inside
`spec.DATA_LEGACY_DIR` and `spec.DATA_RUN_N40_DIR`, complete with bevels, fasteners,
mountings, zero-collision tolerances, and smooth keyframed animations across frames
1..1440 (24 fps).
"""
from __future__ import annotations

import csv
import math
from pathlib import Path
import sys
from typing import Any

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector
import numpy as np

_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

import spec  # noqa: E402


# ---------------------------------------------------------------------------
# Safe Blender 5.2 Shader / F-Curve / Collection Helpers
# ---------------------------------------------------------------------------

def set_socket(node: bpy.types.Node, name: str, val: Any) -> bool:
    """Safely assign a socket value on a Blender 5.2 shader/compositor node."""
    sock = node.inputs.get(name)
    if sock is None:
        return False
    try:
        cur = sock.default_value
        if hasattr(cur, "__len__") and not isinstance(cur, (str, bytes)):
            n = len(cur)
            if isinstance(val, (int, float)):
                sock.default_value = tuple([float(val)] * min(3, n) + ([1.0] if n == 4 else []))
            else:
                seq = list(val)
                if len(seq) == 3 and n == 4:
                    seq.append(1.0)
                sock.default_value = tuple(seq[:n])
        else:
            sock.default_value = val
        return True
    except Exception:
        return False


def _fallback_material(key: str) -> bpy.types.Material:
    """Create a physically plausible Principled BSDF v2 fallback if `mats[key]` is absent."""
    existing = bpy.data.materials.get(f"Fallback_{key}")
    if existing is not None:
        return existing
    m = bpy.data.materials.new(f"Fallback_{key}")
    if m.node_tree is None:
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")

    presets: dict[str, tuple[tuple[float, float, float], float, float, float, float]] = {
        # (base_rgb, metallic, roughness, transmission, emission_strength)
        "brass": ((0.78, 0.58, 0.24), 1.0, 0.24, 0.0, 0.0),
        "brass_aged": ((0.55, 0.41, 0.19), 0.95, 0.36, 0.0, 0.0),
        "gunmetal": ((0.16, 0.18, 0.19), 0.92, 0.32, 0.0, 0.0),
        "cast_iron": ((0.10, 0.11, 0.11), 0.88, 0.48, 0.0, 0.0),
        "steel_cable": ((0.46, 0.48, 0.50), 1.0, 0.26, 0.0, 0.0),
        "walnut": ((0.16, 0.085, 0.045), 0.0, 0.38, 0.0, 0.0),
        "oak": ((0.38, 0.24, 0.12), 0.0, 0.44, 0.0, 0.0),
        "slate_backing": ((0.06, 0.08, 0.075), 0.0, 0.65, 0.0, 0.0),
        "acoustic_felt": ((0.20, 0.21, 0.19), 0.0, 0.92, 0.0, 0.0),
        "dichroic_jade_glass": ((0.16, 0.64, 0.52), 0.05, 0.10, 0.86, 0.08),
        "emerald_blade_glass": ((0.12, 0.58, 0.42), 0.08, 0.12, 0.82, 0.12),
        "amber_78_glass": ((0.88, 0.46, 0.10), 0.0, 0.11, 0.84, 0.16),
        "quartz_stage_glass": ((0.86, 0.93, 0.94), 0.0, 0.06, 0.92, 0.0),
        "sapphire_lens": ((0.76, 0.88, 0.98), 0.0, 0.03, 0.95, 0.0),
        "laser_cyan_gold": ((0.30, 0.96, 0.84), 0.0, 0.15, 0.0, 9.5),
        "amber_capillary_glow": ((1.0, 0.56, 0.14), 0.0, 0.16, 0.35, 6.2),
        "cyan_needle_glow": ((0.18, 0.94, 0.88), 0.0, 0.14, 0.30, 8.4),
        "lamp_warm_filament": ((1.0, 0.76, 0.42), 0.0, 0.20, 0.0, 14.0),
        "lamp_green_shade": ((0.06, 0.32, 0.16), 0.0, 0.18, 0.35, 0.0),
        "leather_oxblood": ((0.22, 0.04, 0.045), 0.0, 0.46, 0.0, 0.0),
        "linen_archival": ((0.62, 0.57, 0.47), 0.0, 0.78, 0.0, 0.0),
        "buckram_teal": ((0.08, 0.23, 0.22), 0.0, 0.68, 0.0, 0.0),
        "gold_foil": ((0.92, 0.72, 0.22), 1.0, 0.18, 0.0, 0.0),
        "chalk_white": ((0.90, 0.89, 0.85), 0.0, 0.92, 0.0, 0.0),
        "chalk_ochre": ((0.82, 0.54, 0.22), 0.0, 0.90, 0.0, 0.0),
        "chalk_cyan": ((0.34, 0.76, 0.74), 0.0, 0.90, 0.0, 0.0),
        "handout_paper": ((0.90, 0.87, 0.78), 0.0, 0.82, 0.0, 0.0),
        "terminal_lean": ((0.10, 0.16, 0.15), 0.0, 0.28, 0.0, 1.35),
    }
    rgb, metal, rough, trans, emit = presets.get(
        key,
        ((0.12, 0.20, 0.17), 0.0, 0.78, 0.0, 0.0) if key.startswith("board_")
        else ((0.64, 0.48, 0.20), 0.92, 0.28, 0.0, 0.0) if key.startswith("plaque_")
        else ((0.5, 0.5, 0.5), 0.0, 0.5, 0.0, 0.0),
    )
    set_socket(bsdf, "Base Color", (*rgb, 1.0))
    set_socket(bsdf, "Metallic", metal)
    set_socket(bsdf, "Roughness", rough)
    set_socket(bsdf, "IOR", 1.52)
    if trans > 0.0:
        set_socket(bsdf, "Transmission Weight", trans)
    if emit > 0.0:
        set_socket(bsdf, "Emission Color", (*rgb, 1.0))
        set_socket(bsdf, "Emission Strength", emit)
    return m


def get_mat(mats: dict[str, bpy.types.Material], key: str) -> bpy.types.Material:
    """Fetch material by key with automatic safe Principled BSDF v2 fallback."""
    m = mats.get(key)
    if m is not None:
        return m
    m = _fallback_material(key)
    mats[key] = m
    return m


def ensure_subcollection(parent: bpy.types.Collection, name: str) -> bpy.types.Collection:
    """Create or retrieve a named child collection linked under `parent`."""
    sub = bpy.data.collections.get(name)
    if sub is None:
        sub = bpy.data.collections.new(name)
    if sub.name not in parent.children:
        parent.children.link(sub)
    return sub


def iter_action_fcurves(action: bpy.types.Action):
    """Yield all F-Curves from a Blender 5.2 slotted Action (or legacy Action)."""
    if action is None:
        return
    if hasattr(action, "fcurves"):
        for fc in action.fcurves:
            yield fc
        return
    if hasattr(action, "layers"):
        for layer in action.layers:
            for strip in getattr(layer, "strips", ()):
                for cbag in getattr(strip, "channelbags", ()):
                    for fc in getattr(cbag, "fcurves", ()):
                        yield fc


def enforce_bezier_auto_clamped(obj: bpy.types.Object) -> None:
    """Ensure every keyframe on `obj` uses smooth BEZIER AUTO_CLAMPED interpolation."""
    ad = getattr(obj, "animation_data", None)
    if ad is None or ad.action is None:
        return
    for fc in iter_action_fcurves(ad.action):
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
            kp.handle_left_type = "AUTO_CLAMPED"
            kp.handle_right_type = "AUTO_CLAMPED"
        fc.update()


# ---------------------------------------------------------------------------
# Pure-BMesh Hard-Surface Mechanical Geometry Factory (Instanced & Beveled)
# ---------------------------------------------------------------------------

class MechBuilder:
    """Fast, context-free BMesh mechanical part builder with automatic mesh caching."""

    def __init__(self, mats: dict[str, bpy.types.Material]):
        self.mats = mats
        self._cache: dict[tuple[Any, ...], bpy.types.Mesh] = {}
        self.created_objects: list[bpy.types.Object] = []

    def mat(self, key: str) -> bpy.types.Material:
        return get_mat(self.mats, key)

    def spawn(
        self,
        name: str,
        mesh: bpy.types.Mesh,
        coll: bpy.types.Collection,
        loc: tuple[float, float, float] = (0.0, 0.0, 0.0),
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        parent: bpy.types.Object | None = None,
    ) -> bpy.types.Object:
        obj = bpy.data.objects.new(name, mesh)
        coll.objects.link(obj)
        if parent is not None:
            obj.parent = parent
        obj.location = loc
        if rot != (0.0, 0.0, 0.0):
            obj.rotation_euler = rot
        self.created_objects.append(obj)
        return obj

    def empty(
        self,
        name: str,
        coll: bpy.types.Collection,
        loc: tuple[float, float, float] = (0.0, 0.0, 0.0),
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        parent: bpy.types.Object | None = None,
    ) -> bpy.types.Object:
        obj = bpy.data.objects.new(name, None)
        obj.empty_display_size = 0.08
        coll.objects.link(obj)
        if parent is not None:
            obj.parent = parent
        obj.location = loc
        if rot != (0.0, 0.0, 0.0):
            obj.rotation_euler = rot
        self.created_objects.append(obj)
        return obj

    def box_mesh(
        self,
        tag: str,
        size: tuple[float, float, float],
        mat_key: str,
        bevel: float | None = None,
        segments: int = 2,
        smooth: bool = False,
    ) -> bpy.types.Mesh:
        sx, sy, sz = (round(float(size[0]), 5), round(float(size[1]), 5), round(float(size[2]), 5))
        min_dim = min(sx, sy, sz)
        bev = round(min(min_dim * 0.16, 0.0045) if bevel is None else min(bevel, min_dim * 0.32), 6)
        cache_key = ("box", sx, sy, sz, mat_key, bev, segments, smooth)
        if cache_key in self._cache:
            return self._cache[cache_key]

        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

        if bev > 0.00015 and segments >= 1:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bev,
                segments=segments,
                profile=0.5,
                affect="EDGES",
            )

        me = bpy.data.meshes.new(f"Me_{tag}")
        bm.to_mesh(me)
        bm.free()

        # Assign box-projected metric UVs so wood/metal grain scales accurately
        uv_layer = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            n = poly.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for li in poly.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                if az >= ax and az >= ay:
                    uv_layer.data[li].uv = (co.x + sx * 0.5, co.y + sy * 0.5)
                elif ay >= ax:
                    uv_layer.data[li].uv = (co.x + sx * 0.5, co.z + sz * 0.5)
                else:
                    uv_layer.data[li].uv = (co.y + sy * 0.5, co.z + sz * 0.5)
            poly.use_smooth = smooth or (bev > 0.0005 and segments >= 2)

        me.materials.append(self.mat(mat_key))
        me.update()
        self._cache[cache_key] = me
        return me

    def box(
        self,
        name: str,
        coll: bpy.types.Collection,
        loc: tuple[float, float, float],
        size: tuple[float, float, float],
        mat_key: str,
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        bevel: float | None = None,
        segments: int = 2,
        parent: bpy.types.Object | None = None,
    ) -> bpy.types.Object:
        me = self.box_mesh(name, size, mat_key, bevel=bevel, segments=segments)
        return self.spawn(name, me, coll, loc=loc, rot=rot, parent=parent)

    def open_frame_mesh(
        self,
        tag: str,
        outer_w: float,
        outer_d: float,
        inner_w: float,
        inner_d: float,
        height: float,
        mat_key: str,
        plane: str = "XY",
        bevel: float = 0.002,
    ) -> bpy.types.Mesh:
        """Build a single manifold picture-frame / open-aperture bezel with beveled edges."""
        key = ("frame", round(outer_w, 5), round(outer_d, 5), round(inner_w, 5), round(inner_d, 5), round(height, 5), mat_key, plane, round(bevel, 5))
        if key in self._cache:
            return self._cache[key]

        ow, od = outer_w * 0.5, outer_d * 0.5
        iw, idp = inner_w * 0.5, inner_d * 0.5
        hz = height * 0.5

        bm = bmesh.new()
        # 8 vertices on bottom ring, 8 vertices on top ring
        ring_2d = [
            (-ow, -od), (ow, -od), (ow, od), (-ow, od),
            (-iw, -idp), (iw, -idp), (iw, idp), (-iw, idp),
        ]
        bot_v = []
        top_v = []
        for u, v in ring_2d:
            if plane == "XY":
                bot_v.append(bm.verts.new((u, v, -hz)))
                top_v.append(bm.verts.new((u, v, +hz)))
            else:  # "XZ" frame facing Y
                bot_v.append(bm.verts.new((u, -hz, v)))
                top_v.append(bm.verts.new((u, +hz, v)))

        for k in range(4):
            kn = (k + 1) % 4
            # Bottom annular quad, top annular quad, outer wall, inner wall
            bm.faces.new((bot_v[k], bot_v[4 + k], bot_v[4 + kn], bot_v[kn]))
            bm.faces.new((top_v[k], top_v[kn], top_v[4 + kn], top_v[4 + k]))
            bm.faces.new((bot_v[k], bot_v[kn], top_v[kn], top_v[k]))
            bm.faces.new((bot_v[4 + k], top_v[4 + k], top_v[4 + kn], bot_v[4 + kn]))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bev = min(bevel, height * 0.28, (outer_w - inner_w) * 0.14, (outer_d - inner_d) * 0.14)
        if bev > 0.00015:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, profile=0.5, affect="EDGES")

        me = bpy.data.meshes.new(f"Me_{tag}")
        bm.to_mesh(me)
        bm.free()
        uv_layer = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices:
                co = me.vertices[me.loops[li].vertex_index].co
                uv_layer.data[li].uv = (co.x + ow, (co.y if plane == "XY" else co.z) + od)
            poly.use_smooth = True
        me.materials.append(self.mat(mat_key))
        me.update()
        self._cache[key] = me
        return me

    def cyl_mesh(
        self,
        tag: str,
        radius: float,
        length: float,
        mat_key: str,
        segments: int = 24,
        axis: str = "Z",
        bevel: float | None = None,
        origin_at_top: bool = False,
    ) -> bpy.types.Mesh:
        r = round(float(radius), 6)
        ln = round(float(length), 6)
        bev = round(min(r * 0.15, ln * 0.12, 0.0025) if bevel is None else bevel, 6)
        key = ("cyl", r, ln, mat_key, segments, axis, bev, origin_at_top)
        if key in self._cache:
            return self._cache[key]

        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=r,
            radius2=r,
            depth=ln,
        )
        if origin_at_top:
            bmesh.ops.translate(bm, vec=(0.0, 0.0, -ln * 0.5), verts=bm.verts)
        if axis == "X":
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "Y"), verts=bm.verts)
        elif axis == "Y":
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "X"), verts=bm.verts)

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bev > 0.00012:
            cap_edges = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.link_faces[0].normal.dot(e.link_faces[1].normal)) < 0.3]
            if cap_edges:
                bmesh.ops.bevel(bm, geom=cap_edges, offset=bev, segments=2, profile=0.5, affect="EDGES")

        me = bpy.data.meshes.new(f"Me_{tag}")
        bm.to_mesh(me)
        bm.free()
        for poly in me.polygons:
            poly.use_smooth = segments >= 12
        me.materials.append(self.mat(mat_key))
        me.update()
        self._cache[key] = me
        return me

    def cyl(
        self,
        name: str,
        coll: bpy.types.Collection,
        loc: tuple[float, float, float],
        radius: float,
        length: float,
        mat_key: str,
        segments: int = 24,
        axis: str = "Z",
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        bevel: float | None = None,
        parent: bpy.types.Object | None = None,
    ) -> bpy.types.Object:
        me = self.cyl_mesh(name, radius, length, mat_key, segments=segments, axis=axis, bevel=bevel)
        return self.spawn(name, me, coll, loc=loc, rot=rot, parent=parent)

    def hex_bolt_mesh(self, m_diam: float = 0.010, mat_key: str = "brass") -> bpy.types.Mesh:
        """3D chamfered hex-head bolt + flange washer pointing along +Z (seat at z=0)."""
        d = round(m_diam, 5)
        key = ("hex_bolt", d, mat_key)
        if key in self._cache:
            return self._cache[key]

        bm = bmesh.new()
        # Washer seat z = 0..0.22d
        w_h = d * 0.22
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=16,
            radius1=d * 1.05, radius2=d * 1.05, depth=w_h,
            matrix=Matrix.Translation((0.0, 0.0, w_h * 0.5)),
        )
        # 6-sided hex head z = w_h..w_h + 0.72d
        h_h = d * 0.72
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=6,
            radius1=d * 0.88, radius2=d * 0.84, depth=h_h,
            matrix=Matrix.Translation((0.0, 0.0, w_h + h_h * 0.5)),
        )
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f"Me_HexBolt_{int(d*1000)}mm")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mat(mat_key))
        me.update()
        self._cache[key] = me
        return me

    def knurled_wheel_mesh(
        self,
        tag: str,
        radius: float,
        thickness: float,
        mat_key: str = "brass",
        ridges: int = 28,
        axis: str = "Z",
    ) -> bpy.types.Mesh:
        """True 3D fluted/knurled cylindrical brass wheel or micrometer drum."""
        r = round(radius, 5)
        t = round(thickness, 5)
        key = ("knurl", r, t, mat_key, ridges, axis)
        if key in self._cache:
            return self._cache[key]

        bm = bmesh.new()
        n = ridges * 2
        ht = t * 0.5
        bot_ring = []
        top_ring = []
        for i in range(n):
            ang = 2.0 * math.pi * i / n
            ri = r if (i % 2 == 0) else r * 0.945
            x, y = ri * math.cos(ang), ri * math.sin(ang)
            bot_ring.append(bm.verts.new((x, y, -ht)))
            top_ring.append(bm.verts.new((x, y, +ht)))
        for i in range(n):
            inext = (i + 1) % n
            bm.faces.new((bot_ring[i], bot_ring[inext], top_ring[inext], top_ring[i]))
        bm.faces.new(list(reversed(bot_ring)))
        bm.faces.new(top_ring)

        if axis == "X":
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "Y"), verts=bm.verts)
        elif axis == "Y":
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "X"), verts=bm.verts)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

        me = bpy.data.meshes.new(f"Me_{tag}")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mat(mat_key))
        me.update()
        self._cache[key] = me
        return me

    def spoked_pulley_mesh(
        self,
        tag: str,
        outer_r: float = 0.0825,
        width: float = 0.022,
        spoke_count: int = 6,
        mat_key: str = "brass",
        axle_axis: str = "Y",
    ) -> bpy.types.Mesh:
        """Lathe-turned grooved naval-brass pulley sheave with 6 spokes & central hub."""
        key = ("pulley", round(outer_r, 5), round(width, 5), spoke_count, mat_key, axle_axis)
        if key in self._cache:
            return self._cache[key]

        bm = bmesh.new()
        segs = 36
        hw = width * 0.5
        r_inner = outer_r * 0.78
        r_groove = outer_r * 0.90
        # 2D cross-section in (r, y_axial) around Y-axle (wheel in X-Z plane)
        prof = [
            (r_inner, -hw * 0.82),
            (outer_r, -hw),
            (outer_r, -hw * 0.42),
            (r_groove, 0.0),
            (outer_r, +hw * 0.42),
            (outer_r, +hw),
            (r_inner, +hw * 0.82),
        ]
        rings = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            ca, sa = math.cos(ang), math.sin(ang)
            ring = [bm.verts.new((rp * ca, yp, rp * sa)) for rp, yp in prof]
            rings.append(ring)
        np_len = len(prof)
        for i in range(segs):
            inext = (i + 1) % segs
            for j in range(np_len):
                jn = (j + 1) % np_len
                bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jn], rings[i][jn]))

        # Turned central hub along Y-axle
        hub_r = outer_r * 0.24
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=20,
            radius1=hub_r, radius2=hub_r, depth=width * 1.28,
            matrix=Matrix.Rotation(math.pi * 0.5, 4, "X"),
        )

        # Spokes connecting hub to outer rim
        spoke_len = r_inner - hub_r * 0.75
        spoke_mid = hub_r * 0.75 + spoke_len * 0.5
        for s in range(spoke_count):
            ang = 2.0 * math.pi * s / spoke_count
            g = bmesh.ops.create_cone(
                bm, cap_ends=True, cap_tris=False, segments=10,
                radius1=outer_r * 0.062, radius2=outer_r * 0.045, depth=spoke_len,
            )
            sv = g["verts"]
            # Default cone is along Z; translate to +Z spoke_mid, then rotate around Y by ang
            bmesh.ops.translate(bm, vec=(0.0, 0.0, spoke_mid), verts=sv)
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(ang, 3, "Y"), verts=sv)

        if axle_axis == "X":
            bmesh.ops.rotate(bm, cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "Z"), verts=bm.verts)

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f"Me_{tag}")
        bm.to_mesh(me)
        bm.free()
        for poly in me.polygons:
            poly.use_smooth = True
        me.materials.append(self.mat(mat_key))
        me.update()
        self._cache[key] = me
        return me

    def textured_quad(
        self,
        name: str,
        coll: bpy.types.Collection,
        loc: tuple[float, float, float],
        width: float,
        height: float,
        mat_key: str,
        facing: str = "-Y",
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        parent: bpy.types.Object | None = None,
    ) -> bpy.types.Object:
        """Create a 1:1 UV-mapped quad with upright, non-mirrored typography for any facing."""
        hw, hh = width * 0.5, height * 0.5
        if facing == "-Y":
            # Viewer at -Y looking +Y: left=-X, right=+X, up=+Z, normal=(0,-1,0)
            verts = [(-hw, 0.0, -hh), (+hw, 0.0, -hh), (+hw, 0.0, +hh), (-hw, 0.0, +hh)]
        elif facing == "+Y":
            # Viewer at +Y looking -Y: left=+X, right=-X, up=+Z, normal=(0,+1,0)
            verts = [(+hw, 0.0, -hh), (-hw, 0.0, -hh), (-hw, 0.0, +hh), (+hw, 0.0, +hh)]
        elif facing == "+Z":
            # Flat horizontal sheet facing +Z (readable from -Y looking +Y/-Z): left=-X, right=+X, top=+Y
            verts = [(-hw, -hh, 0.0), (+hw, -hh, 0.0), (+hw, +hh, 0.0), (-hw, +hh, 0.0)]
        else:  # "-X"
            verts = [(0.0, +hw, -hh), (0.0, -hw, -hh), (0.0, -hw, +hh), (0.0, +hw, +hh)]

        me = bpy.data.meshes.new(f"Me_{name}")
        me.from_pydata(verts, [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new(name="UVMap")
        for idx, pair in enumerate(((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0))):
            uv.data[idx].uv = pair
        me.materials.append(self.mat(mat_key))
        me.update()
        return self.spawn(name, me, coll, loc=loc, rot=rot, parent=parent)


# ---------------------------------------------------------------------------
# Pure-NumPy Bicubic Upsampler & Marching-Squares Contour Extractor
# ---------------------------------------------------------------------------

def _catmull_rom_2x_1d(arr: np.ndarray, axis: int) -> np.ndarray:
    """Upsample `arr` from N to 2*N - 1 along `axis` via C1 cubic Catmull-Rom interpolation."""
    arr = np.moveaxis(arr, axis, 0)
    n = arr.shape[0]
    out_shape = (2 * n - 1,) + arr.shape[1:]
    out = np.empty(out_shape, dtype=np.float64)
    out[0::2] = arr
    # Pad edges linearly (`2*a[0] - a[1]`) so boundary derivatives stay exact
    p = np.empty((n + 2,) + arr.shape[1:], dtype=np.float64)
    p[1:-1] = arr
    p[0] = 2.0 * arr[0] - arr[1]
    p[-1] = 2.0 * arr[-1] - arr[-2]
    # Midpoint Catmull-Rom weights: (-1/16, +9/16, +9/16, -1/16)
    out[1::2] = (-p[0:-3] + 9.0 * p[1:-2] + 9.0 * p[2:-1] - p[3:]) / 16.0
    return np.moveaxis(out, 0, axis)


def upsample_zeta_field_2x(real: np.ndarray, imag: np.ndarray) -> np.ndarray:
    """Bicubically upsample analytic Re(zeta), Im(zeta) (131,49) -> (261,97), then take log1p(|zeta|)."""
    r2 = _catmull_rom_2x_1d(_catmull_rom_2x_1d(real.astype(np.float64), axis=0), axis=1)
    i2 = _catmull_rom_2x_1d(_catmull_rom_2x_1d(imag.astype(np.float64), axis=0), axis=1)
    return np.log1p(np.hypot(r2, i2))


def extract_marching_squares_polylines(
    grid: np.ndarray,
    level: float,
) -> list[list[tuple[float, float]]]:
    """Extract stitched continuous (i_frac, j_frac) isoline polylines via Marching Squares."""
    rows, cols = grid.shape
    v00 = grid[:-1, :-1]
    v10 = grid[1:, :-1]
    v11 = grid[1:, 1:]
    v01 = grid[:-1, 1:]

    case = (
        ((v00 >= level).astype(np.int32) << 0)
        | ((v10 >= level).astype(np.int32) << 1)
        | ((v11 >= level).astype(np.int32) << 2)
        | ((v01 >= level).astype(np.int32) << 3)
    )
    active_i, active_j = np.nonzero((case > 0) & (case < 15))
    if len(active_i) == 0:
        return []

    # Edge table: 0=bottom(v00-v10), 1=right(v10-v11), 2=top(v01-v11), 3=left(v00-v01)
    edge_pairs: dict[int, list[tuple[int, int]]] = {
        1: [(3, 0)], 14: [(3, 0)],
        2: [(0, 1)], 13: [(0, 1)],
        3: [(3, 1)], 12: [(3, 1)],
        4: [(1, 2)], 11: [(1, 2)],
        6: [(0, 2)], 9: [(0, 2)],
        7: [(3, 2)], 8: [(3, 2)],
    }

    def edge_pt(ci: int, cj: int, e: int) -> tuple[float, float]:
        a00, a10, a11, a01 = grid[ci, cj], grid[ci + 1, cj], grid[ci + 1, cj + 1], grid[ci, cj + 1]
        if e == 0:
            denom = a10 - a00
            t = 0.5 if abs(denom) < 1e-12 else np.clip((level - a00) / denom, 0.0, 1.0)
            return (ci + float(t), float(cj))
        if e == 1:
            denom = a11 - a10
            t = 0.5 if abs(denom) < 1e-12 else np.clip((level - a10) / denom, 0.0, 1.0)
            return (float(ci + 1), cj + float(t))
        if e == 2:
            denom = a11 - a01
            t = 0.5 if abs(denom) < 1e-12 else np.clip((level - a01) / denom, 0.0, 1.0)
            return (ci + float(t), float(cj + 1))
        denom = a01 - a00
        t = 0.5 if abs(denom) < 1e-12 else np.clip((level - a00) / denom, 0.0, 1.0)
        return (float(ci), cj + float(t))

    def qkey(pt: tuple[float, float]) -> tuple[int, int]:
        return (int(round(pt[0] * 10000)), int(round(pt[1] * 10000)))

    adj: dict[tuple[int, int], list[tuple[int, int]]] = {}
    coords: dict[tuple[int, int], tuple[float, float]] = {}
    segments: list[tuple[tuple[int, int], tuple[int, int]]] = []

    for ci_np, cj_np in zip(active_i, active_j):
        ci, cj = int(ci_np), int(cj_np)
        c = int(case[ci, cj])
        if c in (5, 10):
            center = 0.25 * (grid[ci, cj] + grid[ci + 1, cj] + grid[ci + 1, cj + 1] + grid[ci, cj + 1])
            if (c == 5 and center >= level) or (c == 10 and center < level):
                pairs = [(3, 2), (0, 1)]
            else:
                pairs = [(3, 0), (1, 2)]
        else:
            pairs = edge_pairs[c]

        for e1, e2 in pairs:
            p1 = edge_pt(ci, cj, e1)
            p2 = edge_pt(ci, cj, e2)
            k1, k2 = qkey(p1), qkey(p2)
            if k1 == k2:
                continue
            coords[k1] = p1
            coords[k2] = p2
            adj.setdefault(k1, []).append(k2)
            adj.setdefault(k2, []).append(k1)
            segments.append((k1, k2))

    visited_edges: set[tuple[tuple[int, int], tuple[int, int]]] = set()
    polylines: list[list[tuple[float, float]]] = []

    def mark_edge(a: tuple[int, int], b: tuple[int, int]) -> None:
        visited_edges.add((a, b) if a <= b else (b, a))

    def is_used(a: tuple[int, int], b: tuple[int, int]) -> bool:
        return ((a, b) if a <= b else (b, a)) in visited_edges

    # Start from degree-1 boundary endpoints first, then closed loops
    ordered_nodes = sorted(adj.keys(), key=lambda k: len(adj[k]))
    for start in ordered_nodes:
        for nxt in adj[start]:
            if is_used(start, nxt):
                continue
            chain = [start, nxt]
            mark_edge(start, nxt)
            cur = nxt
            while True:
                found = None
                for cand in adj.get(cur, ()):
                    if not is_used(cur, cand):
                        found = cand
                        break
                if found is None:
                    break
                mark_edge(cur, found)
                chain.append(found)
                cur = found
            if len(chain) >= 3:
                polylines.append([coords[k] for k in chain])

    return polylines


# ---------------------------------------------------------------------------
# 1. North Wall Counterweighted Double-Hung Chalkboard Rig
# ---------------------------------------------------------------------------

def _build_chalkboard_rig(
    mb: MechBuilder,
    coll: bpy.types.Collection,
) -> dict[str, Any]:
    col_centers = (-4.30, 0.00, +4.30)
    bolt_me = mb.hex_bolt_mesh(0.010, "brass")
    rivet_me = mb.cyl_mesh("BrassRivet", 0.0045, 0.004, "brass", segments=12, axis="Y")

    # 6 Floor-to-Header Gunmetal Box Stanchions (Z = 0.16..5.34, Y = +0.185)
    # Outer stanchions at +-6.435 (width 0.065); inner twin pairs at +-2.186 & +-2.114 (width 0.062)
    # leaving a clean 10mm machined gap bridged by bolted brass H-splice plates (zero overlap!)
    stanchion_specs = [
        ("Stanchion_Col1_L", -6.435, 0.065),
        ("Stanchion_Col1_R", -2.186, 0.062),
        ("Stanchion_Col2_L", -2.114, 0.062),
        ("Stanchion_Col2_R", +2.114, 0.062),
        ("Stanchion_Col3_L", +2.186, 0.062),
        ("Stanchion_Col3_R", +6.435, 0.065),
    ]
    z_bot, z_top = 0.160, 5.340
    stanchion_h = z_top - z_bot
    stanchion_zc = 0.5 * (z_bot + z_top)
    y_stanchion = +0.285  # rear structural web at Y=+0.285; cantilevered side arms embrace Y=+0.185 & Y=+0.105

    for s_name, sx, sw in stanchion_specs:
        # Structural box stanchion column + flanged dais baseplate shoe
        mb.box(s_name, coll, (sx, +0.185, stanchion_zc), (sw, 0.180, stanchion_h), "gunmetal", bevel=0.003)
        mb.box(f"{s_name}_Plinth", coll, (sx, +0.185, 0.171), (sw + 0.044, 0.230, 0.022), "cast_iron", bevel=0.0025)
        for bx in (-sw * 0.5 - 0.011, +sw * 0.5 + 0.011):
            for by in (+0.090, +0.280):
                mb.spawn(f"{s_name}_BaseBolt", bolt_me, coll, loc=(sx + bx, by, 0.182))

        # Cast-brass wall gusset brackets & 4 M10 3D hex bolts into North wall (above Z=1.36 wainscot cap)
        for gz in (1.52, 2.74, 3.96, 5.14):
            mb.box(f"{s_name}_WallFlange", coll, (sx, +0.488, gz), (0.108, 0.016, 0.135), "brass", bevel=0.002)
            mb.box(f"{s_name}_GussetArm", coll, (sx, +0.382, gz), (0.042, 0.215, 0.036), "brass", bevel=0.002)
            mb.box(f"{s_name}_GussetBrace", coll, (sx, +0.382, gz - 0.042), (0.018, 0.205, 0.055), "brass_aged", rot=(0.24, 0.0, 0.0), bevel=0.0015)
            for bx in (-0.036, +0.036):
                for bz in (-0.044, +0.044):
                    mb.spawn(
                        f"{s_name}_WallBolt",
                        bolt_me,
                        coll,
                        loc=(sx + bx, +0.480, gz + bz),
                        rot=(math.pi * 0.5, 0.0, 0.0),
                    )

    # Bolted brass H-splice tie plates bridging the two inner stanchion pairs (-2.150 and +2.150)
    for mx in (-2.150, +2.150):
        for tz in (0.95, 2.39, 3.88, 5.12):
            mb.box(f"Stanchion_Splice_{mx:+.2f}_{tz:.2f}", coll, (mx, +0.092, tz), (0.118, 0.010, 0.072), "brass", bevel=0.0015)
            for dx in (-0.036, +0.036):
                mb.spawn("Splice_Bolt", bolt_me, coll, loc=(mx + dx, +0.087, tz), rot=(math.pi * 0.5, 0.0, 0.0))

    # Top Gunmetal Header Cross-Beams (Z = 5.32 m) across all 3 bays
    mb.box("Header_CrossBeam_Main", coll, (0.0, +0.185, 5.320), (13.06, 0.210, 0.095), "gunmetal", bevel=0.0035)
    mb.box("Header_CrossBeam_FrontTrim", coll, (0.0, +0.082, 5.320), (13.08, 0.014, 0.058), "brass", bevel=0.002)

    # Two Staggered Vertical Brass T-Slot Track Planes (Y_rear = +0.185, Y_front = +0.105)
    track_planes = ((0, +0.185, 3.88, "Rear"), (1, +0.105, 2.39, "Front"))
    boards_out: dict[str, bpy.types.Object] = {}
    pulleys_out: list[bpy.types.Object] = []
    weights_out: list[bpy.types.Object] = []

    sheave_me = mb.spoked_pulley_mesh("NavalBrassSheave", outer_r=0.0825, width=0.022, spoke_count=6, mat_key="brass", axle_axis="Y")
    cable_unit_me = mb.cyl_mesh("SteelCableUnit", radius=0.00225, length=1.0, mat_key="steel_cable", segments=10, axis="Z", bevel=0.0, origin_at_top=True)
    knurl_clamp_me = mb.knurled_wheel_mesh("ChalkTrayThumb", radius=0.013, thickness=0.010, mat_key="brass", ridges=20, axis="Y")

    # Pre-build semicircular top cable wrap mesh (radius 0.0825m in X-Z plane)
    wrap_bm = bmesh.new()
    w_segs = 18
    r_c = 0.0825
    r_wire = 0.00225
    w_rings = []
    for i in range(w_segs + 1):
        ang = math.pi * i / w_segs  # 0 (right +X) to pi (left -X) over top +Z
        cx, cz = r_c * math.cos(ang), r_c * math.sin(ang)
        tx, tz = -math.sin(ang), math.cos(ang)
        nx, nz = math.cos(ang), math.sin(ang)
        ring = []
        for j in range(8):
            phi = 2.0 * math.pi * j / 8
            cp, sp = math.cos(phi), math.sin(phi)
            ring.append(wrap_bm.verts.new((cx + r_wire * cp * nx, r_wire * sp, cz + r_wire * cp * nz)))
        w_rings.append(ring)
    for i in range(w_segs):
        for j in range(8):
            jn = (j + 1) % 8
            wrap_bm.faces.new((w_rings[i][j], w_rings[i + 1][j], w_rings[i + 1][jn], w_rings[i][jn]))
    bmesh.ops.recalc_face_normals(wrap_bm, faces=wrap_bm.faces)
    wrap_me = bpy.data.meshes.new("Me_CableTopWrap")
    wrap_bm.to_mesh(wrap_me)
    wrap_bm.free()
    for p in wrap_me.polygons:
        p.use_smooth = True
    wrap_me.materials.append(mb.mat("steel_cable"))
    wrap_me.update()

    # Record per-board kinematic assemblies for keyframing
    kinematic_sets: dict[int, dict[str, Any]] = {}

    for row_idx, y_plane, z_rest, plane_tag in track_planes:
        for col_idx, xc in enumerate(col_centers):
            board_num = row_idx * 3 + col_idx + 1
            b_name = f"Board_{board_num}"

            # Vertical Brass T-Slot Guide Tracks at xc +- 2.072 along Z = 0.86..5.24
            for side_s, side_tag in ((-1.0, "L"), (+1.0, "R")):
                tx = xc + side_s * 2.072
                mb.box(f"TSlotTrack_{b_name}_{side_tag}", coll, (tx, y_plane, 3.05), (0.022, 0.028, 4.38), "brass", bevel=0.0018)
                # Cushioned brass end-stops at top & bottom of T-slot track
                mb.box(f"TrackStop_Bot_{b_name}_{side_tag}", coll, (tx, y_plane, 0.86), (0.032, 0.036, 0.024), "brass_aged", bevel=0.002)
                mb.box(f"TrackStop_Top_{b_name}_{side_tag}", coll, (tx, y_plane, 5.24), (0.032, 0.036, 0.024), "brass_aged", bevel=0.002)

            # Parent empty for entire moving chalkboard assembly
            b_root = mb.empty(f"{b_name}_Assembly", coll, loc=(xc, y_plane, z_rest))
            boards_out[b_name] = b_root

            # 1:1 Slate face (`4.08 x 1.397 m`) facing -Y at local y = -0.013, backed by `slate_backing` core
            slate_obj = mb.textured_quad(
                b_name,
                coll,
                loc=(0.0, -0.013, 0.0),
                width=4.080,
                height=1.397,
                mat_key=f"board_{board_num}",
                facing="-Y",
                parent=b_root,
            )
            slate_obj["station"] = board_num - 1
            mb.box(f"{b_name}_Backing", coll, (0.0, +0.002, 0.0), (4.084, 0.024, 1.400), "slate_backing", bevel=0.0015, parent=b_root)

            # Beveled Gunmetal Perimeter Channels (4.128 x 1.445 m outer)
            fw = 4.128
            fh = 1.445
            bar_w = 0.028
            bar_d = 0.038
            mb.box(f"{b_name}_FrameTop", coll, (0.0, -0.002, +fh * 0.5 - bar_w * 0.5), (fw, bar_d, bar_w), "gunmetal", bevel=0.0025, parent=b_root)
            mb.box(f"{b_name}_FrameBot", coll, (0.0, -0.002, -fh * 0.5 + bar_w * 0.5), (fw, bar_d, bar_w), "gunmetal", bevel=0.0025, parent=b_root)
            mb.box(f"{b_name}_FrameL", coll, (-fw * 0.5 + bar_w * 0.5, -0.002, 0.0), (bar_w, bar_d, fh - 2 * bar_w), "gunmetal", bevel=0.0025, parent=b_root)
            mb.box(f"{b_name}_FrameR", coll, (+fw * 0.5 - bar_w * 0.5, -0.002, 0.0), (bar_w, bar_d, fh - 2 * bar_w), "gunmetal", bevel=0.0025, parent=b_root)

            # 4 Brass Corner Mortise Plates with 5 3D dome rivets each + Brass T-slot guide shoes
            for sx_s in (-1.0, +1.0):
                for sz_s in (-1.0, +1.0):
                    cx_l = sx_s * (fw * 0.5 - 0.052)
                    cz_l = sz_s * (fh * 0.5 - 0.052)
                    mb.box(f"{b_name}_CornerH", coll, (cx_l, -0.022, sz_s * (fh * 0.5 - 0.015)), (0.104, 0.004, 0.030), "brass", bevel=0.0008, parent=b_root)
                    mb.box(f"{b_name}_CornerV", coll, (sx_s * (fw * 0.5 - 0.015), -0.022, cz_l), (0.030, 0.004, 0.104), "brass", bevel=0.0008, parent=b_root)
                    for r_off in (-0.034, 0.0, +0.034):
                        mb.spawn(f"{b_name}_RivetH", rivet_me, coll, loc=(cx_l + r_off, -0.025, sz_s * (fh * 0.5 - 0.015)), parent=b_root)
                    for r_off in (-0.034, +0.034):
                        mb.spawn(f"{b_name}_RivetV", rivet_me, coll, loc=(sx_s * (fw * 0.5 - 0.015), -0.025, cz_l + r_off), parent=b_root)
                    # Brass T-slot guide shoe engaging the vertical Brass T-Slot Track
                    mb.box(f"{b_name}_GuideShoe", coll, (sx_s * 2.068, 0.0, sz_s * 0.58), (0.016, 0.024, 0.095), "brass", bevel=0.0015, parent=b_root)

            # Lower Boards (`Board_4, Board_5, Board_6`): Extruded Gunmetal Chalk Trough, 4 Knurled Brass C-Clamps, Chalks & Erasers
            if row_idx == 1:
                # World Y = +0.025 when board plane is Y = +0.105 -> local y = -0.080, local z = -0.740
                mb.box(f"{b_name}_ChalkTroughBed", coll, (0.0, -0.064, -0.742), (4.06, 0.098, 0.012), "gunmetal", bevel=0.002, parent=b_root)
                mb.box(f"{b_name}_ChalkTroughLip", coll, (0.0, -0.110, -0.730), (4.06, 0.012, 0.034), "gunmetal", bevel=0.002, parent=b_root)
                mb.box(f"{b_name}_ChalkTroughLipTrim", coll, (0.0, -0.114, -0.713), (4.06, 0.016, 0.007), "brass", bevel=0.0015, parent=b_root)

                # 4 Knurled Brass Thumb-Screw C-Clamps securing trough to bottom channel
                for cl_x in (-1.52, -0.51, +0.51, +1.52):
                    mb.box(f"{b_name}_CClampBack", coll, (cl_x, -0.018, -0.734), (0.024, 0.044, 0.040), "brass", bevel=0.002, parent=b_root)
                    mb.cyl(f"{b_name}_CClampScrew", coll, (cl_x, -0.042, -0.748), 0.0045, 0.026, "brass", segments=12, axis="Y", parent=b_root)
                    mb.spawn(f"{b_name}_CClampKnob", knurl_clamp_me, coll, loc=(cl_x, -0.056, -0.748), parent=b_root)

                # Cylindrical chalk sticks (chalk_white, chalk_ochre, chalk_cyan) resting flush on trough floor (z_floor = -0.736)
                chalk_specs = [
                    (-1.38, -0.068, "chalk_white", 0.084, 0.04),
                    (-1.26, -0.076, "chalk_white", 0.076, -0.09),
                    (-0.22, -0.072, "chalk_ochre", 0.082, 0.07),
                    (-0.11, -0.064, "chalk_cyan", 0.079, -0.05),
                    (+0.86, -0.070, "chalk_white", 0.085, 0.03),
                    (+0.98, -0.078, "chalk_cyan", 0.072, 0.11),
                    (+1.10, -0.066, "chalk_ochre", 0.080, -0.06),
                ]
                for idx_c, (ck_x, ck_y, ck_mat, ck_len, ck_yaw) in enumerate(chalk_specs):
                    mb.cyl(
                        f"{b_name}_Chalk_{idx_c}",
                        coll,
                        loc=(ck_x, ck_y, -0.7305),
                        radius=0.0055,
                        length=ck_len,
                        mat_key=ck_mat,
                        segments=14,
                        axis="X",
                        rot=(0.0, 0.0, ck_yaw),
                        parent=b_root,
                    )

                # Laminated Walnut & Acoustic-Felt Chalkboard Erasers resting flush at z = -0.736
                for er_idx, (er_x, er_yaw) in enumerate(((-0.84, 0.05), (+1.40, -0.07))):
                    er_root = mb.empty(f"{b_name}_Eraser_{er_idx}", coll, loc=(er_x, -0.068, -0.736), rot=(0.0, 0.0, er_yaw), parent=b_root)
                    mb.box(f"{b_name}_EraserFelt", coll, (0.0, 0.0, 0.011), (0.156, 0.052, 0.022), "acoustic_felt", bevel=0.002, parent=er_root)
                    mb.box(f"{b_name}_EraserWalnut", coll, (0.0, 0.0, 0.029), (0.160, 0.054, 0.015), "walnut", bevel=0.003, parent=er_root)
                    mb.box(f"{b_name}_EraserInlay", coll, (0.0, 0.0, 0.022), (0.158, 0.053, 0.003), "brass", bevel=0.0005, parent=er_root)

            # Overhead 6-Spoke Pulley Sheaves (Z = 5.10 m), Cables, Counterweights & Slotted Safety Cages
            # Outer columns put outer counterweight at xc +- 2.135; inner columns at xc +- 2.114 (zero collision!)
            b_pulleys = []
            b_weights = []
            b_board_cables = []
            b_weight_cables = []
            z_pulley = 5.100
            r_sheave = 0.0825
            z_wt_rest = 2.950 if row_idx == 0 else 3.620

            for side_s, side_tag in ((-1.0, "L"), (+1.0, "R")):
                is_outer = (col_idx == 0 and side_s < 0) or (col_idx == 2 and side_s > 0)
                x_wt = xc + side_s * (2.135 if is_outer else 2.114)
                x_sheave = x_wt - side_s * r_sheave
                x_lug = x_sheave - side_s * r_sheave
                lug_x_local = x_lug - xc

                # Board top forged brass clevis lug (local z = +0.734 -> top eye at z_board + 0.748)
                mb.box(f"{b_name}_ClevisBase_{side_tag}", coll, (lug_x_local, 0.0, +0.728), (0.034, 0.028, 0.016), "brass", bevel=0.002, parent=b_root)
                mb.cyl(f"{b_name}_ClevisEye_{side_tag}", coll, (lug_x_local, 0.0, +0.744), 0.009, 0.012, "brass", segments=14, axis="Y", parent=b_root)

                # Overhead Forged Gunmetal Pillow-Block Yoke bolted under Z=5.32 header cross-beam
                mb.box(f"PulleyYokeTop_{b_name}_{side_tag}", coll, (x_sheave, y_plane, 5.258), (0.082, 0.064, 0.028), "gunmetal", bevel=0.0025)
                for dy_cheek in (-0.022, +0.022):
                    mb.box(f"PulleyYokeCheek_{b_name}_{side_tag}", coll, (x_sheave, y_plane + dy_cheek, 5.172), (0.044, 0.010, 0.165), "gunmetal", bevel=0.002)
                # Axle & Brass Cotter Pin
                mb.cyl(f"PulleyAxle_{b_name}_{side_tag}", coll, (x_sheave, y_plane, z_pulley), 0.0085, 0.062, "gunmetal", segments=14, axis="Y")
                mb.cyl(f"PulleyCotter_{b_name}_{side_tag}", coll, (x_sheave, y_plane - 0.029, z_pulley), 0.0025, 0.024, "brass", segments=8, axis="Z")

                # 6-Spoke Naval Brass Pulley Sheave
                pulley_obj = mb.spawn(f"Pulley_{b_name}_{side_tag}", sheave_me, coll, loc=(x_sheave, y_plane, z_pulley))
                pulleys_out.append(pulley_obj)
                b_pulleys.append((pulley_obj, side_s))

                # Top 180-deg cable wrap over grooved pulley rim
                mb.spawn(f"CableWrap_{b_name}_{side_tag}", wrap_me, coll, loc=(x_sheave, y_plane, z_pulley))

                # Inboard vertical cable (origin at Z=5.100, scaled in Z to z_board + 0.744)
                c_in = mb.spawn(f"CableIn_{b_name}_{side_tag}", cable_unit_me, coll, loc=(x_lug, y_plane, z_pulley))
                c_in.scale.z = z_pulley - (z_rest + 0.744)
                b_board_cables.append(c_in)

                # Slotted Cylindrical Counterweight Safety Cage (Z = 2.05..4.72, D = 62mm)
                cage_zc = 3.385
                cage_h = 2.670
                for bar_i in range(5):
                    # Leave front-inboard slot open for the sliding brass vernier pointer!
                    ang = math.radians(-110.0 + bar_i * 55.0) if side_s > 0 else math.radians(-70.0 - bar_i * 55.0)
                    bx = x_wt + 0.030 * math.cos(ang)
                    by = y_plane + 0.030 * math.sin(ang)
                    mb.cyl(f"SafetyCageBar_{b_name}_{side_tag}_{bar_i}", coll, (bx, by, cage_zc), 0.0028, cage_h, "gunmetal", segments=8, axis="Z", bevel=0.0)
                for ring_z in (2.05, 2.94, 3.83, 4.72):
                    mb.cyl(f"SafetyCageCollar_{b_name}_{side_tag}", coll, (x_wt, y_plane, ring_z), 0.033, 0.016, "brass_aged", segments=20, axis="Z")
                # Vertical engraved brass vernier height scale strip beside the cage slot
                mb.box(f"VernierScale_{b_name}_{side_tag}", coll, (x_wt - side_s * 0.034, y_plane - 0.014, cage_zc), (0.008, 0.003, cage_h - 0.06), "brass", bevel=0.0005)

                # Cast-Iron Cylindrical Counterweight (D=52mm x 0.48m) + Brass Turnbuckle Eye + Sliding Vernier Pointer
                wt_root = mb.empty(f"Counterweight_{b_name}_{side_tag}", coll, loc=(x_wt, y_plane, z_wt_rest))
                mb.cyl(f"WeightBody_{b_name}_{side_tag}", coll, (0.0, 0.0, 0.0), 0.026, 0.480, "cast_iron", segments=22, axis="Z", bevel=0.003, parent=wt_root)
                for gr_z in (-0.16, 0.0, +0.16):
                    mb.cyl(f"WeightBand_{b_name}_{side_tag}", coll, (0.0, 0.0, gr_z), 0.0268, 0.012, "brass_aged", segments=22, axis="Z", parent=wt_root)
                mb.cyl(f"Turnbuckle_{b_name}_{side_tag}", coll, (0.0, 0.0, +0.262), 0.008, 0.044, "brass", segments=12, axis="Z", parent=wt_root)
                mb.cyl(f"TurnbuckleEye_{b_name}_{side_tag}", coll, (0.0, 0.0, +0.290), 0.010, 0.008, "brass", segments=14, axis="Y", parent=wt_root)
                # Sliding brass vernier pointer protruding through cage slot toward vernier scale
                mb.box(f"VernierPointer_{b_name}_{side_tag}", coll, (-side_s * 0.028, -0.014, +0.180), (0.024, 0.005, 0.012), "brass", bevel=0.001, parent=wt_root)

                weights_out.append(wt_root)
                b_weights.append(wt_root)

                # Outboard vertical cable (origin at Z=5.100, scaled in Z to z_wt + 0.290)
                c_out = mb.spawn(f"CableOut_{b_name}_{side_tag}", cable_unit_me, coll, loc=(x_wt, y_plane, z_pulley))
                c_out.scale.z = z_pulley - (z_wt_rest + 0.290)
                b_weight_cables.append(c_out)

            kinematic_sets[board_num] = {
                "board": b_root,
                "z_wt_base": z_wt_rest,
                "pulleys": b_pulleys,
                "weights": b_weights,
                "board_cables": b_board_cables,
                "weight_cables": b_weight_cables,
                "z_pulley": z_pulley,
            }

    # Keyframe Mechanical Counterbalance Animations (BEZIER AUTO_CLAMPED)
    def animate_board_trim(board_num: int, z_start: float, z_end: float, f_start: int, f_end: int, z_nom: float) -> None:
        ks = kinematic_sets[board_num]
        b_obj = ks["board"]
        z_wt0 = ks["z_wt_base"]
        zp = ks["z_pulley"]
        r_s = 0.0825

        keyframes = [(1, z_start), (f_start, z_start), (f_end, z_end), (spec.TOTAL_FRAMES, z_end)]
        for frame, zb in keyframes:
            dz = zb - z_nom
            z_wt = z_wt0 - dz

            b_obj.location.z = zb
            b_obj.keyframe_insert(data_path="location", index=2, frame=frame)

            for wt in ks["weights"]:
                wt.location.z = z_wt
                wt.keyframe_insert(data_path="location", index=2, frame=frame)

            for cin in ks["board_cables"]:
                cin.scale.z = zp - (zb + 0.744)
                cin.keyframe_insert(data_path="scale", index=2, frame=frame)

            for cout in ks["weight_cables"]:
                cout.scale.z = zp - (z_wt + 0.290)
                cout.keyframe_insert(data_path="scale", index=2, frame=frame)

            # Rotating around +Y moves top (+Z) toward +X: when board rises (+dz), cable runs outboard (+side_s * X)
            for p_obj, side_s in ks["pulleys"]:
                p_obj.rotation_euler.y = side_s * (dz / r_s)
                p_obj.keyframe_insert(data_path="rotation_euler", index=1, frame=frame)

        enforce_bezier_auto_clamped(b_obj)
        for wt in ks["weights"]:
            enforce_bezier_auto_clamped(wt)
        for cin in ks["board_cables"]:
            enforce_bezier_auto_clamped(cin)
        for cout in ks["weight_cables"]:
            enforce_bezier_auto_clamped(cout)
        for p_obj, _ in ks["pulleys"]:
            enforce_bezier_auto_clamped(p_obj)

    # Column 1 (x_c = -4.30): Board_1 (3.82 -> 3.91) & Board_4 (2.45 -> 2.36) across frames 140..440
    animate_board_trim(1, 3.820, 3.910, 140, 440, 3.880)
    animate_board_trim(4, 2.450, 2.360, 140, 440, 2.390)
    # Column 2 (x_c = 0.00): Board_2 & Board_5 subtle +-0.05m trim across frames 560..800
    animate_board_trim(2, 3.855, 3.905, 560, 800, 3.880)
    animate_board_trim(5, 2.415, 2.365, 560, 800, 2.390)

    return {
        "boards": boards_out,
        "pulley_count": len(pulleys_out),
        "counterweight_count": len(weights_out),
    }


# ---------------------------------------------------------------------------
# 2. Left Lectern — Harmonic Prime-Wave Interferometer & 100-Zero Resonator
# ---------------------------------------------------------------------------

def _build_left_resonator(
    mb: MechBuilder,
    coll: bpy.types.Collection,
) -> dict[str, Any]:
    zeros_path = spec.DATA_LEGACY_DIR / "results" / "zeros.csv"
    with zeros_path.open("r", encoding="utf-8") as fh:
        rows = list(csv.DictReader(fh))

    heights = [float(r["height"]) for r in rows]
    gamma_1, gamma_100 = heights[0], heights[-1]

    xc, yc, z_bench = -3.42, -1.48, 1.188
    bolt_m8 = mb.hex_bolt_mesh(0.008, "brass")
    foot_knurl = mb.knurled_wheel_mesh("ResonatorFootKnurl", 0.024, 0.014, "brass", ridges=26, axis="Z")

    # 4 Knurled Brass Micrometer Leveling Feet resting flush on Z = 1.188
    for dx in (-1.14, +1.14):
        for dy in (-0.18, +0.18):
            fx, fy = xc + dx, yc + dy
            mb.cyl("ResFootPad", coll, (fx, fy, z_bench + 0.004), 0.028, 0.008, "brass_aged", segments=20, axis="Z")
            mb.spawn("ResFootKnurl", foot_knurl, coll, loc=(fx, fy, z_bench + 0.015))
            mb.cyl("ResFootStem", coll, (fx, fy, z_bench + 0.026), 0.012, 0.012, "brass", segments=14, axis="Z")

    # Step-Milled Walnut & Cast-Iron Optical Bed (2.52 x 0.46 x 0.065 m)
    mb.box("Resonator_WalnutBed", coll, (xc, yc, 1.230), (2.52, 0.46, 0.036), "walnut", bevel=0.0035)
    mb.box("Resonator_CastIronBed", coll, (xc, yc, 1.263), (2.46, 0.38, 0.030), "cast_iron", bevel=0.0025)
    mb.box("Resonator_CombSpine", coll, (xc, yc, 1.298), (2.22, 0.064, 0.040), "gunmetal", bevel=0.0025)
    mb.box("Resonator_BrassScaleStrip", coll, (xc, yc - 0.036, 1.312), (2.16, 0.010, 0.012), "brass", bevel=0.001)

    # Front Machined Brass Calibration Vernier Badge (`build_architecture` mounts `plaque_left` on the oak lectern edge)
    plq_root = mb.empty("Resonator_CalibBadgeMount", coll, loc=(xc, yc - 0.233, 1.232), rot=(math.radians(28.0), 0.0, 0.0))
    mb.box("Resonator_CalibBadgePlate", coll, (0.0, +0.002, 0.0), (0.24, 0.006, 0.032), "brass", bevel=0.0012, parent=plq_root)
    mb.box("Resonator_CalibBadgeInlay", coll, (0.0, -0.001, 0.0), (0.20, 0.002, 0.004), "gold_foil", bevel=0.0004, parent=plq_root)

    # Pillow-Block End Bearings (X = -4.59 & X = -2.25) with Hex Cap Bolts
    for side_tag, px in (("West", -4.59), ("East", -2.25)):
        mb.box(f"Resonator_PillowBase_{side_tag}", coll, (px, yc, 1.300), (0.072, 0.240, 0.044), "gunmetal", bevel=0.003)
        mb.box(f"Resonator_PillowYoke_{side_tag}", coll, (px, yc, 1.392), (0.056, 0.175, 0.145), "gunmetal", bevel=0.003)
        mb.box(f"Resonator_BearingCap_{side_tag}", coll, (px, yc, 1.468), (0.058, 0.165, 0.020), "brass", bevel=0.002)
        for by in (-0.10, -0.06, +0.06, +0.10):
            mb.spawn(f"ResPillowBolt_{side_tag}", bolt_m8, coll, loc=(px, yc + by, 1.322))
        for by in (-0.055, +0.055):
            mb.spawn(f"ResCapBolt_{side_tag}", bolt_m8, coll, loc=(px, yc + by, 1.478))

    # Twin Ground Brass Guide Rails (D=18mm x 2.34m, Z=1.435, Y=-1.48 +- 0.055)
    for rail_tag, dy in (("Front", -0.055), ("Rear", +0.055)):
        mb.cyl(f"Resonator_GuideRail_{rail_tag}", coll, (xc, yc + dy, 1.435), 0.009, 2.36, "brass", segments=20, axis="X")

    # ACME Trapezoidal Lead-Screw (D=14mm x 2.40m at Z=1.385, positioned at Y = yc - 0.055 under front camera-facing rail
    # so it turns in full view of the Beat-2 camera with zero intersection against the 100 central glass blades!)
    y_screw, z_screw = yc - 0.055, 1.385
    screw_root = mb.empty("Resonator_ACME_LeadScrew", coll, loc=(xc, y_screw, z_screw))
    # Build single multi-collar threaded ACME shaft mesh so spinning catches travelling specular highlights
    s_bm = bmesh.new()
    bmesh.ops.create_cone(
        s_bm, cap_ends=True, cap_tris=False, segments=16,
        radius1=0.0056, radius2=0.0056, depth=2.42,
        matrix=Matrix.Rotation(math.pi * 0.5, 4, "Y"),
    )
    # Asymmetric helical-offset thread collars along shaft so rotation visibly translates highlights!
    for ti in range(110):
        tx = -1.16 + ti * 0.021
        phase = ti * 0.65
        oz = 0.0007 * math.sin(phase)
        oy = 0.0007 * math.cos(phase)
        bmesh.ops.create_cone(
            s_bm, cap_ends=True, cap_tris=False, segments=14,
            radius1=0.0072, radius2=0.0068, depth=0.008,
            matrix=Matrix.Translation((tx, oy, oz)) @ Matrix.Rotation(math.pi * 0.5, 4, "Y"),
        )
    bmesh.ops.recalc_face_normals(s_bm, faces=s_bm.faces)
    screw_me = bpy.data.meshes.new("Me_ACME_LeadScrew")
    s_bm.to_mesh(screw_me)
    s_bm.free()
    for p in screw_me.polygons:
        p.use_smooth = True
    screw_me.materials.append(mb.mat("brass"))
    screw_me.update()
    mb.spawn("Resonator_ACME_Shaft", screw_me, coll, loc=(0.0, 0.0, 0.0), parent=screw_root)

    # Spoked Brass Handwheel (D=96mm at X = -4.64) parented directly to ACME lead-screw
    hw_me = mb.spoked_pulley_mesh("ResonatorHandwheel", outer_r=0.048, width=0.014, spoke_count=5, mat_key="brass", axle_axis="X")
    hw_obj = mb.spawn("Resonator_Handwheel", hw_me, coll, loc=(-4.64 - xc, 0.0, 0.0), parent=screw_root)
    mb.cyl("Resonator_HandwheelGrip", coll, (-0.024, 0.0, +0.038), 0.0055, 0.036, "walnut", segments=14, axis="X", parent=hw_obj)

    # 100 Tuned Composite Resonator Blades (`k = 1..100`)
    root_block_me = mb.box_mesh("BladeRootBlock", (0.0085, 0.040, 0.018), "brass", bevel=0.0012)
    blade_meshes = {
        0.165: mb.box_mesh("EmeraldBlade_165", (0.0045, 0.032, 0.165), "emerald_blade_glass", bevel=0.0008),
        0.115: mb.box_mesh("EmeraldBlade_115", (0.0045, 0.032, 0.115), "emerald_blade_glass", bevel=0.0008),
        0.082: mb.box_mesh("EmeraldBlade_082", (0.0045, 0.032, 0.082), "emerald_blade_glass", bevel=0.0008),
    }
    decade_indices = {1, 10, 20, 40, 60, 80, 100}
    z_blade_base = 1.326

    blade_xs: dict[int, float] = {}
    for idx_0, gamma_k in enumerate(heights):
        k = idx_0 + 1
        xk = -4.46 + 2.08 * (gamma_k - gamma_1) / (gamma_100 - gamma_1)
        blade_xs[k] = xk
        lk = 0.165 if (k == 1 or k % 10 == 0) else (0.115 if k % 5 == 0 else 0.082)

        mb.spawn(f"Resonator_Root_{k:03d}", root_block_me, coll, loc=(xk, yc, 1.322))
        mb.spawn(f"Resonator_Blade_{k:03d}", blade_meshes[lk], coll, loc=(xk, yc, z_blade_base + lk * 0.5))

        if k in decade_indices:
            # Etched brass decade index flag projecting cleanly toward camera below carriage arch
            mb.cyl(f"DecadeFlagStem_{k:03d}", coll, (xk, yc - 0.032, 1.334), 0.0016, 0.032, "brass", segments=8, axis="Z")
            mb.box(
                f"DecadeFlagPlate_gamma{k}",
                coll,
                (xk, yc - 0.038, 1.350),
                (0.024, 0.0025, 0.015),
                "brass",
                rot=(math.radians(22.0), 0.0, 0.0),
                bevel=0.0004,
            )

    # Full-Span Optical Dove Prism Bar (quartz_stage_glass, Z = 1.515) + Brass Laser Collimator (X = -4.58)
    # + D=1.6mm `laser_cyan_gold` Re(s)=1/2 optical filament straight across all 100 blades!
    mb.box("Resonator_DovePrismBar", coll, (xc, yc, 1.515), (2.24, 0.022, 0.016), "quartz_stage_glass", bevel=0.003)
    for px in (-4.55, -2.29):
        mb.box("Resonator_PrismPillar", coll, (px, yc, 1.494), (0.022, 0.032, 0.038), "brass", bevel=0.002)

    # Brass Laser Collimator Housing at X = -4.58 & Optical Beam Receiver at X = -2.26
    mb.cyl("Resonator_LaserCollimator", coll, (-4.58, yc, 1.503), 0.018, 0.088, "brass", segments=22, axis="X")
    mb.spawn("Resonator_CollimatorRing", mb.knurled_wheel_mesh("LaserFocusRing", 0.020, 0.016, "brass", ridges=24, axis="X"), coll, loc=(-4.55, yc, 1.503))
    mb.cyl("Resonator_LaserAperture", coll, (-4.532, yc, 1.503), 0.012, 0.010, "gunmetal", segments=18, axis="X")
    mb.cyl("Resonator_LaserBeamDump", coll, (-2.26, yc, 1.503), 0.015, 0.048, "brass_aged", segments=18, axis="X")
    mb.cyl("Resonator_CriticalLineFilament", coll, (xc, yc, 1.503), 0.0008, 2.30, "laser_cyan_gold", segments=12, axis="X", bevel=0.0)

    # Animated Knurled Brass Vernier Carriage (straddling rails & overarching blades/prism cleanly!)
    # Keyframed X = -4.46 (gamma_1) -> X = -3.88 (near gamma_22) across frames 250..560
    carr_root = mb.empty("Resonator_VernierCarriage", coll, loc=(-4.46, yc, 1.435))
    # Front & Rear Bearing Blocks on Y = +-0.055 guide rails
    mb.box("Carriage_FrontBlock", coll, (0.0, -0.055, -0.022), (0.072, 0.034, 0.082), "gunmetal", bevel=0.0025, parent=carr_root)
    mb.box("Carriage_RearBlock", coll, (0.0, +0.055, 0.0), (0.072, 0.032, 0.036), "gunmetal", bevel=0.0025, parent=carr_root)
    for dy in (-0.055, +0.055):
        mb.cyl("Carriage_BronzeBushing", coll, (0.0, dy, 0.0), 0.0125, 0.078, "brass", segments=18, axis="X", parent=carr_root)
    # Knurled Brass Clutch Ring engaging ACME lead-screw at local (0, -0.055, -0.050)
    clutch_me = mb.knurled_wheel_mesh("CarriageClutch", 0.016, 0.026, "brass", ridges=24, axis="X")
    mb.spawn("Carriage_ClutchRing", clutch_me, coll, loc=(0.0, -0.055, -0.050), parent=carr_root)

    # Overarching Brass Saddle Bridge: twin open C-yoke pillars on camera-facing front (dy=-0.055)
    # framing an unobstructed 48mm window for the Sapphire Magnifier Lens & Gold Crosshairs!
    for x_p in (-0.029, +0.029):
        mb.box("Carriage_FrontArchPillar", coll, (x_p, -0.055, +0.052), (0.013, 0.016, 0.088), "brass", bevel=0.0018, parent=carr_root)
    mb.box("Carriage_RearArchCheek", coll, (0.0, +0.055, +0.052), (0.048, 0.018, 0.088), "brass", bevel=0.002, parent=carr_root)
    mb.box("Carriage_TopBridge", coll, (0.0, 0.0, +0.104), (0.072, 0.146, 0.016), "brass", bevel=0.0025, parent=carr_root)

    # Sapphire Cylindrical Magnifier (D=36mm) & Gold Hairline Reticle centered in open front C-yoke window!
    lens_mount = mb.empty(
        "Carriage_LensMount",
        coll,
        loc=(0.0, -0.046, +0.048),
        rot=(math.radians(22.0), 0.0, 0.0),
        parent=carr_root,
    )
    mb.box("Carriage_LensStem", coll, (0.0, -0.046, +0.084), (0.009, 0.008, 0.036), "brass", bevel=0.0012, parent=carr_root)
    lens_ring_me = mb.open_frame_mesh(
        "Carriage_HollowLensBezel",
        outer_w=0.042,
        outer_d=0.042,
        inner_w=0.033,
        inner_d=0.033,
        height=0.008,
        mat_key="brass",
        plane="XZ",
        bevel=0.0012,
    )
    mb.spawn("Carriage_LensBezel", lens_ring_me, coll, loc=(0.0, 0.0, 0.0), parent=lens_mount)
    mb.cyl("Carriage_SapphireLens", coll, (0.0, 0.0, 0.0), 0.0172, 0.0036, "sapphire_lens", segments=32, axis="Y", bevel=0.0004, parent=lens_mount)
    mb.cyl("Carriage_GoldReticleV", coll, (0.0, -0.0022, 0.0), 0.00045, 0.032, "gold_foil", segments=8, axis="Z", bevel=0.0, parent=lens_mount)
    mb.cyl("Carriage_GoldReticleH", coll, (0.0, -0.0022, 0.0), 0.00045, 0.032, "gold_foil", segments=8, axis="X", bevel=0.0, parent=lens_mount)

    # Keyframe Carriage Translation & 16-Revolution ACME Screw + Handwheel Rotation (frames 250..560)
    x_start, x_end = -4.46, -3.88
    rot_end = 16.0 * 2.0 * math.pi
    for frame, xv, rv in ((1, x_start, 0.0), (250, x_start, 0.0), (560, x_end, rot_end), (spec.TOTAL_FRAMES, x_end, rot_end)):
        carr_root.location.x = xv
        carr_root.keyframe_insert(data_path="location", index=0, frame=frame)
        screw_root.rotation_euler.x = rv
        screw_root.keyframe_insert(data_path="rotation_euler", index=0, frame=frame)

    enforce_bezier_auto_clamped(carr_root)
    enforce_bezier_auto_clamped(screw_root)

    return {
        "blade_count": len(heights),
        "gamma_range": (gamma_1, gamma_100),
        "carriage": carr_root,
        "lead_screw": screw_root,
        "x_gamma_22": blade_xs.get(22, -3.82),
    }


# ---------------------------------------------------------------------------
# 3. Center Lectern — Observatory Topographic |zeta(s)| Orrery (`field.npz`)
# ---------------------------------------------------------------------------

def _build_center_orrery(
    mb: MechBuilder,
    coll: bpy.types.Collection,
) -> dict[str, Any]:
    field_path = spec.DATA_LEGACY_DIR / "results" / "field.npz"
    zeros_path = spec.DATA_LEGACY_DIR / "results" / "zeros.csv"
    field_data = np.load(field_path)
    amp = upsample_zeta_field_2x(field_data["real"], field_data["imag"])  # exact shape (261, 97)
    rows, cols = amp.shape

    with zeros_path.open("r", encoding="utf-8") as fh:
        z_rows = list(csv.DictReader(fh))

    xc, yc, z_bench = 0.00, -1.47, 1.188
    turret_knurl = mb.knurled_wheel_mesh("OrreryTurretDrum", 0.028, 0.018, "brass", ridges=30, axis="Z")
    bolt_m8 = mb.hex_bolt_mesh(0.008, "brass")

    # 4 Corner Brass Vernier Leveling Turrets resting flush on Z = 1.188
    for dx in (-0.96, +0.96):
        for dy in (-0.37, +0.37):
            tx, ty = xc + dx, yc + dy
            mb.cyl("Orrery_TurretBase", coll, (tx, ty, z_bench + 0.005), 0.034, 0.010, "brass_aged", segments=22, axis="Z")
            mb.spawn("Orrery_TurretKnurl", turret_knurl, coll, loc=(tx, ty, z_bench + 0.019))
            mb.cyl("Orrery_TurretCollar", coll, (tx, ty, z_bench + 0.044), 0.020, 0.034, "brass", segments=20, axis="Z")
            mb.cyl("Orrery_TurretCap", coll, (tx, ty, z_bench + 0.065), 0.024, 0.010, "gunmetal", segments=20, axis="Z")

    # Open-Window CNC Gimbal Plinth (`2.04 x 0.86 x 0.062 m`) so sub-stage light at Z=1.245 shines UP unobstructed!
    plinth_me = mb.open_frame_mesh(
        "Orrery_GimbalChassis",
        outer_w=2.04,
        outer_d=0.86,
        inner_w=1.76,
        inner_d=0.64,
        height=0.062,
        mat_key="gunmetal",
        plane="XY",
        bevel=0.003,
    )
    mb.spawn("Orrery_GimbalChassis", plinth_me, coll, loc=(xc, yc, 1.224))
    # Dark optical floor baffle tray at Z = 1.196 (well BELOW the Z = 1.245 upward sub-stage area light!)
    mb.box("Orrery_SubStageMirrorTray", coll, (xc, yc, 1.196), (1.82, 0.70, 0.008), "slate_backing", bevel=0.001)

    # Front Machined Brass Meridian Index Datum (`build_architecture` mounts `plaque_center` on the oak lectern edge)
    plq_root = mb.empty("Orrery_MeridianBadgeMount", coll, loc=(xc, yc - 0.433, 1.226), rot=(math.radians(28.0), 0.0, 0.0))
    mb.box("Orrery_MeridianBadgePlate", coll, (0.0, +0.002, 0.0), (0.26, 0.006, 0.034), "brass", bevel=0.0012, parent=plq_root)
    mb.box("Orrery_MeridianBadgeInlay", coll, (0.0, -0.001, 0.0), (0.004, 0.003, 0.026), "gold_foil", bevel=0.0004, parent=plq_root)

    # Beveled Brass Coordinate Bezel (`1.98 x 0.80 x 0.018 m` at Z = 1.264)
    bezel_me = mb.open_frame_mesh(
        "Orrery_BrassBezel",
        outer_w=1.98,
        outer_d=0.80,
        inner_w=1.79,
        inner_d=0.67,
        height=0.018,
        mat_key="brass",
        plane="XY",
        bevel=0.0025,
    )
    mb.spawn("Orrery_BrassBezel", bezel_me, coll, loc=(xc, yc, 1.263))
    for bx in (-0.93, -0.31, +0.31, +0.93):
        for by in (-0.365, +0.365):
            mb.spawn("Orrery_BezelBolt", bolt_m8, coll, loc=(xc + bx, yc + by, 1.272))

    # Physical 3D Tick Notches along X for t = 10..36 and along Y for sigma in {0, 1/4, 1/2, 3/4, 7/8, 1}
    tick_minor_x = mb.box_mesh("TickMinorX", (0.0022, 0.018, 0.003), "gunmetal", bevel=0.0004)
    tick_major_x = mb.box_mesh("TickMajorX", (0.0036, 0.032, 0.0035), "gold_foil", bevel=0.0005)
    for t_int in range(10, 37):
        tx = xc + ((t_int - 10.0) / 26.0 - 0.5) * 1.79
        is_maj = (t_int % 5 == 0)
        t_me = tick_major_x if is_maj else tick_minor_x
        off_y = 0.355 if is_maj else 0.348
        mb.spawn(f"Orrery_TickT_{t_int}_S", t_me, coll, loc=(tx, yc - off_y, 1.273))
        mb.spawn(f"Orrery_TickT_{t_int}_N", t_me, coll, loc=(tx, yc + off_y, 1.273))

    tick_sig_me = mb.box_mesh("TickSigmaY", (0.032, 0.0035, 0.0035), "gold_foil", bevel=0.0005)
    for sig_label, sig_val in (("0", 0.0), ("1_4", 0.25), ("1_2", 0.50), ("3_4", 0.75), ("7_8", 0.875), ("1", 1.0)):
        sy = yc + (0.5 - sig_val) * 0.67
        mb.spawn(f"Orrery_TickSig_{sig_label}_W", tick_sig_me, coll, loc=(xc - 0.935, sy, 1.273))
        mb.spawn(f"Orrery_TickSig_{sig_label}_E", tick_sig_me, coll, loc=(xc + 0.935, sy, 1.273))

    # Illuminated Fused-Quartz Complex-Plane Stage (`1.82 x 0.70 x 0.012 m` at Z = 1.264)
    mb.box("Orrery_QuartzStage", coll, (xc, yc, 1.264), (1.82, 0.70, 0.012), "quartz_stage_glass", bevel=0.0015)

    # sigma = 1/2 Critical Line Waveguide (Y = -1.470 m): D=2.2mm `laser_cyan_gold` + twin brass collet rails
    mb.cyl("Orrery_CriticalWaveguide", coll, (xc, -1.470, 1.2715), 0.0011, 1.80, "laser_cyan_gold", segments=14, axis="X", bevel=0.0)
    for dy_rail in (-0.0042, +0.0042):
        mb.box("Orrery_ColletRail", coll, (xc, -1.470 + dy_rail, 1.2712), (1.80, 0.0022, 0.0024), "brass", bevel=0.0004)
    for end_x in (-0.902, +0.902):
        mb.cyl("Orrery_WaveguideCollet", coll, (end_x, -1.470, 1.272), 0.007, 0.018, "brass", segments=16, axis="X")

    # Re(s) > 7/8 OpenAI Zero-Free Sector (Y in [-1.805, -1.72125], front 83.75 mm strip)
    y_78 = -1.72125
    y_front_edge = -1.80500
    strip_d = y_78 - y_front_edge  # 0.08375 m
    strip_yc = 0.5 * (y_78 + y_front_edge)  # -1.763125 m
    mb.box("Orrery_Amber78Sector", coll, (xc, strip_yc, 1.273), (1.790, strip_d, 0.006), "amber_78_glass", bevel=0.001)
    # Crisp two-tone gunmetal + brass boundary clamp bar at exact Re(s) = 7/8 (Y = -1.72125)
    mb.box("Orrery_Gunmetal78ClampBase", coll, (xc, y_78, 1.2748), (1.814, 0.0105, 0.0062), "gunmetal", bevel=0.0010)
    mb.box("Orrery_Brass78BoundaryBar", coll, (xc, y_78, 1.2790), (1.816, 0.0046, 0.0032), "brass", bevel=0.0006)
    for clamp_x in (-0.88, -0.58, -0.29, 0.0, +0.29, +0.58, +0.88):
        mb.box("Orrery_78ClampSaddle", coll, (xc + clamp_x, y_78, 1.2775), (0.020, 0.014, 0.008), "gunmetal", bevel=0.0012)
        mb.spawn("Orrery_78ClampBolt", bolt_m8, coll, loc=(xc + clamp_x, y_78, 1.2815))

    # 18 Bolder Diagonal 45-deg Brass + Gunmetal Hatch Bars across the ruby-amber Re(s) > 7/8 strip
    hatch_len = strip_d * math.sqrt(2.0) * 0.90
    hatch_shadow_me = mb.box_mesh("Amber78HatchShadow", (hatch_len, 0.0052, 0.0016), "gunmetal", bevel=0.0003)
    hatch_me = mb.box_mesh("Amber78HatchBar", (hatch_len, 0.0036, 0.0024), "brass", bevel=0.0005)
    for hi in range(18):
        hx = -0.81 + hi * (1.62 / 17.0)
        mb.spawn(f"Orrery_Hatch78Base_{hi:02d}", hatch_shadow_me, coll, loc=(hx, strip_yc, 1.2764), rot=(0.0, 0.0, math.pi * 0.25))
        mb.spawn(f"Orrery_Hatch78_{hi:02d}", hatch_me, coll, loc=(hx, strip_yc, 1.2778), rot=(0.0, 0.0, math.pi * 0.25))

    # Bicubically Upsampled (261, 97) = 25,317-Vertex Topographic |zeta(s)| Relief
    # X in [-0.895, +0.895], Y = -1.47 + (0.5 - sigma)*0.67 in [-1.805, -1.135], Z = 1.268 + 0.31 * amp
    z_scale = 0.31
    ii = np.linspace(-0.5, +0.5, rows) * 1.79 + xc
    jj = yc + (0.5 - np.linspace(0.0, 1.0, cols)) * 0.67
    xg, yg = np.meshgrid(ii, jj, indexing="ij")
    zg = 1.268 + z_scale * amp

    verts_arr = np.column_stack((xg.ravel(), yg.ravel(), zg.ravel()))
    verts_list = [tuple(map(float, row)) for row in verts_arr]
    # Winding ((i,j), (i,j+1), (i+1,j+1), (i+1,j)) gives (-Y) x (+X) = +Z upward normals!
    faces_list = [
        (i * cols + j, i * cols + (j + 1), (i + 1) * cols + (j + 1), (i + 1) * cols + j)
        for i in range(rows - 1)
        for j in range(cols - 1)
    ]
    surf_me = bpy.data.meshes.new("Me_Orrery_ZetaSurface_261x97")
    surf_me.from_pydata(verts_list, [], faces_list)
    for poly in surf_me.polygons:
        poly.use_smooth = True
    surf_me.materials.append(mb.mat("dichroic_jade_glass"))
    surf_me.update()

    surf_obj = mb.spawn("Orrery_ZetaReliefSurface", surf_me, coll, loc=(0.0, 0.0, 0.0))
    solid = surf_obj.modifiers.new(name="SolidifyGlass", type="SOLIDIFY")
    solid.thickness = 0.0060  # 6.0 mm thick imperial jade-glass relief for rich volume absorption!
    solid.offset = 1.0  # extrudes +6.0mm upward so bottom skin stays cleanly above contour ribs!
    solid.use_even_offset = True

    # 4 Corner Brass Support Standoff Clips anchoring outer corners of glass relief to the brass bezel
    for ci, cj in ((0, 0), (0, cols - 1), (rows - 1, 0), (rows - 1, cols - 1)):
        px, py, pz = float(xg[ci, cj]), float(yg[ci, cj]), float(zg[ci, cj])
        post_h = max(0.012, pz - 1.268)
        mb.cyl("Orrery_GlassCornerPost", coll, (px, py, 1.268 + post_h * 0.5), 0.0032, post_h, "brass", segments=12, axis="Z")
        mb.cyl("Orrery_GlassCornerCollet", coll, (px, py, pz + 0.003), 0.0060, 0.007, "brass", segments=14, axis="Z")

    # 8 Layered Brushed-Brass Topographic Contour Ribs (D = 3.2 mm, bevel_depth = 0.0016 m beneath jade-glass surface)
    contour_levels = (0.16, 0.34, 0.52, 0.72, 0.94, 1.16, 1.38, 1.60)
    curve_data = bpy.data.curves.new("Cu_Orrery_ContourRibs", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = 0.0016  # D = 3.2 mm bold brushed-brass isoline ribs
    curve_data.bevel_resolution = 3
    curve_data.use_fill_caps = True
    curve_data.materials.append(mb.mat("brass"))

    spline_count = 0
    for lvl in contour_levels:
        z_rib = 1.268 + z_scale * lvl - 0.0020
        polys = extract_marching_squares_polylines(amp, lvl)
        for pts in polys:
            sp = curve_data.splines.new(type="POLY")
            sp.points.add(len(pts) - 1)
            for pidx, (fi, fj) in enumerate(pts):
                wx = xc + (fi / (rows - 1) - 0.5) * 1.79
                wy = yc + (0.5 - fj / (cols - 1)) * 0.67
                sp.points[pidx].co = (wx, wy, z_rib, 1.0)
            spline_count += 1

    rib_obj = bpy.data.objects.new("Orrery_BrassContourRibs", curve_data)
    coll.objects.link(rib_obj)
    mb.created_objects.append(rib_obj)

    # 5 Glowing Sapphire Zero-Well Bearings at exact gamma_1..gamma_5 inside t in [10, 36]
    zero_well_xs: list[float] = []
    for k in range(5):
        gk = float(z_rows[k]["height"])
        xk = xc + ((gk - 10.0) / 26.0 - 0.5) * 1.79
        zero_well_xs.append(round(xk, 4))
        # Turned brass jewel collet ring (D=14mm outer) + sapphire jewel lens + glowing cyan-gold core
        collet_me = mb.open_frame_mesh(
            f"ZeroWellCollet_{k+1}", 0.014, 0.014, 0.0086, 0.0086, 0.0046, "brass", plane="XY", bevel=0.0008
        )
        mb.spawn(f"Orrery_ZeroCollet_{k+1}", collet_me, coll, loc=(xk, -1.470, 1.2710))
        mb.cyl(f"Orrery_ZeroSapphire_{k+1}", coll, (xk, -1.470, 1.2725), 0.0046, 0.0048, "sapphire_lens", segments=20, axis="Z")
        mb.cyl(f"Orrery_ZeroCore_{k+1}", coll, (xk, -1.470, 1.2738), 0.0030, 0.0065, "laser_cyan_gold", segments=16, axis="Z", bevel=0.0)

    return {
        "surface_shape": (rows, cols),
        "vertex_count": rows * cols,
        "contour_splines": spline_count,
        "zero_well_xs": zero_well_xs,
    }


# ---------------------------------------------------------------------------
# 4. Right Lectern — Formal Verification Chronometer & Optical Archive
# ---------------------------------------------------------------------------

def _build_right_chronometer(
    mb: MechBuilder,
    coll: bpy.types.Collection,
) -> dict[str, Any]:
    xc, yc, z_bench = +3.58, -1.48, 1.188
    bolt_m8 = mb.hex_bolt_mesh(0.008, "brass")
    tilt_knob_me = mb.knurled_wheel_mesh("TrunnionTiltKnob", 0.028, 0.016, "brass", ridges=28, axis="X")

    # Cast-Gunmetal Pedestal (`0.66 x 0.42 x 0.062 m`) resting flush on Z = 1.188
    mb.box("Chrono_PedestalBase", coll, (xc, yc, z_bench + 0.016), (0.66, 0.42, 0.032), "gunmetal", bevel=0.003)
    mb.box("Chrono_PedestalStep", coll, (xc, yc, z_bench + 0.047), (0.58, 0.34, 0.030), "gunmetal", bevel=0.0025)
    for bx in (-0.28, +0.28):
        for by in (-0.16, +0.16):
            mb.spawn("Chrono_PedestalBolt", bolt_m8, coll, loc=(xc + bx, yc + by, z_bench + 0.032))

    # Front Machined Brass Chronometer Escapement Badge (`build_architecture` mounts `plaque_right` on the oak lectern edge)
    plq_root = mb.empty("Chrono_EscapementBadgeMount", coll, loc=(xc, yc - 0.214, 1.206), rot=(math.radians(25.0), 0.0, 0.0))
    mb.box("Chrono_EscapementBadgePlate", coll, (0.0, +0.002, 0.0), (0.22, 0.006, 0.026), "brass", bevel=0.001, parent=plq_root)
    mb.box("Chrono_EscapementBadgeInlay", coll, (0.0, -0.001, 0.0), (0.18, 0.002, 0.004), "gold_foil", bevel=0.0004, parent=plq_root)

    # Twin Forged Brass Trunnion Yokes & Knurled Tilt Locks
    mb.box("Chrono_YokeCrossbar", coll, (xc, yc, 1.278), (1.14, 0.065, 0.034), "brass", bevel=0.0025)
    for side_tag, sx in (("L", -0.550), ("R", +0.550)):
        mb.box(f"Chrono_TrunnionPillar_{side_tag}", coll, (xc + sx, yc, 1.495), (0.032, 0.058, 0.420), "brass", bevel=0.0025)
        mb.cyl(f"Chrono_TrunnionAxle_{side_tag}", coll, (xc + sx, yc, 1.680), 0.016, 0.056, "gunmetal", segments=18, axis="X")
        mb.spawn(f"Chrono_TiltLock_{side_tag}", tilt_knob_me, coll, loc=(xc + sx + (0.028 if sx > 0 else -0.028), yc, 1.680))

    # Chamfered Gunmetal & Brass-Bezeled Optical Display Housing (`1.04 x 0.11 x 0.62 m` at (3.58, -1.48, 1.68))
    # Flush recessed screen quad at exact world Y = -1.528 + thin quartz_stage_glass cover pane (zero floating gap!)
    mb.box("Chrono_DisplayBackCase", coll, (xc, -1.474, 1.680), (1.04, 0.098, 0.62), "gunmetal", bevel=0.004)
    bezel_me = mb.open_frame_mesh(
        "Chrono_DisplayBrassBezel",
        outer_w=1.040,
        outer_d=0.620,
        inner_w=0.946,
        inner_d=0.526,
        height=0.016,
        mat_key="brass",
        plane="XZ",
        bevel=0.0025,
    )
    mb.spawn("Chrono_DisplayBrassBezel", bezel_me, coll, loc=(xc, -1.531, 1.680))
    mb.textured_quad("Chrono_TerminalLeanScreen", coll, loc=(xc, -1.528, 1.680), width=0.950, height=0.530, mat_key="terminal_lean", facing="-Y")
    mb.box("Chrono_QuartzCoverPane", coll, (xc, -1.5315, 1.680), (0.950, 0.003, 0.530), "quartz_stage_glass", bevel=0.0004)

    # 4 Bolted Forged-Brass Corner Clamp Brackets with 3D Hex Bolts on `Chrono_DisplayBrassBezel`
    bolt_y_neg = mb.hex_bolt_mesh(0.007, "brass")
    for sx_c in (-1.0, +1.0):
        for sz_c in (-1.0, +1.0):
            cx_b = xc + sx_c * 0.482
            cz_b = 1.680 + sz_c * 0.272
            mb.box("Chrono_CornerClampH", coll, (cx_b, -1.539, 1.680 + sz_c * 0.298), (0.092, 0.012, 0.032), "brass", bevel=0.0018)
            mb.box("Chrono_CornerClampV", coll, (xc + sx_c * 0.508, -1.539, cz_b), (0.032, 0.012, 0.092), "brass", bevel=0.0018)
            mb.box("Chrono_CornerGussetSide", coll, (xc + sx_c * 0.522, -1.496, 1.680 + sz_c * 0.308), (0.014, 0.088, 0.020), "brass_aged", bevel=0.0015)
            for h_off in (-0.026, +0.018):
                mb.spawn(
                    "Chrono_CornerBoltH",
                    bolt_y_neg,
                    coll,
                    loc=(cx_b + sx_c * h_off, -1.545, 1.680 + sz_c * 0.298),
                    rot=(-math.pi * 0.5, 0.0, 0.0),
                )
            mb.spawn(
                "Chrono_CornerBoltV",
                bolt_y_neg,
                coll,
                loc=(xc + sx_c * 0.508, -1.545, cz_b - sz_c * 0.018),
                rot=(-math.pi * 0.5, 0.0, 0.0),
            )

    # Machined Brass & Gunmetal Cylindrical Spirit-Level / Vernier Elevation Turret on Top Bezel (Z ≈ 2.01 m)
    mb.box("Chrono_SpiritTurretPlinth", coll, (xc, -1.495, 1.997), (0.210, 0.068, 0.016), "gunmetal", bevel=0.002)
    for tx_s in (-0.072, +0.072):
        mb.box("Chrono_SpiritCradle", coll, (xc + tx_s, -1.502, 2.015), (0.022, 0.034, 0.026), "brass", bevel=0.0018)
        mb.spawn("Chrono_SpiritPlinthBolt", bolt_m8, coll, loc=(xc + tx_s * 1.22, -1.495, 2.005))
    # Outer slotted brass spirit-level barrel + inner quartz bubble vial + glowing gold bubble marker
    mb.cyl("Chrono_SpiritBrassCollarL", coll, (xc - 0.048, -1.502, 2.020), 0.0135, 0.026, "brass", segments=24, axis="X")
    mb.cyl("Chrono_SpiritBrassCollarR", coll, (xc + 0.048, -1.502, 2.020), 0.0135, 0.026, "brass", segments=24, axis="X")
    mb.cyl("Chrono_SpiritQuartzVial", coll, (xc, -1.502, 2.020), 0.0105, 0.096, "quartz_stage_glass", segments=24, axis="X")
    mb.cyl("Chrono_SpiritAmberFluid", coll, (xc, -1.502, 2.019), 0.0075, 0.088, "amber_78_glass", segments=20, axis="X")
    mb.cyl("Chrono_SpiritBubbleIndex", coll, (xc, -1.512, 2.020), 0.0018, 0.016, "gold_foil", segments=12, axis="X")
    # Vernier elevation micrometer drum rising behind/beside the spirit level
    mb.cyl("Chrono_ElevVernierPost", coll, (xc, -1.472, 2.022), 0.014, 0.036, "gunmetal", segments=22, axis="Z")
    mb.spawn(
        "Chrono_ElevVernierDrum",
        mb.knurled_wheel_mesh("ChronoElevDrum", 0.020, 0.016, "brass", ridges=28, axis="Z"),
        coll,
        loc=(xc, -1.472, 2.044),
    )

    # Stepped Brass Optical Microfiche Carousel (`X = +2.78, Y = -1.52, Z = 1.188..1.52`)
    cx_m, cy_m = +2.78, -1.52
    mb.cyl("Carousel_BaseStep1", coll, (cx_m, cy_m, z_bench + 0.011), 0.165, 0.022, "gunmetal", segments=32, axis="Z")
    mb.cyl("Carousel_BaseStep2", coll, (cx_m, cy_m, z_bench + 0.030), 0.128, 0.016, "brass", segments=32, axis="Z")
    mb.cyl("Carousel_CenterColumn", coll, (cx_m, cy_m, z_bench + 0.165), 0.018, 0.270, "brass_aged", segments=20, axis="Z")

    turret_root = mb.empty("Carousel_RotaryTurret", coll, loc=(cx_m, cy_m, z_bench + 0.175))
    mb.cyl("Carousel_LowerSpider", coll, (0.0, 0.0, -0.095), 0.072, 0.010, "brass", segments=24, axis="Z", parent=turret_root)
    mb.cyl("Carousel_UpperSpider", coll, (0.0, 0.0, +0.095), 0.072, 0.010, "brass", segments=24, axis="Z", parent=turret_root)
    mb.cyl("Carousel_Finial", coll, (0.0, 0.0, +0.135), 0.022, 0.036, "brass", segments=20, axis="Z", parent=turret_root)

    plate_frame_me = mb.open_frame_mesh("TheoremPlateFrame", 0.106, 0.168, 0.090, 0.152, 0.006, "brass", plane="XZ", bevel=0.001)
    for pi in range(5):
        ang = 2.0 * math.pi * pi / 5.0
        p_arm = mb.empty(f"Carousel_PlateArm_{pi+1}", coll, loc=(0.0, 0.0, 0.0), rot=(0.0, 0.0, ang), parent=turret_root)
        mb.box(f"Carousel_RadialSpokeBot_{pi+1}", coll, (0.056, 0.0, -0.092), (0.068, 0.008, 0.006), "brass", bevel=0.001, parent=p_arm)
        mb.box(f"Carousel_RadialSpokeTop_{pi+1}", coll, (0.056, 0.0, +0.092), (0.068, 0.008, 0.006), "brass", bevel=0.001, parent=p_arm)
        # Etched quartz theorem plate held tangentially/radially at r = 0.118m
        mb.spawn(f"Carousel_PlateFrame_{pi+1}", plate_frame_me, coll, loc=(0.118, 0.0, 0.0), rot=(0.0, 0.0, math.pi * 0.5), parent=p_arm)
        mb.box(f"Carousel_QuartzPlate_{pi+1}", coll, (0.118, 0.0, 0.0), (0.003, 0.094, 0.156), "quartz_stage_glass", bevel=0.0005, parent=p_arm)
        for line_i in range(4):
            lz = -0.042 + line_i * 0.028
            mb.box(f"Carousel_EtchLine_{pi+1}_{line_i}", coll, (0.118, 0.0, lz), (0.0036, 0.068, 0.0018), "gold_foil", bevel=0.0002, parent=p_arm)

    # Keyframe Microfiche Carousel gently indexing 24 degrees across frames 720..880
    rot_24 = math.radians(24.0)
    for frame, rz in ((1, 0.0), (720, 0.0), (880, rot_24), (spec.TOTAL_FRAMES, rot_24)):
        turret_root.rotation_euler.z = rz
        turret_root.keyframe_insert(data_path="rotation_euler", index=2, frame=frame)
    enforce_bezier_auto_clamped(turret_root)

    # 3 Cylindrical Glass/Brass Nixie Axiom Drums (`propext`, `Classical.choice`, `Quot.sound`)
    # Dedicated non-clipping warm tungsten-amber filament material (r = 2.0 mm, Strength = 2.2) + coaxial r = 5.5 mm brass anode cage!
    nixie_mat = bpy.data.materials.get("Mat_Nixie_TungstenFilament")
    if nixie_mat is None:
        nixie_mat = bpy.data.materials.new("Mat_Nixie_TungstenFilament")
    if nixie_mat.node_tree is None:
        nixie_mat.use_nodes = True
    n_bsdf = nixie_mat.node_tree.nodes.get("Principled BSDF")
    set_socket(n_bsdf, "Base Color", (1.0, 0.46, 0.08, 1.0))
    set_socket(n_bsdf, "Roughness", 0.22)
    set_socket(n_bsdf, "Emission Color", (1.0, 0.46, 0.08, 1.0))
    set_socket(n_bsdf, "Emission Strength", 2.2)
    mb.mats["_nixie_tungsten"] = nixie_mat

    anode_ring_me = mb.open_frame_mesh("NixieAnodeRing", 0.0118, 0.0118, 0.0094, 0.0094, 0.0014, "brass", plane="XY", bevel=0.0003)
    mb.box("Nixie_BrassManifold", coll, (2.98, -1.70, z_bench + 0.012), (0.24, 0.076, 0.024), "brass", bevel=0.002)
    for ni, ax_name in enumerate(("propext", "Classical_choice", "Quot_sound")):
        nx = 2.905 + ni * 0.075
        ny = -1.70
        mb.cyl(f"Nixie_Socket_{ax_name}", coll, (nx, ny, z_bench + 0.032), 0.024, 0.018, "brass_aged", segments=24, axis="Z")
        mb.cyl(f"Nixie_MicaDiscBot_{ax_name}", coll, (nx, ny, z_bench + 0.046), 0.015, 0.002, "gunmetal", segments=20, axis="Z")
        mb.cyl(f"Nixie_MicaDiscTop_{ax_name}", coll, (nx, ny, z_bench + 0.118), 0.015, 0.002, "gunmetal", segments=20, axis="Z")
        # Fine r = 2.0 mm warm tungsten-amber filament core
        mb.cyl(f"Nixie_GlowCore_{ax_name}", coll, (nx, ny, z_bench + 0.082), 0.0020, 0.064, "_nixie_tungsten", segments=14, axis="Z", bevel=0.0)
        # Coaxial r = 5.5 mm brass anode wire cage (3 rings + 4 vertical posts) clearly visible inside glass envelope!
        for rz_off in (0.058, 0.082, 0.106):
            mb.spawn(f"Nixie_AnodeRing_{ax_name}", anode_ring_me, coll, loc=(nx, ny, z_bench + rz_off))
        for p_ang in (0.25, 1.82, 3.39, 4.96):
            ax_x = nx + 0.0055 * math.cos(p_ang)
            ax_y = ny + 0.0055 * math.sin(p_ang)
            mb.cyl(f"Nixie_AnodeWire_{ax_name}", coll, (ax_x, ax_y, z_bench + 0.082), 0.00055, 0.070, "brass", segments=8, axis="Z", bevel=0.0)
        mb.cyl(f"Nixie_GlassTube_{ax_name}", coll, (nx, ny, z_bench + 0.084), 0.021, 0.086, "quartz_stage_glass", segments=28, axis="Z")
        mb.cyl(f"Nixie_TopCap_{ax_name}", coll, (nx, ny, z_bench + 0.130), 0.022, 0.008, "brass", segments=24, axis="Z")

    # 4 Hand-Tooled Archival Tomes (`X = +4.46, Y = -1.44, Z = 1.188..1.44`)
    tome_specs = [
        ("Tome_1859_Oxblood", "leather_oxblood", 0.36, 0.46, 0.062, -0.05),
        ("Tome_Teal_Buckram", "buckram_teal", 0.34, 0.44, 0.058, +0.08),
        ("Tome_Walnut_Folio", "walnut", 0.33, 0.43, 0.054, -0.03),
        ("Tome_Linen_Archival", "linen_archival", 0.30, 0.40, 0.050, +0.12),
    ]
    z_cursor = z_bench
    for t_name, cover_mat, tw, td, th, tyaw in tome_specs:
        t_root = mb.empty(t_name, coll, loc=(+4.46, -1.44, z_cursor + th * 0.5), rot=(0.0, 0.0, tyaw))
        c_thick = 0.0045
        # Bottom & Top Overhanging Cover Boards + Spine + Cream Page Block + 5 Raised Gold-Foil Spine Bands
        mb.box(f"{t_name}_BotCover", coll, (0.0, 0.0, -th * 0.5 + c_thick * 0.5), (tw, td, c_thick), cover_mat, bevel=0.0012, parent=t_root)
        mb.box(f"{t_name}_TopCover", coll, (0.0, 0.0, +th * 0.5 - c_thick * 0.5), (tw, td, c_thick), cover_mat, bevel=0.0012, parent=t_root)
        mb.box(f"{t_name}_Spine", coll, (-tw * 0.5 + 0.008, 0.0, 0.0), (0.016, td, th), cover_mat, bevel=0.003, parent=t_root)
        mb.box(f"{t_name}_Pages", coll, (+0.006, 0.0, 0.0), (tw - 0.022, td - 0.016, th - 2 * c_thick), "handout_paper", bevel=0.0008, parent=t_root)
        for bi in range(5):
            by = -td * 0.36 + bi * (td * 0.18)
            mb.box(f"{t_name}_GoldBand_{bi}", coll, (-tw * 0.5 + 0.001, by, 0.0), (0.006, 0.007, th * 0.94), "gold_foil", bevel=0.001, parent=t_root)
        z_cursor += th

    # Flush-Laid `handout_paper` Sheets directly on oak bench top (Z = 1.189..1.191) + Lathe-Turned Brass Paperweight
    for si, (sx_off, sy_off, syaw) in enumerate(((-0.015, +0.010, -0.09), (0.0, 0.0, +0.04), (+0.012, -0.008, +0.14))):
        sz = z_bench + 0.0008 + si * 0.0009
        mb.textured_quad(
            f"Archive_HandoutSheet_{si+1}",
            coll,
            loc=(+4.18 + sx_off, -1.72 + sy_off, sz),
            width=0.34,
            height=0.24,
            mat_key="handout_paper",
            facing="+Z",
            rot=(0.0, 0.0, syaw),
        )
    pw_z = z_bench + 0.0032
    mb.cyl("Archive_PaperweightBase", coll, (+4.20, -1.72, pw_z + 0.007), 0.032, 0.014, "brass", segments=26, axis="Z")
    mb.cyl("Archive_PaperweightStep", coll, (+4.20, -1.72, pw_z + 0.018), 0.020, 0.008, "brass", segments=24, axis="Z")
    mb.spawn("Archive_PaperweightFinial", mb.knurled_wheel_mesh("PaperweightKnob", 0.011, 0.012, "brass", ridges=20, axis="Z"), coll, loc=(+4.20, -1.72, pw_z + 0.028))

    # Articulated Brass Archivist Lamp at (+4.72, -1.28, 1.188) arching toward (+4.66, -1.34, 1.52)
    lx, ly = +4.72, -1.28
    mb.cyl("ArchivistLamp_WeightedBase", coll, (lx, ly, z_bench + 0.012), 0.088, 0.024, "cast_iron", segments=28, axis="Z")
    mb.cyl("ArchivistLamp_BrassShell", coll, (lx, ly, z_bench + 0.028), 0.074, 0.014, "brass", segments=28, axis="Z")
    mb.cyl("ArchivistLamp_LowerStem", coll, (lx, ly, z_bench + 0.145), 0.009, 0.230, "brass", segments=16, axis="Z")
    mb.cyl("ArchivistLamp_Knuckle", coll, (lx, ly, z_bench + 0.260), 0.015, 0.024, "brass", segments=16, axis="X")
    mb.cyl("ArchivistLamp_UpperArm", coll, (lx - 0.032, ly - 0.032, z_bench + 0.335), 0.0075, 0.185, "brass", segments=16, axis="Z", rot=(0.32, -0.32, 0.0))
    hood_root = mb.empty("ArchivistLamp_Hood", coll, loc=(+4.65, -1.35, 1.545), rot=(0.45, -0.38, 0.0))
    mb.cyl("ArchivistLamp_Shade", coll, (0.0, 0.0, 0.0), 0.056, 0.135, "lamp_green_shade", segments=36, axis="X", parent=hood_root)
    mb.cyl("ArchivistLamp_BrassRim", coll, (0.0, 0.0, +0.018), 0.058, 0.138, "brass", segments=36, axis="X", parent=hood_root)
    # Tucked +0.016 m up inside the green/brass hood (local z = +0.004) so zero bright bulb polygon protrudes below!
    mb.cyl("ArchivistLamp_WarmBulb", coll, (0.0, 0.0, +0.004), 0.014, 0.048, "lamp_warm_filament", segments=24, axis="X", bevel=0.0, parent=hood_root)

    return {
        "carousel_turret": turret_root,
        "tome_stack_top_z": round(z_cursor, 4),
    }


# ---------------------------------------------------------------------------
# 5. Foreground Row 0 West-Outer — OpenAI Family 003 N40 Micrometer Comparator
# ---------------------------------------------------------------------------

def _build_n40_comparator(
    mb: MechBuilder,
    coll: bpy.types.Collection,
) -> dict[str, Any]:
    n40_path = spec.DATA_RUN_N40_DIR / "zeros.csv"
    with n40_path.open("r", encoding="utf-8") as fh:
        n40_rows = list(csv.DictReader(fh))

    res_30: dict[int, float] = {}
    res_60: dict[int, float] = {}
    for row in n40_rows:
        idx = int(row["index"])
        dps = int(row.get("rootDps") or row.get("precision_dps") or 30)
        val_str = row.get("evaluationResidual") or row.get("reevaluated_residual_abs") or row.get("workingResidual")
        val = max(1e-70, abs(float(val_str)))
        if dps == 30:
            res_30[idx] = val
        elif dps == 60:
            res_60[idx] = val

    xc, yc, z_desk = -3.52, -4.55, 0.863
    bolt_m8 = mb.hex_bolt_mesh(0.008, "brass")

    # 6 Brass Leveling Pads flush on Z = 0.863 + Stepped Walnut & Slate Optical Bed (`1.96 x 0.46 x 0.056 m` at Z=0.891)
    # X spans [-4.50, -2.54], cleanly 0.32m West of Scholar's 1859 Manuscript Cluster [-2.22, -1.58]!
    for dx in (-0.88, 0.0, +0.88):
        for dy in (-0.18, +0.18):
            mb.cyl("N40_FootPad", coll, (xc + dx, yc + dy, z_desk + 0.003), 0.022, 0.006, "brass", segments=18, axis="Z")

    mb.box("N40_WalnutBed", coll, (xc, yc, 0.879), (1.96, 0.46, 0.030), "walnut", bevel=0.003)
    mb.box("N40_SlateMetrologySlab", coll, (xc, yc, 0.906), (1.90, 0.40, 0.026), "slate_backing", bevel=0.0025)
    mb.box("N40_BrassPerimeterTrim", coll, (xc, yc, 0.893), (1.92, 0.42, 0.005), "brass", bevel=0.001)
    for bx in (-0.91, -0.30, +0.30, +0.91):
        for by in (-0.175, +0.175):
            mb.spawn("N40_BedBolt", bolt_m8, coll, loc=(xc + bx, yc + by, 0.919))

    # Angled Engraved `plaque_n40` Brass Nameplates on BOTH North Cross-Aisle Face (+Y) AND South Face (-Y)
    # Lifted & nudged so lowest rotated corner (Z_min = 0.922m > 0.919m slab, Y_max = -4.207m < -4.205m desk edge)
    # has zero intersection with both N40_SlateMetrologySlab and N40_WalnutBed while facing Beat-4 camera!
    mb.box(
        "N40_PlaqueNorth_Pedestal",
        coll,
        (-3.30, -4.316, 0.918),
        (0.16, 0.032, 0.038),
        "gunmetal",
        rot=(0.0, 0.0, math.radians(-22.0)),
        bevel=0.002,
    )
    plq_north = mb.empty(
        "N40_PlaqueNorth_Mount",
        coll,
        loc=(-3.28, -4.314, 0.964),
        rot=(math.radians(+35.0), 0.0, math.radians(-22.0)),
    )
    mb.box("N40_PlaqueNorth_Bezel", coll, (0.0, -0.004, 0.0), (0.44, 0.008, 0.092), "brass", bevel=0.0015, parent=plq_north)
    mb.textured_quad("N40_PlaqueNorth_Face", coll, (0.0, +0.001, 0.0), 0.42, 0.080, "plaque_n40", facing="+Y", parent=plq_north)

    # South Face ((-3.52, -4.79, 0.92), facing -Y tilted 35 deg up)
    plq_south = mb.empty("N40_PlaqueSouth_Mount", coll, loc=(-3.52, -4.79, 0.920), rot=(math.radians(+35.0), 0.0, 0.0))
    mb.box("N40_PlaqueSouth_Bezel", coll, (0.0, +0.004, 0.0), (0.44, 0.008, 0.092), "brass", bevel=0.0015, parent=plq_south)
    mb.textured_quad("N40_PlaqueSouth_Face", coll, (0.0, -0.001, 0.0), 0.42, 0.080, "plaque_n40", facing="-Y", parent=plq_south)

    # 40 Dual-Column Optical Residual Gauges across X in [-4.36, -2.68]
    # Logarithmic height mapping above Z_datum = 0.928:
    # h(res) = 0.007 + 0.0049 * (64.5 + log10(res)) -> 30 dps (~1e-29) => 0.176..0.185m; 60 dps (~1e-60) => 0.023..0.036m!
    z_slab_top = 0.919
    z_datum = 0.929
    ferrule_30_me = mb.cyl_mesh("N40Ferrule30", 0.0065, 0.014, "brass", segments=16, axis="Z")
    ferrule_60_me = mb.cyl_mesh("N40Ferrule60", 0.0060, 0.012, "brass", segments=16, axis="Z")
    glass_30_me = mb.cyl_mesh("N40Borosilicate30", 0.0044, 0.200, "quartz_stage_glass", segments=14, axis="Z", bevel=0.0005)
    glass_60_me = mb.cyl_mesh("N40Borosilicate60", 0.0038, 0.185, "quartz_stage_glass", segments=14, axis="Z", bevel=0.0005)
    cap_30_me = mb.cyl_mesh("N40TubeCap30", 0.0052, 0.006, "brass", segments=14, axis="Z")
    cap_60_me = mb.cyl_mesh("N40TubeCap60", 0.0046, 0.005, "brass", segments=14, axis="Z")

    def log_height(res_val: float) -> float:
        return max(0.018, 0.007 + 0.0049 * (64.5 + math.log10(res_val)))

    h30_vals: list[float] = []
    h60_vals: list[float] = []
    for k in range(1, 41):
        xk = -4.36 + 1.68 * (k - 1) / 39.0
        h30 = log_height(res_30[k])
        h60 = log_height(res_60[k])
        h30_vals.append(h30)
        h60_vals.append(h60)

        # 30 dps column (Y = -4.58): amber_capillary_glow borosilicate tubes (~10^-29 baseline)
        mb.spawn(f"N40_Ferrule30_{k:02d}", ferrule_30_me, coll, loc=(xk, -4.580, z_slab_top + 0.007))
        mb.spawn(f"N40_GlassTube30_{k:02d}", glass_30_me, coll, loc=(xk, -4.580, z_datum + 0.100))
        mb.spawn(f"N40_Cap30_{k:02d}", cap_30_me, coll, loc=(xk, -4.580, z_datum + 0.202))
        mb.cyl(
            f"N40_AmberCapillary_{k:02d}",
            coll,
            loc=(xk, -4.580, z_datum + h30 * 0.5),
            radius=0.0028,
            length=h30,
            mat_key="amber_capillary_glow",
            segments=12,
            axis="Z",
            bevel=0.0,
        )

        # 60 dps column (Y = -4.51, closer to Beat-4 North Cross-Aisle camera): plunged cyan_needle_glow (~10^-59!)
        mb.spawn(f"N40_Ferrule60_{k:02d}", ferrule_60_me, coll, loc=(xk, -4.510, z_slab_top + 0.006))
        mb.spawn(f"N40_GlassSleeve60_{k:02d}", glass_60_me, coll, loc=(xk, -4.510, z_datum + 0.0925))
        mb.spawn(f"N40_Cap60_{k:02d}", cap_60_me, coll, loc=(xk, -4.510, z_datum + 0.187))
        mb.cyl(
            f"N40_CyanNeedle_{k:02d}",
            coll,
            loc=(xk, -4.510, z_datum + h60 * 0.5),
            radius=0.0025,
            length=h60,
            mat_key="cyan_needle_glow",
            segments=12,
            axis="Z",
            bevel=0.0,
        )
        # Fine gold meniscus marker ring at top of each plunged 60-dps needle
        mb.cyl(f"N40_Meniscus60_{k:02d}", coll, (xk, -4.510, z_datum + h60), 0.0042, 0.0022, "gold_foil", segments=14, axis="Z")

    # Vertical Engraved Brass Logarithmic Scale Frame (`10^0 -> 10^-30 -> 10^-60`) at Y = -4.628
    # (Placed cleanly behind both capillary columns so the Beat-4 camera at Y=-3.54 sees both glowing columns framed against the brass scale!)
    y_scale = -4.628
    for sx in (-4.40, -3.52, -2.64):
        mb.box("N40_LogScalePost", coll, (sx, y_scale, z_slab_top + 0.125), (0.016, 0.008, 0.250), "brass", bevel=0.0012)
        for dec_i in range(13):  # 5-decade ticks from 10^-60 up to 10^0
            exp_val = -60.0 + dec_i * 5.0
            tz = z_datum + min(0.236, 0.007 + 0.0036 * (64.5 + exp_val)) if exp_val > -25 else z_datum + log_height(10.0 ** exp_val)
            mb.box("N40_LogTick", coll, (sx, y_scale + 0.005, tz), (0.024, 0.003, 0.0022), "gold_foil", bevel=0.0003)

    # Full-span horizontal brass logarithmic datum bars at 10^-60, 10^-30, and 10^0 top crown
    z_1e60 = z_datum + log_height(1e-60)
    z_1e30 = z_datum + log_height(1e-30)
    z_1e00 = z_slab_top + 0.246
    mb.box("N40_ScaleDatum_1e-60", coll, (xc, y_scale + 0.004, z_1e60), (1.78, 0.004, 0.0045), "brass", bevel=0.0006)
    mb.box("N40_ScaleDatum_1e-30", coll, (xc, y_scale + 0.004, z_1e30), (1.78, 0.004, 0.0045), "brass", bevel=0.0006)
    mb.box("N40_ScaleDatum_1e0_Crown", coll, (xc, y_scale, z_1e00), (1.80, 0.012, 0.012), "brass", bevel=0.0015)

    # Twin Ground Steel Guide Rails (Y = -4.442 & Y = -4.668, Z = 0.948) + End Stanchions
    for r_tag, ry in (("North", -4.442), ("South", -4.668)):
        mb.cyl(f"N40_SteelRail_{r_tag}", coll, (xc, ry, 0.948), 0.007, 1.84, "steel_cable", segments=18, axis="X")
        for rx in (-4.43, -2.61):
            mb.box(f"N40_RailBlock_{r_tag}", coll, (rx, ry, 0.935), (0.026, 0.028, 0.034), "gunmetal", bevel=0.002)

    # Animated Differential Brass Vernier Scanner Bridge (straddling both columns & scale frame cleanly!)
    # Clear internal bridge height Z = 1.192 (>22mm above Z=1.165 scale crown and Z=1.132 tube caps -> zero collision!)
    gantry_root = mb.empty("N40_VernierScannerBridge", coll, loc=(-4.36, yc, 0.948))
    for dy_b in (-4.668 - yc, -4.442 - yc):
        mb.box("N40_GantryShoe", coll, (0.0, dy_b, 0.0), (0.068, 0.030, 0.030), "gunmetal", bevel=0.0025, parent=gantry_root)
        mb.cyl("N40_GantrySleeve", coll, (0.0, dy_b, 0.0), 0.0105, 0.074, "brass", segments=16, axis="X", parent=gantry_root)
        mb.box("N40_GantryPillar", coll, (0.0, dy_b, +0.122), (0.044, 0.022, 0.228), "brass", bevel=0.002, parent=gantry_root)

    mb.box("N40_GantryCrossBeam", coll, (0.0, -0.005, +0.242), (0.064, 0.256, 0.018), "gunmetal", bevel=0.0025, parent=gantry_root)
    mb.box("N40_GantryBrassCrest", coll, (0.0, -0.005, +0.254), (0.052, 0.244, 0.008), "brass", bevel=0.0015, parent=gantry_root)

    # Dual Sapphire Optical Comparator Windows suspended over the 60-dps and 30-dps columns
    for w_tag, wy in (("60dps", -4.510 - yc), ("30dps", -4.580 - yc)):
        mb.cyl(f"N40_LensCollet_{w_tag}", coll, (0.0, wy, +0.226), 0.022, 0.014, "brass", segments=24, axis="Z", parent=gantry_root)
        mb.cyl(f"N40_SapphireWindow_{w_tag}", coll, (0.0, wy, +0.224), 0.018, 0.006, "sapphire_lens", segments=24, axis="Z", parent=gantry_root)
    # Fine optical vernier index hair-rod dropping in the clear aisle between 60-dps (-4.51) and 30-dps (-4.58)
    mb.cyl("N40_VernierIndexRod", coll, (0.0, -4.545 - yc, +0.128), 0.0012, 0.195, "gold_foil", segments=10, axis="Z", bevel=0.0, parent=gantry_root)

    # Twin Rotary Brass Micrometer Drums spinning atop/front of the carriage
    drum_me = mb.knurled_wheel_mesh("N40MicrometerDrum", 0.018, 0.028, "brass", ridges=28, axis="Z")
    drums: list[bpy.types.Object] = []
    for d_tag, dy_d in (("North60", -4.442 - yc), ("CenterDiff", -4.545 - yc)):
        mb.cyl(f"N40_DrumSpindle_{d_tag}", coll, (0.0, dy_d, +0.268), 0.005, 0.040, "gunmetal", segments=12, axis="Z", parent=gantry_root)
        d_obj = mb.spawn(f"N40_MicrometerDrum_{d_tag}", drum_me, coll, loc=(0.0, dy_d, +0.274), parent=gantry_root)
        drums.append(d_obj)

    # Keyframe Sweep across gamma_1 -> gamma_40 (X: -4.36 -> -2.68) during Beat 4 (frames 860..1150)
    gx_start, gx_end = -4.36, -2.68
    drum_rot = 18.0 * 2.0 * math.pi
    for frame, gx, dr in ((1, gx_start, 0.0), (860, gx_start, 0.0), (1150, gx_end, drum_rot), (spec.TOTAL_FRAMES, gx_end, drum_rot)):
        gantry_root.location.x = gx
        gantry_root.keyframe_insert(data_path="location", index=0, frame=frame)
        for sign_i, d_obj in enumerate(drums):
            d_obj.rotation_euler.z = dr * (1.0 if sign_i == 0 else -1.0)
            d_obj.keyframe_insert(data_path="rotation_euler", index=2, frame=frame)

    enforce_bezier_auto_clamped(gantry_root)
    for d_obj in drums:
        enforce_bezier_auto_clamped(d_obj)

    return {
        "zero_pairs": len(h30_vals),
        "h30_range_m": (round(min(h30_vals), 4), round(max(h30_vals), 4)),
        "h60_range_m": (round(min(h60_vals), 4), round(max(h60_vals), 4)),
        "gantry": gantry_root,
    }


# ---------------------------------------------------------------------------
# Public Entry Point
# ---------------------------------------------------------------------------

def build_scientific_mechanisms(
    sc: bpy.types.Scene,
    coll: bpy.types.Collection,
    mats: dict[str, bpy.types.Material],
    tex_dir: Path,
) -> dict[str, Any]:
    """Build all 5 kinetic scientific mechanisms with smooth 1..1440 frame animations."""
    _ = (sc, tex_dir)  # retained in canonical contract signature
    root_coll = ensure_subcollection(coll, "Scientific_Mechanisms")
    mb = MechBuilder(mats)

    c_boards = ensure_subcollection(root_coll, "01_North_Chalkboard_Rig")
    c_left = ensure_subcollection(root_coll, "02_Left_100Zero_Resonator")
    c_center = ensure_subcollection(root_coll, "03_Center_Zeta_Orrery")
    c_right = ensure_subcollection(root_coll, "04_Right_Lean_Chronometer")
    c_n40 = ensure_subcollection(root_coll, "05_Row0_N40_Comparator")

    info_boards = _build_chalkboard_rig(mb, c_boards)
    info_left = _build_left_resonator(mb, c_left)
    info_center = _build_center_orrery(mb, c_center)
    info_right = _build_right_chronometer(mb, c_right)
    info_n40 = _build_n40_comparator(mb, c_n40)

    return {
        "collection": root_coll,
        "object_count": len(mb.created_objects),
        "chalkboard_rig": info_boards,
        "left_resonator": info_left,
        "center_orrery": info_center,
        "right_chronometer": info_right,
        "n40_comparator": info_n40,
    }
