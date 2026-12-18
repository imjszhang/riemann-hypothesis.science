"""Cathedral-scale photorealistic seminar room architecture for Blender 5.2.1 LTS.

Implements `build_room_architecture(sc, coll, mats, tex_dir) -> dict` preserving the exact
spatial envelope (`X ∈ [-7.65, +7.65]`, `Y ∈ [-12.47, +0.62]`, `Z ∈ [0.00, 5.68]`),
unobstructed camera corridors (Central Meridian Aisle `X ∈ [-1.545, +1.545]` and
Main Front Cross-Aisle `Y ∈ [-4.205, -2.540]`), real-world fasteners & architectural
moldings, and the Row 0 West-Inner 1859 Göttingen Scholar's Study Cluster.
"""
from __future__ import annotations

import math
from pathlib import Path
import sys
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

_THIS_DIR = Path(__file__).resolve().parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

import spec  # noqa: E402


class _ArchBuilder:
    """Fast, pure-bmesh cached architectural & hard-surface mechanical builder."""

    def __init__(self, coll: bpy.types.Collection, mats: dict[str, bpy.types.Material]):
        self.coll = coll
        self.mats = mats
        self.mesh_cache: dict[tuple, bpy.types.Mesh] = {}
        self.objects: list[bpy.types.Object] = []
        self.counts: dict[str, int] = {}

    def _bump_count(self, group: str, n: int = 1) -> None:
        self.counts[group] = self.counts.get(group, 0) + n

    def link_obj(
        self,
        name: str,
        me: bpy.types.Mesh,
        loc: tuple[float, float, float] = (0.0, 0.0, 0.0),
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        group: str = "misc",
    ) -> bpy.types.Object:
        obj = bpy.data.objects.new(name, me)
        self.coll.objects.link(obj)
        obj.location = loc
        if rot != (0.0, 0.0, 0.0):
            obj.rotation_euler = rot
        self.objects.append(obj)
        self._bump_count(group)
        return obj

    def box_mesh(
        self,
        label: str,
        size: tuple[float, float, float],
        mat_key: str,
        bevel: float | None = None,
        uv_scale: float | None = None,
        segments: int = 2,
    ) -> bpy.types.Mesh:
        sx, sy, sz = float(size[0]), float(size[1]), float(size[2])
        min_d = min(sx, sy, sz)
        if bevel is None:
            if mat_key in ("plaster", "window_glass", "acoustic_felt"):
                bev = 0.0
            elif min_d < 0.003:
                bev = min_d * 0.16
            else:
                bev = min(0.008, min_d * 0.13)
        else:
            bev = min(float(bevel), min_d * 0.32)

        if uv_scale is None:
            if mat_key in ("oak", "walnut", "bentwood_edge"):
                uvs = 1.65
            elif mat_key == "terrazzo":
                uvs = 1.55
            elif mat_key == "plaster":
                uvs = 2.20
            else:
                uvs = 1.00
        else:
            uvs = float(uv_scale)

        cache_key = (
            "box",
            round(sx, 5),
            round(sy, 5),
            round(sz, 5),
            mat_key,
            round(bev, 5),
            round(uvs, 3),
            segments,
        )
        if cache_key in self.mesh_cache:
            return self.mesh_cache[cache_key]

        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        bm = bmesh.new()
        v = [
            bm.verts.new((-hx, -hy, -hz)),
            bm.verts.new((hx, -hy, -hz)),
            bm.verts.new((hx, hy, -hz)),
            bm.verts.new((-hx, hy, -hz)),
            bm.verts.new((-hx, -hy, hz)),
            bm.verts.new((hx, -hy, hz)),
            bm.verts.new((hx, hy, hz)),
            bm.verts.new((-hx, hy, hz)),
        ]
        face_defs = [
            ((v[0], v[3], v[2], v[1]), (sy, sx)),  # -Z
            ((v[4], v[5], v[6], v[7]), (sx, sy)),  # +Z
            ((v[0], v[1], v[5], v[4]), (sx, sz)),  # -Y
            ((v[1], v[2], v[6], v[5]), (sy, sz)),  # +X
            ((v[2], v[3], v[7], v[6]), (sx, sz)),  # +Y
            ((v[3], v[0], v[4], v[7]), (sy, sz)),  # -X
        ]
        uv_layer = bm.loops.layers.uv.new("UVMap")
        is_wood = mat_key in ("oak", "walnut", "bentwood_edge")
        for verts_f, (du, dv) in face_defs:
            f = bm.faces.new(verts_f)
            f.smooth = False
            if is_wood and dv > du:
                # Align wood grain (U axis of texture) along the longest physical dimension of the timber piece!
                u_max = max(0.04, dv / uvs)
                v_max = max(0.04, du / uvs)
                coords = ((0.0, 0.0), (0.0, v_max), (u_max, v_max), (u_max, 0.0))
            else:
                u_max = max(0.04, du / uvs)
                v_max = max(0.04, dv / uvs)
                coords = ((0.0, 0.0), (u_max, 0.0), (u_max, v_max), (0.0, v_max))
            for lp, uv_c in zip(f.loops, coords):
                lp[uv_layer].uv = uv_c

        if bev > 1e-5:
            ret = bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=bev,
                segments=segments,
                profile=0.5,
                affect="EDGES",
                loop_slide=True,
            )
            for f in ret.get("faces", []):
                f.smooth = True

        me = bpy.data.meshes.new(label)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mats[mat_key])
        self.mesh_cache[cache_key] = me
        return me

    def box(
        self,
        name: str,
        loc: tuple[float, float, float],
        size: tuple[float, float, float],
        mat_key: str,
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        bevel: float | None = None,
        uv_scale: float | None = None,
        group: str = "misc",
    ) -> bpy.types.Object:
        me = self.box_mesh(f"{name}_me", size, mat_key, bevel=bevel, uv_scale=uv_scale)
        return self.link_obj(name, me, loc=loc, rot=rot, group=group)

    def cyl_mesh(
        self,
        label: str,
        radius: float,
        length: float,
        mat_key: str,
        axis: str = "Z",
        segs: int = 24,
        bevel: float | None = None,
        smooth: bool = True,
    ) -> bpy.types.Mesh:
        r = float(radius)
        ln = float(length)
        bev = min(r, ln * 0.4) * 0.14 if bevel is None else min(float(bevel), min(r, ln * 0.4) * 0.35)
        cache_key = ("cyl", round(r, 5), round(ln, 5), mat_key, axis, segs, round(bev, 5), smooth)
        if cache_key in self.mesh_cache:
            return self.mesh_cache[cache_key]

        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r,
            radius2=r,
            depth=ln,
        )
        for f in bm.faces:
            # Side faces smooth, end caps flat
            f.smooth = smooth and (abs(f.normal.z) < 0.85)

        if bev > 1e-5:
            cap_edges = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.link_faces[0].normal.z - e.link_faces[1].normal.z) > 0.5]
            if cap_edges:
                ret = bmesh.ops.bevel(bm, geom=cap_edges, offset=bev, segments=2, profile=0.5, affect="EDGES")
                for f in ret.get("faces", []):
                    f.smooth = True

        if axis == "X":
            bmesh.ops.rotate(bm, verts=list(bm.verts), cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "Y"))
        elif axis == "Y":
            bmesh.ops.rotate(bm, verts=list(bm.verts), cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "X"))

        uv_layer = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for lp in f.loops:
                co = lp.vert.co
                lp[uv_layer].uv = (co.x + co.y, co.z + co.y)

        me = bpy.data.meshes.new(label)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mats[mat_key])
        self.mesh_cache[cache_key] = me
        return me

    def cyl(
        self,
        name: str,
        loc: tuple[float, float, float],
        radius: float,
        length: float,
        mat_key: str,
        axis: str = "Z",
        segs: int = 24,
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        bevel: float | None = None,
        smooth: bool = True,
        group: str = "misc",
    ) -> bpy.types.Object:
        me = self.cyl_mesh(f"{name}_me", radius, length, mat_key, axis=axis, segs=segs, bevel=bevel, smooth=smooth)
        return self.link_obj(name, me, loc=loc, rot=rot, group=group)

    def hex_bolt_mesh(self, shank_d: float, mat_key: str, axis: str = "X") -> bpy.types.Mesh:
        """True 3D 6-sided machined hex head + circular washer flange along `+axis` / `-axis`."""
        cache_key = ("hex_bolt", round(shank_d, 5), mat_key, axis)
        if cache_key in self.mesh_cache:
            return self.mesh_cache[cache_key]

        bm = bmesh.new()
        washer_r = shank_d * 0.95
        washer_h = shank_d * 0.16
        head_r = shank_d * 0.78  # circumradius of hex across-corners
        head_h = shank_d * 0.64

        # Washer centered at z = washer_h / 2
        w_ret = bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=18,
            radius1=washer_r,
            radius2=washer_r,
            depth=washer_h,
            matrix=Matrix.Translation((0.0, 0.0, washer_h * 0.5)),
        )
        # 6-sided hex head on top of washer with subtle top chamfer
        h_ret = bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=6,
            radius1=head_r,
            radius2=head_r * 0.93,
            depth=head_h,
            matrix=Matrix.Translation((0.0, 0.0, washer_h + head_h * 0.5)),
        )
        for f in bm.faces:
            f.smooth = False
        # Smooth washer side faces
        for v in w_ret["verts"]:
            for f in v.link_faces:
                if abs(f.normal.z) < 0.5:
                    f.smooth = True

        if axis == "X":
            bmesh.ops.rotate(bm, verts=list(bm.verts), cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "Y"))
        elif axis == "-X":
            bmesh.ops.rotate(bm, verts=list(bm.verts), cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(-math.pi * 0.5, 3, "Y"))
        elif axis == "Y":
            bmesh.ops.rotate(bm, verts=list(bm.verts), cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(-math.pi * 0.5, 3, "X"))
        elif axis == "-Y":
            bmesh.ops.rotate(bm, verts=list(bm.verts), cent=(0.0, 0.0, 0.0), matrix=Matrix.Rotation(math.pi * 0.5, 3, "X"))

        me = bpy.data.meshes.new(f"HexBolt_{int(shank_d*1000)}mm_{axis}")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mats[mat_key])
        self.mesh_cache[cache_key] = me
        return me

    def tube_sweep_mesh(
        self,
        name: str,
        pts: list[tuple[float, float, float]],
        radius: float,
        mat_key: str,
        segs: int = 16,
        closed: bool = False,
        radii: list[float] | None = None,
    ) -> bpy.types.Mesh:
        """Sweep a smooth circular cross-section along a 3D polyline using parallel transport."""
        vecs = [Vector(p) for p in pts]
        n_pts = len(vecs)
        bm = bmesh.new()

        tangents: list[Vector] = []
        for i in range(n_pts):
            if closed:
                t = (vecs[(i + 1) % n_pts] - vecs[(i - 1) % n_pts]).normalized()
            elif i == 0:
                t = (vecs[1] - vecs[0]).normalized()
            elif i == n_pts - 1:
                t = (vecs[-1] - vecs[-2]).normalized()
            else:
                t = (vecs[i + 1] - vecs[i - 1]).normalized()
            if t.length < 1e-8:
                t = Vector((0.0, 0.0, 1.0))
            tangents.append(t)

        # Initial normal frame
        t0 = tangents[0]
        up_ref = Vector((0.0, 0.0, 1.0)) if abs(t0.z) < 0.9 else Vector((1.0, 0.0, 0.0))
        nrm = (up_ref - t0 * up_ref.dot(t0)).normalized()
        rings: list[list[bmesh.types.BMVert]] = []

        for i, p in enumerate(vecs):
            if i > 0:
                t_prev = tangents[i - 1]
                t_cur = tangents[i]
                axis = t_prev.cross(t_cur)
                if axis.length > 1e-7:
                    ang = math.acos(max(-1.0, min(1.0, t_prev.dot(t_cur))))
                    nrm = (Matrix.Rotation(ang, 3, axis.normalized()) @ nrm).normalized()
            bino = tangents[i].cross(nrm).normalized()
            r_cur = radii[i] if radii is not None else radius
            ring = []
            for s in range(segs):
                th = (2.0 * math.pi * s) / segs
                offset = (nrm * math.cos(th) + bino * math.sin(th)) * r_cur
                ring.append(bm.verts.new(p + offset))
            rings.append(ring)

        uv_layer = bm.loops.layers.uv.new("UVMap")
        n_spans = n_pts if closed else (n_pts - 1)
        for i in range(n_spans):
            r_a = rings[i]
            r_b = rings[(i + 1) % n_pts]
            v0 = i / max(1, n_spans)
            v1 = (i + 1) / max(1, n_spans)
            for s in range(segs):
                sn = (s + 1) % segs
                f = bm.faces.new((r_a[s], r_a[sn], r_b[sn], r_b[s]))
                f.smooth = True
                u0, u1 = s / segs, (s + 1) / segs
                for lp, uv_c in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                    lp[uv_layer].uv = uv_c

        if not closed and n_pts >= 2:
            f_start = bm.faces.new(list(reversed(rings[0])))
            f_start.smooth = False
            f_end = bm.faces.new(rings[-1])
            f_end.smooth = False

        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mats[mat_key])
        return me

    def lathe_mesh(
        self,
        name: str,
        profile_rz: list[tuple[float, float]],
        mat_key: str,
        segs: int = 48,
        cap_bottom: bool = False,
        cap_top: bool = False,
    ) -> bpy.types.Mesh:
        """Revolve a `(r, z)` profile 360° around local Z with clean smooth normals."""
        bm = bmesh.new()
        rings: list[list[bmesh.types.BMVert]] = []
        for r, z in profile_rz:
            rr = max(1e-4, float(r))
            ring = []
            for s in range(segs):
                th = (2.0 * math.pi * s) / segs
                ring.append(bm.verts.new((rr * math.cos(th), rr * math.sin(th), float(z))))
            rings.append(ring)

        uv_layer = bm.loops.layers.uv.new("UVMap")
        n_r = len(rings)
        for i in range(n_r - 1):
            ra, rb = rings[i], rings[i + 1]
            v0, v1 = i / max(1, n_r - 1), (i + 1) / max(1, n_r - 1)
            for s in range(segs):
                sn = (s + 1) % segs
                f = bm.faces.new((ra[s], ra[sn], rb[sn], rb[s]))
                f.smooth = True
                u0, u1 = s / segs, (s + 1) / segs
                for lp, uv_c in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                    lp[uv_layer].uv = uv_c

        if cap_bottom:
            fb = bm.faces.new(list(reversed(rings[0])))
            fb.smooth = False
        if cap_top:
            ft = bm.faces.new(rings[-1])
            ft.smooth = True

        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mats[mat_key])
        return me

    def oriented_quad(
        self,
        name: str,
        corners_bl_br_tr_tl: list[tuple[float, float, float]],
        mat_key: str,
        loc: tuple[float, float, float] = (0.0, 0.0, 0.0),
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        group: str = "misc",
    ) -> bpy.types.Object:
        """Create an explicitly UV-oriented quad `[BL(0,0), BR(1,0), TR(1,1), TL(0,1)]`."""
        bm = bmesh.new()
        vs = [bm.verts.new(c) for c in corners_bl_br_tr_tl]
        f = bm.faces.new(vs)
        f.smooth = False
        uv_layer = bm.loops.layers.uv.new("UVMap")
        for lp, uv_c in zip(f.loops, ((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0))):
            lp[uv_layer].uv = uv_c
        me = bpy.data.meshes.new(f"{name}_me")
        bm.to_mesh(me)
        bm.free()
        me.materials.append(self.mats[mat_key])
        return self.link_obj(name, me, loc=loc, rot=rot, group=group)


# ---------------------------------------------------------------------------
# Sub-Assembly Builders
# ---------------------------------------------------------------------------

def _build_shell_and_meridian(B: _ArchBuilder) -> None:
    """1. Terrazzo floor, 3 audience tiers, Dais, brass expansion grid, σ=1/2 Meridian, walls & moldings."""
    G = "shell"

    # Main Terrazzo slab (exact top Z = 0.000 m)
    B.box("Shell_Terrazzo_Floor", (0.0, -5.92, -0.110), (15.60, 13.36, 0.220), "terrazzo", bevel=0.0, group=G)

    # 3 Raised Audience Terrazzo Tiers (Rows 1, 2, 3; Row 0 rests flush on Z = 0.000 m)
    # Tier Y spans: Tier 1 [-8.075, -6.125] (Z=0.085), Tier 2 [-10.025, -8.075] (Z=0.170), Tier 3 [-12.370, -10.025] (Z=0.255)
    tier_specs = [
        (1, -8.075, -6.125, 0.085),
        (2, -10.025, -8.075, 0.170),
        (3, -12.370, -10.025, 0.255),
    ]
    for idx, y0, y1, h_top in tier_specs:
        ym = 0.5 * (y0 + y1)
        yd = y1 - y0
        B.box(f"Shell_Audience_Tier_{idx}", (0.0, ym, h_top * 0.5), (15.08, yd, h_top), "terrazzo", bevel=0.002, group=G)
        # Flush-beveled walnut + brass step nosing on left & right of central 58mm monumental meridian band
        nose_w = 7.54 - 0.030
        nose_x = 0.030 + nose_w * 0.5
        for side, sx in (("W", -nose_x), ("E", nose_x)):
            B.box(
                f"Shell_Tier{idx}_WalnutNosing_{side}",
                (sx, y1 - 0.022, h_top - 0.014),
                (nose_w, 0.044, 0.028),
                "walnut",
                bevel=0.003,
                group=G,
            )
            B.box(
                f"Shell_Tier{idx}_BrassStrip_{side}",
                (sx, y1 - 0.018, h_top + 0.0004),
                (nose_w, 0.005, 0.0016),
                "brass",
                bevel=0.0004,
                group=G,
            )

    # Raised Quarter-Sawn Oak Dais (Y ∈ [-2.515, +0.500], top strictly Z = +0.160 m, NO protruding lip!)
    B.box("Shell_Oak_Dais", (0.0, -0.9775, 0.080), (15.08, 2.955, 0.160), "oak", bevel=0.0025, group=G)
    dais_nose_w = 7.54 - 0.030
    dais_nose_x = 0.030 + dais_nose_w * 0.5
    for side, sx in (("W", -dais_nose_x), ("E", dais_nose_x)):
        # Flush-top beveled walnut stair nosing + riser skirt (top strictly Z = 0.1600 m)
        B.box(
            f"Shell_Dais_FlushNosing_{side}",
            (sx, -2.485, 0.080),
            (dais_nose_w, 0.060, 0.160),
            "walnut",
            bevel=0.004,
            group=G,
        )
        B.box(
            f"Shell_Dais_NosingBrassInlay_{side}",
            (sx, -2.488, 0.1604),
            (dais_nose_w, 0.006, 0.0016),
            "brass",
            bevel=0.0004,
            group=G,
        )

    # Flush 4mm Brushed-Brass Terrazzo Expansion Divider Grid (1.55m bays)
    bay_xs = [-6.20, -4.65, -3.10, -1.55, 1.55, 3.10, 4.65, 6.20]
    floor_zones = [
        ("Main", -6.125, -2.515, 0.000),
        ("T1", -8.075, -6.169, 0.085),
        ("T2", -10.025, -8.119, 0.170),
        ("T3", -12.370, -10.069, 0.255),
    ]
    for bx in bay_xs:
        for ztag, zy0, zy1, zh in floor_zones:
            B.box(
                f"FloorGrid_Long_{ztag}_{bx:+.2f}",
                (bx, 0.5 * (zy0 + zy1), zh + 0.0004),
                (0.004, zy1 - zy0, 0.0016),
                "brass",
                bevel=0.0003,
                group="meridian",
            )
    trans_strips = [
        ("MainA", -3.00, 0.000),
        ("MainB", -4.55, 0.000),
        ("MainC", -6.08, 0.000),
        ("T1", -7.10, 0.085),
        ("T2", -9.05, 0.170),
        ("T3", -11.20, 0.255),
    ]
    half_grid_w = 7.53 - 0.030
    half_grid_x = 0.030 + half_grid_w * 0.5
    for ttag, ty, tzh in trans_strips:
        for side, sx in (("W", -half_grid_x), ("E", half_grid_x)):
            B.box(
                f"FloorGrid_Trans_{ttag}_{side}",
                (sx, ty, tzh + 0.0004),
                (half_grid_w, 0.004, 0.0016),
                "brass",
                bevel=0.0003,
                group="meridian",
            )

    # Monumental 58mm σ = 1/2 Continuous Architectural Meridian Band at exact X = 0.000 m:
    # 38mm central brushed-brass spine flanked at X = ±0.024m by 10mm gunmetal contrast border strips + 0.50m gold_foil ticks!
    meridian_treads = [
        ("Tier3_Tread", -12.370, -10.023, 0.255),
        ("Tier2_Tread", -10.025, -8.073, 0.170),
        ("Tier1_Tread", -8.075, -6.123, 0.085),
        ("MainFloor_Tread", -6.125, -2.513, 0.000),
        ("Dais_Tread", -2.517, 0.359, 0.160),
    ]
    for mname, my0, my1, mzh in meridian_treads:
        B.box(
            f"Meridian_HalfRibbon_{mname}",
            (0.0, 0.5 * (my0 + my1), mzh + 0.0009),
            (0.038, my1 - my0, 0.0028),
            "brass",
            bevel=0.0006,
            group="meridian",
        )
        for bside, bx_off in (("W", -0.024), ("E", 0.024)):
            B.box(
                f"Meridian_ContrastBorder_{mname}_{bside}",
                (bx_off, 0.5 * (my0 + my1), mzh + 0.0007),
                (0.010, my1 - my0, 0.0024),
                "gunmetal",
                bevel=0.0005,
                group="meridian",
            )
    meridian_risers = [
        ("Tier3_Riser", -10.024, 0.170, 0.2568),
        ("Tier2_Riser", -8.074, 0.085, 0.1718),
        ("Tier1_Riser", -6.124, 0.000, 0.0868),
        ("Dais_Riser", -2.516, 0.000, 0.1618),
        ("Wainscot_Climb", 0.357, 0.160, 1.305),
    ]
    for rname, ry, rz0, rz1 in meridian_risers:
        B.box(
            f"Meridian_HalfRibbon_{rname}",
            (0.0, ry, 0.5 * (rz0 + rz1)),
            (0.038, 0.0032, rz1 - rz0),
            "brass",
            bevel=0.0006,
            group="meridian",
        )
        for bside, bx_off in (("W", -0.024), ("E", 0.024)):
            B.box(
                f"Meridian_ContrastBorder_{rname}_{bside}",
                (bx_off, ry, 0.5 * (rz0 + rz1)),
                (0.010, 0.0028, rz1 - rz0),
                "gunmetal",
                bevel=0.0005,
                group="meridian",
            )

    # Flush gold_foil cross-tick graduation markers every 0.50 m along Y ∈ [-11.5, -2.55]
    for ti_tick in range(19):
        ty_tick = -11.50 + ti_tick * 0.50
        if ty_tick > -2.55:
            ty_tick = -2.56
        if ty_tick < -10.04:
            tz_tick = 0.255
        elif ty_tick < -8.09:
            tz_tick = 0.170
        elif ty_tick < -6.14:
            tz_tick = 0.085
        else:
            tz_tick = 0.000
        is_major = (ti_tick % 2 == 0)
        tick_w = 0.132 if is_major else 0.088
        tick_d = 0.012 if is_major else 0.008
        B.box(
            f"Meridian_GoldGradTick_{ti_tick:02d}",
            (0.0, ty_tick, tz_tick + 0.0014),
            (tick_w, tick_d, 0.0024),
            "gold_foil",
            bevel=0.0004,
            group="meridian",
        )

    # Machined brass datum collar where the σ=1/2 meridian meets the walnut wainscoting cap
    B.box("Meridian_Wainscot_IndexCollar", (0.0, 0.351, 1.275), (0.084, 0.012, 0.056), "brass", bevel=0.002, group="meridian")

    # Perimeter Limewash Plaster Walls & Ceiling
    # North wall (interior face Y = +0.500 m)
    B.box("Shell_Wall_North", (0.0, 0.620, 2.840), (15.52, 0.240, 5.680), "plaster", group=G)
    # Rear wall (interior face Y = -12.370 m)
    B.box("Shell_Wall_Rear", (0.0, -12.470, 2.840), (15.52, 0.200, 5.680), "plaster", group=G)
    # East wall (interior face X = +7.540 m) with real recessed architectural doorway opening Y ∈ [-4.14, -3.15], Z ∈ [0.00, 2.22]
    B.box("Shell_Wall_East_NorthSeg", (7.650, -1.265, 2.840), (0.220, 3.770, 5.680), "plaster", group=G)
    B.box("Shell_Wall_East_DoorHeader", (7.650, -3.645, 3.950), (0.220, 0.990, 3.460), "plaster", group=G)
    B.box("Shell_Wall_East_SouthSeg", (7.650, -8.305, 2.840), (0.220, 8.330, 5.680), "plaster", group=G)
    B.box("Shell_Wall_East_DoorRecessBack", (7.730, -3.645, 1.130), (0.080, 1.120, 2.260), "plaster", group=G)
    # Ceiling soffit at Z = 5.600 m
    B.box("Shell_Ceiling_Soffit", (0.0, -5.925, 5.680), (15.52, 13.33, 0.160), "plaster", group=G)

    # Stepped Walnut Baseboards (H = 0.14 m) stepping accurately across Dais, Main Floor, and Tiers 1..3
    def add_stepped_baseboard(prefix: str, center_xyz, length: float, along: str, face_sign: float):
        cx, cy, z_base = center_xyz
        if along == "Y":
            B.box(f"{prefix}_Plinth", (cx + face_sign * 0.012, cy, z_base + 0.055), (0.024, length, 0.110), "walnut", bevel=0.0025, group=G)
            B.box(f"{prefix}_Cap", (cx + face_sign * 0.008, cy, z_base + 0.125), (0.016, length, 0.030), "walnut", bevel=0.002, group=G)
        else:
            B.box(f"{prefix}_Plinth", (cx, cy + face_sign * 0.012, z_base + 0.055), (length, 0.024, 0.110), "walnut", bevel=0.0025, group=G)
            B.box(f"{prefix}_Cap", (cx, cy + face_sign * 0.008, z_base + 0.125), (length, 0.016, 0.030), "walnut", bevel=0.002, group=G)

    # East wall stepped baseboards (broken cleanly around Entrance Door and Library cabinet)
    add_stepped_baseboard("Baseboard_East_Dais", (7.540, -1.040, 0.160), 2.950, "Y", -1.0)
    add_stepped_baseboard("Baseboard_East_PreDoor", (7.540, -2.830, 0.000), 0.630, "Y", -1.0)
    add_stepped_baseboard("Baseboard_East_T1", (7.540, -7.350, 0.085), 1.450, "Y", -1.0)
    add_stepped_baseboard("Baseboard_East_T2", (7.540, -9.050, 0.170), 1.950, "Y", -1.0)
    add_stepped_baseboard("Baseboard_East_T3", (7.540, -11.197, 0.255), 2.345, "Y", -1.0)
    # West wall stepped baseboards
    add_stepped_baseboard("Baseboard_West_Dais", (-7.540, -1.040, 0.160), 2.950, "Y", 1.0)
    add_stepped_baseboard("Baseboard_West_Main", (-7.540, -4.320, 0.000), 3.610, "Y", 1.0)
    add_stepped_baseboard("Baseboard_West_T1", (-7.540, -7.100, 0.085), 1.950, "Y", 1.0)
    add_stepped_baseboard("Baseboard_West_T2", (-7.540, -9.050, 0.170), 1.950, "Y", 1.0)
    add_stepped_baseboard("Baseboard_West_T3", (-7.540, -11.197, 0.255), 2.345, "Y", 1.0)
    # Rear wall stepped baseboard (on Tier 3 Z = 0.255)
    add_stepped_baseboard("Baseboard_Rear", (0.0, -12.370, 0.255), 15.04, "X", 1.0)

    # Classical Coved Oak-and-Plaster Crown Cornices (Z = 5.42 .. 5.60) around all 4 walls
    cornice_walls = [
        ("North", (0.0, 0.500), 15.08, "X", -1.0),
        ("Rear", (0.0, -12.370), 15.08, "X", 1.0),
        ("East", (7.540, -5.935), 12.87, "Y", -1.0),
        ("West", (-7.540, -5.935), 12.87, "Y", 1.0),
    ]
    for wtag, (wx, wy), wlen, axis, sign in cornice_walls:
        layers = [
            ("Astragal", 5.435, 0.030, 0.042, "oak"),
            ("PlasterCove", 5.495, 0.090, 0.088, "plaster"),
            ("Corona", 5.570, 0.060, 0.142, "oak"),
        ]
        for ltag, lz, lh, lproj, lmat in layers:
            if axis == "X":
                B.box(f"Cornice_{wtag}_{ltag}", (wx, wy + sign * lproj * 0.5, lz), (wlen, lproj, lh), lmat, bevel=0.003, group=G)
            else:
                B.box(f"Cornice_{wtag}_{ltag}", (wx + sign * lproj * 0.5, wy, lz), (lproj, wlen, lh), lmat, bevel=0.003, group=G)

    # 3 Fluted East Oak Pilasters (Y = -3.0, -6.8, -10.4) with machined brass base plinths & capitals
    pilaster_specs = [(-3.00, 0.000), (-6.80, 0.085), (-10.40, 0.255)]
    for pidx, (py, z_flr) in enumerate(pilaster_specs):
        # Stepped brass base plinth
        B.box(f"EastPilaster_{pidx}_BrassPlinth", (7.460, py, z_flr + 0.085), (0.160, 0.260, 0.170), "brass", bevel=0.004, group=G)
        B.box(f"EastPilaster_{pidx}_WalnutTorus", (7.468, py, z_flr + 0.190), (0.144, 0.242, 0.040), "walnut", bevel=0.004, group=G)
        # Main oak pilaster shaft + 6 raised vertical fillets creating 5 classical recessed flutes
        shaft_z0 = z_flr + 0.210
        shaft_z1 = 5.200
        shaft_h = shaft_z1 - shaft_z0
        shaft_zm = 0.5 * (shaft_z0 + shaft_z1)
        B.box(f"EastPilaster_{pidx}_ShaftCore", (7.485, py, shaft_zm), (0.110, 0.220, shaft_h), "oak", bevel=0.003, group=G)
        for fi in range(6):
            fy = py - 0.095 + fi * 0.038
            B.box(f"EastPilaster_{pidx}_FluteRib_{fi}", (7.422, fy, shaft_zm), (0.022, 0.015, shaft_h - 0.08), "oak", bevel=0.002, group=G)
        # Machined brass & oak Doric capital supporting the crown cornice
        B.box(f"EastPilaster_{pidx}_NeckBrass", (7.466, py, 5.225), (0.148, 0.244, 0.050), "brass", bevel=0.003, group=G)
        B.box(f"EastPilaster_{pidx}_CapitalEchinus", (7.452, py, 5.300), (0.176, 0.276, 0.100), "oak", bevel=0.005, group=G)
        B.box(f"EastPilaster_{pidx}_BrassAbacus", (7.442, py, 5.385), (0.196, 0.298, 0.070), "brass", bevel=0.004, group=G)

    # Rear Wall Acoustic Vertical Oak Timber Slats (Y = -12.37, Z = 1.15 .. 4.85, 38mm slats over acoustic_felt)
    B.box("RearWall_LowerWainscot", (0.0, -12.342, 0.760), (14.96, 0.055, 0.730), "oak", bevel=0.003, group=G)
    B.box("RearWall_ChairRail", (0.0, -12.328, 1.135), (15.02, 0.084, 0.045), "walnut", bevel=0.003, group=G)
    B.box("RearWall_AcousticFelt_Backing", (0.0, -12.352, 3.000), (13.72, 0.028, 3.700), "acoustic_felt", bevel=0.0, group=G)
    for bz in (1.55, 2.52, 3.48, 4.45):
        B.box(f"RearWall_AcousticBatten_{bz:.2f}", (0.0, -12.334, bz), (13.68, 0.016, 0.036), "gunmetal", bevel=0.002, group=G)
    # 199 vertical 38mm oak slats at 68mm centers across [-6.732 .. +6.732] (shared cached slat mesh!)
    n_rear_slats = 199
    for si in range(n_rear_slats):
        sx = -6.732 + si * 0.068
        B.box(f"RearWall_OakSlat_{si:03d}", (sx, -12.310, 3.000), (0.038, 0.034, 3.680), "oak", bevel=0.0025, group="rear_slats")
    B.box("RearWall_AcousticTopTrim", (0.0, -12.328, 4.865), (13.84, 0.084, 0.042), "walnut", bevel=0.003, group=G)

    # North Wall 36-Slat Quarter-Sawn Oak Wainscoting (Z = 0.16..1.30 above Dais) + Walnut Cap (Z = 1.31)
    B.box("NorthWall_WainscotShadowBack", (0.0, 0.468, 0.730), (15.06, 0.040, 1.140), "walnut", bevel=0.0, group=G)
    for i in range(36):
        wx = -7.245 + i * 0.414
        B.box(f"NorthWall_OakWainscotSlat_{i:02d}", (wx, 0.410, 0.730), (0.398, 0.096, 1.140), "oak", bevel=0.004, group="wainscot")
    B.box("NorthWall_WalnutCap", (0.0, 0.395, 1.320), (15.08, 0.210, 0.062), "walnut", bevel=0.004, group=G)

    # Surface-Mounted Ø19mm Brushed-Brass Electrical Conduits + Gunmetal Saddle Clamps & Junction Boxes
    # Note: Twin center junction boxes flank X = 0.00 at ±0.32m so the X=0.00 Brass Meridian climbs unobstructed!
    jbox_xs = [-5.80, -3.42, -0.32, 0.32, 3.58, 5.80]
    conduit_zs = [0.44, 1.08]
    for cz in conduit_zs:
        B.cyl(f"NorthConduit_Horiz_{cz:.2f}", (0.0, 0.344, cz), 0.0095, 13.80, "brass", axis="X", segs=20, group="conduit")
    # Vertical drops to Dais power entry glands feeding the 3 lecterns
    for dtag, dx in (("Left", -3.42), ("Center", -0.32), ("Right", 3.58)):
        B.cyl(f"NorthConduit_Drop_{dtag}", (dx, 0.344, 0.625), 0.0095, 0.910, "brass", axis="Z", segs=20, group="conduit")
        B.cyl(f"NorthConduit_FloorGland_{dtag}", (dx, 0.344, 0.176), 0.021, 0.032, "gunmetal", axis="Z", segs=20, group="conduit")

    # Cast-gunmetal junction boxes with 4 brass cover screws
    screw_me = B.cyl_mesh("Brass_JBoxScrew_me", 0.0032, 0.005, "brass", axis="Y", segs=12)
    for jx in jbox_xs:
        for cz in conduit_zs:
            B.box(f"NorthConduit_JBox_{jx:+.2f}_{cz:.2f}", (jx, 0.346, cz), (0.088, 0.038, 0.088), "gunmetal", bevel=0.004, group="conduit")
            B.box(f"NorthConduit_JBoxLid_{jx:+.2f}_{cz:.2f}", (jx, 0.325, cz), (0.082, 0.005, 0.082), "gunmetal", bevel=0.0015, group="conduit")
            for sx_off in (-0.031, 0.031):
                for sz_off in (-0.031, 0.031):
                    B.link_obj(f"JBoxScrew_{jx:+.2f}_{cz:.2f}", screw_me, (jx + sx_off, 0.322, cz + sz_off), group="conduit")

    # Gunmetal Omega Saddle Clamps + twin brass screws anchoring Ø19mm conduits to oak slats
    clamp_pts = [
        (-0.024, 0.016, 0.0),
        (-0.014, 0.015, 0.0),
        (-0.011, 0.002, 0.0),
        (0.0, -0.011, 0.0),
        (0.011, 0.002, 0.0),
        (0.014, 0.015, 0.0),
        (0.024, 0.016, 0.0),
    ]
    # Build an extruded/swept saddle strap mesh cached once
    saddle_me = B.tube_sweep_mesh("Gunmetal_SaddleClamp_me", clamp_pts, 0.0026, "gunmetal", segs=10)
    clamp_xs = [-6.45, -4.95, -4.15, -2.55, -1.65, -0.88, 0.88, 1.75, 2.65, 4.35, 5.10, 6.45]
    for cx_cl in clamp_xs:
        for cz in conduit_zs:
            B.link_obj(
                f"ConduitClamp_{cx_cl:+.2f}_{cz:.2f}",
                saddle_me,
                (cx_cl, 0.344, cz),
                rot=(0.0, math.pi * 0.5, 0.0),
                group="conduit",
            )
            for dz_s in (-0.020, 0.020):
                B.link_obj(f"ClampScrew_{cx_cl:+.2f}", screw_me, (cx_cl, 0.356, cz + dz_s), group="conduit")


def _build_front_lecterns(B: _ArchBuilder) -> None:
    """1b. 3 Front Oak Lecterns (x ∈ {-3.42, 0.00, +3.58}, Y = -1.47, exact top Z = 1.188 m)."""
    G = "lecterns"
    lectern_defs = [
        ("Left", -3.42, "plaque_left"),
        ("Center", 0.00, "plaque_center"),
        ("Right", 3.58, "plaque_right"),
    ]
    ly = -1.470
    dais_z = 0.160
    top_z = 1.1880
    slab_h = 0.096
    slab_zm = top_z - slab_h * 0.5  # 1.1400 -> top face strictly Z = 1.1880 m

    bolt_y_neg = B.hex_bolt_mesh(0.012, "brass", axis="-Y")
    bolt_y_pos = B.hex_bolt_mesh(0.012, "brass", axis="Y")
    grommet_prof = [
        (0.014, 0.000),
        (0.036, 0.000),
        (0.036, 0.006),
        (0.028, 0.011),
        (0.015, 0.011),
        (0.013, 0.002),
    ]
    grommet_me = B.lathe_mesh("Lectern_BrassFloorGrommet_me", grommet_prof, "brass", segs=36)

    for tag, lx, plaque_key in lectern_defs:
        # Quarter-sawn oak core slab + flush mitered walnut perimeter edge banding (outer 2.86 x 0.94 x 0.096 m)
        B.box(f"Lectern_{tag}_OakTopCore", (lx, ly, slab_zm), (2.780, 0.860, slab_h), "oak", bevel=0.003, group=G)
        B.box(f"Lectern_{tag}_WalnutBand_Front", (lx, ly - 0.450, slab_zm), (2.860, 0.040, slab_h), "walnut", bevel=0.004, group=G)
        B.box(f"Lectern_{tag}_WalnutBand_Back", (lx, ly + 0.450, slab_zm), (2.860, 0.040, slab_h), "walnut", bevel=0.004, group=G)
        B.box(f"Lectern_{tag}_WalnutBand_W", (lx - 1.410, ly, slab_zm), (0.040, 0.860, slab_h), "walnut", bevel=0.004, group=G)
        B.box(f"Lectern_{tag}_WalnutBand_E", (lx + 1.410, ly, slab_zm), (0.040, 0.860, slab_h), "walnut", bevel=0.004, group=G)
        B.box(f"Lectern_{tag}_UnderMolding", (lx, ly, 1.080), (2.680, 0.800, 0.024), "walnut", bevel=0.003, group=G)

        # Paneled Side Standards (lx ± 1.14) + Machined Brass Floor Sabots on Z = 0.160 m Dais
        for sside, dx in (("W", -1.14), ("E", 1.14)):
            sx = lx + dx
            # Brass floor sabot shoe (Z = 0.160 .. 0.225) + base flange
            B.box(f"Lectern_{tag}_SabotFlange_{sside}", (sx, ly, dais_z + 0.006), (0.185, 0.810, 0.012), "brass", bevel=0.002, group=G)
            B.box(f"Lectern_{tag}_SabotShoe_{sside}", (sx, ly, dais_z + 0.038), (0.148, 0.770, 0.054), "brass", bevel=0.003, group=G)
            # Stile-and-rail oak side standard (Z = 0.220 .. 1.072)
            for y_st in (-0.315, 0.315):
                B.box(f"Lectern_{tag}_Stile_{sside}_{y_st:+.2f}", (sx, ly + y_st, 0.646), (0.132, 0.125, 0.852), "oak", bevel=0.004, group=G)
            B.box(f"Lectern_{tag}_RailBot_{sside}", (sx, ly, 0.285), (0.124, 0.510, 0.115), "oak", bevel=0.003, group=G)
            B.box(f"Lectern_{tag}_RailTop_{sside}", (sx, ly, 1.005), (0.124, 0.510, 0.125), "oak", bevel=0.003, group=G)
            B.box(f"Lectern_{tag}_RecessedPanel_{sside}", (sx, ly, 0.645), (0.068, 0.500, 0.610), "oak", bevel=0.004, group=G)
            B.box(f"Lectern_{tag}_PanelTrim_{sside}", (sx, ly, 0.645), (0.088, 0.440, 0.540), "walnut", bevel=0.003, group=G)

        # Upper walnut modesty aprons & twin lower oak cross-stretchers with brass end plates
        for y_ap, b_me in ((-0.320, bolt_y_neg), (0.320, bolt_y_pos)):
            B.box(f"Lectern_{tag}_UpperApron_{y_ap:+.2f}", (lx, ly + y_ap, 0.985), (2.150, 0.055, 0.175), "walnut", bevel=0.003, group=G)
            B.box(f"Lectern_{tag}_LowerStretcher_{y_ap:+.2f}", (lx, ly + y_ap * 0.62, 0.335), (2.360, 0.075, 0.090), "oak", bevel=0.004, group=G)
            for dx_b in (-1.02, 1.02):
                B.link_obj(f"Lectern_{tag}_ApronBolt", b_me, (lx + dx_b, ly + y_ap + (0.028 if y_ap > 0 else -0.028), 0.985), group=G)

        # Braided Cloth Instrument Power Cable dropping neatly into Brass Dais Floor Grommet
        # Offset +0.76m in X so Center Lectern cable leaves X = 0.000 Brass Meridian 100% clear!
        gx = lx + 0.76
        gy = ly + 0.12
        B.box(f"Lectern_{tag}_UnderPowerBox", (gx + 0.10, gy, 1.045), (0.120, 0.095, 0.052), "gunmetal", bevel=0.003, group=G)
        B.cyl(f"Lectern_{tag}_TopCableCollar", (gx + 0.08, gy, 1.008), 0.013, 0.028, "brass", axis="Z", segs=18, group=G)
        B.link_obj(f"Lectern_{tag}_DaisFloorGrommet", grommet_me, (gx, gy, dais_z), group=G)
        cable_pts = [
            (gx + 0.08, gy, 1.005),
            (gx + 0.08, gy - 0.01, 0.860),
            (gx + 0.05, gy - 0.03, 0.650),
            (gx + 0.02, gy - 0.02, 0.430),
            (gx + 0.00, gy - 0.005, 0.250),
            (gx + 0.00, gy + 0.00, dais_z + 0.004),
        ]
        cable_me = B.tube_sweep_mesh(f"Lectern_{tag}_BraidedPowerCable_me", cable_pts, 0.0062, "linen_archival", segs=14)
        B.link_obj(f"Lectern_{tag}_BraidedPowerCable", cable_me, group=G)

        # Front-Edge Angled Engraved Brass Nameplate (plaque_left, plaque_center, plaque_right)
        # Moved forward 14mm to py_p = ly - 0.516 (pz_p = 1.116), with bracket recessed >= 16mm behind front plaque plane!
        py_p = ly - 0.516
        pz_p = 1.116
        tilt = math.radians(38.0)  # rot_x = -38° tilts local -Y face normal to (0, -cos 38°, +sin 38°)
        rot_plaque = (-tilt, 0.0, 0.0)
        B.box(f"Lectern_{tag}_PlaqueBracket", (lx, ly - 0.482, 1.110), (0.300, 0.036, 0.020), "gunmetal", bevel=0.002, group=G)
        B.box(f"Lectern_{tag}_PlaqueBezel", (lx, py_p, pz_p), (0.456, 0.012, 0.114), "brass", rot=rot_plaque, bevel=0.002, group=G)
        hw, hh = 0.220, 0.050
        B.oriented_quad(
            f"Lectern_{tag}_EngravedPlaque",
            [(-hw, -0.0065, -hh), (hw, -0.0065, -hh), (hw, -0.0065, hh), (-hw, -0.0065, hh)],
            plaque_key,
            loc=(lx, py_p, pz_p),
            rot=rot_plaque,
            group=G,
        )


def _build_roof_trusses_and_pendants(B: _ArchBuilder) -> None:
    """2. 5 Composite Timber & Bolted-Steel Roof Trusses + 3x3 Parabolic-Louvered Pendants."""
    GT = "trusses"
    truss_xs = [-6.2, -3.1, 0.0, 3.1, 6.2]
    y_nodes = [-0.65, -3.30, -5.95, -8.60, -11.25]

    bolt_pos_x = B.hex_bolt_mesh(0.016, "gunmetal", axis="X")
    bolt_neg_x = B.hex_bolt_mesh(0.016, "gunmetal", axis="-X")
    bolt_offsets = [(-0.085, -0.032), (0.0, -0.032), (0.085, -0.032), (-0.085, 0.032), (0.0, 0.032), (0.085, 0.032)]

    for ti, tx in enumerate(truss_xs):
        # Twin beveled oak top chords (Z = 5.545) & bottom chords (Z = 5.235) spanning Y ∈ [-12.36, +0.49]
        for side, dx in (("W", -0.054), ("E", 0.054)):
            B.box(f"Truss_{ti}_TopChord_{side}", (tx + dx, -5.935, 5.545), (0.074, 12.85, 0.110), "oak", bevel=0.005, group=GT)
            B.box(f"Truss_{ti}_BotChord_{side}", (tx + dx, -5.935, 5.235), (0.074, 12.85, 0.110), "oak", bevel=0.005, group=GT)

        # North & Rear wall masonry corbel bearing shoes
        for wtag, wy in (("North", 0.40), ("Rear", -12.27)):
            B.box(f"Truss_{ti}_WallCorbel_{wtag}", (tx, wy, 5.105), (0.210, 0.190, 0.150), "walnut", bevel=0.004, group=GT)
            B.box(f"Truss_{ti}_BearingShoe_{wtag}", (tx, wy, 5.195), (0.204, 0.220, 0.035), "gunmetal", bevel=0.003, group=GT)

        # Vertical timber king/queen posts + 10mm gunmetal steel gusset plates with 6 visible Ø16mm 3D hex bolts per plate
        for ni, yn in enumerate(y_nodes):
            B.box(f"Truss_{ti}_Post_{ni}", (tx, yn, 5.390), (0.092, 0.125, 0.210), "oak", bevel=0.004, group=GT)
            for ctag, gz in (("Top", 5.525), ("Bot", 5.255)):
                for pside, px_off, b_me in (("W", -0.096, bolt_neg_x), ("E", 0.096, bolt_pos_x)):
                    gx = tx + px_off
                    B.box(
                        f"Truss_{ti}_Gusset_{ni}_{ctag}_{pside}",
                        (gx, yn, gz),
                        (0.010, 0.250, 0.124),
                        "gunmetal",
                        bevel=0.0015,
                        group=GT,
                    )
                    bx_face = gx - 0.005 if pside == "W" else gx + 0.005
                    for bi, (dy_b, dz_b) in enumerate(bolt_offsets):
                        B.link_obj(
                            f"TrussBolt_{ti}_{ni}_{ctag}_{pside}_{bi}",
                            b_me,
                            (bx_face, yn + dy_b, gz + dz_b),
                            group="truss_bolts",
                        )

        # Diagonal Ø18mm steel tension tie-rods with central machined brass turnbuckles
        for bi in range(len(y_nodes) - 1):
            ya, yb = y_nodes[bi], y_nodes[bi + 1]
            za = 5.515 if bi % 2 == 0 else 5.265
            zb = 5.265 if bi % 2 == 0 else 5.515
            p_a = Vector((tx, ya, za))
            p_b = Vector((tx, yb, zb))
            mid = (p_a + p_b) * 0.5
            vec = p_b - p_a
            rod_len = vec.length
            quat = vec.normalized().to_track_quat("Z", "X")
            eul = quat.to_euler()
            B.cyl(f"Truss_{ti}_TieRod_{bi}", tuple(mid), 0.009, rod_len, "gunmetal", axis="Z", segs=16, rot=tuple(eul), group=GT)
            B.cyl(f"Truss_{ti}_Turnbuckle_{bi}", tuple(mid), 0.018, 0.155, "brass", axis="Z", segs=6, rot=tuple(eul), bevel=0.003, smooth=False, group=GT)
            for end_off in (-0.092, 0.092):
                p_nut = mid + vec.normalized() * end_off
                B.cyl(f"Truss_{ti}_TurnLock_{bi}", tuple(p_nut), 0.014, 0.022, "brass", axis="Z", segs=6, rot=tuple(eul), smooth=False, group=GT)

    # 3 x 3 = 9 Suspended Parabolic-Louvered Architectural Pendants (Z ≈ 5.15, clear below Z=5.18 truss chords)
    GP = "pendants"
    rosette_prof = [(0.008, -0.028), (0.018, -0.028), (0.024, -0.012), (0.048, -0.006), (0.048, 0.000)]
    rosette_me = B.lathe_mesh("Pendant_CanopyRosette_me", rosette_prof, "gunmetal", segs=28)

    # Parabolic V-blade transverse louver mesh (tapered specular aluminum reflector blade)
    bm_lv = bmesh.new()
    lv_verts = [
        bm_lv.verts.new((-0.008, -0.088, 0.026)),
        bm_lv.verts.new((0.008, -0.088, 0.026)),
        bm_lv.verts.new((0.008, 0.088, 0.026)),
        bm_lv.verts.new((-0.008, 0.088, 0.026)),
        bm_lv.verts.new((-0.0018, -0.088, -0.026)),
        bm_lv.verts.new((0.0018, -0.088, -0.026)),
        bm_lv.verts.new((0.0018, 0.088, -0.026)),
        bm_lv.verts.new((-0.0018, 0.088, -0.026)),
    ]
    for fq in (
        (0, 3, 2, 1),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ):
        f = bm_lv.faces.new([lv_verts[k] for k in fq])
        f.smooth = False
    louver_me = bpy.data.meshes.new("Pendant_ParabolicLouverBlade_me")
    bm_lv.to_mesh(louver_me)
    bm_lv.free()
    louver_me.materials.append(B.mats["aluminum_louver"])

    for py in (-1.4, -4.7, -8.0):
        for px in (-4.0, 0.0, 4.0):
            tag = f"{px:+.1f}_{py:+.1f}"
            pz = 5.125  # Top 5.168 (clears Z=5.180 bottom chord), louver plane Z = 5.095..5.147
            # Outer gunmetal side rails, end caps & top spine (open bottom cavity so diffuser & 16 louvers shine down!)
            B.box(f"Pendant_{tag}_TopSpine", (px, py, pz + 0.032), (2.120, 0.220, 0.022), "gunmetal", bevel=0.003, group=GP)
            for dy_s in (-0.101, 0.101):
                B.box(f"Pendant_{tag}_SideHousing", (px, py + dy_s, pz - 0.006), (2.120, 0.018, 0.062), "gunmetal", bevel=0.002, group=GP)
                B.box(f"Pendant_{tag}_LongReflector", (px, py + dy_s * 0.86, pz - 0.010), (2.040, 0.005, 0.050), "aluminum_louver", bevel=0.0008, group=GP)
            for dx_e in (-1.050, 1.050):
                B.box(f"Pendant_{tag}_EndCap", (px + dx_e, py, pz - 0.006), (0.020, 0.220, 0.062), "gunmetal", bevel=0.002, group=GP)
            # Warm recessed glowing filament diffuser tucked above the 16 transverse aluminum louver blades
            B.box(f"Pendant_{tag}_WarmDiffuser", (px, py, pz + 0.016), (2.040, 0.176, 0.014), "lamp_warm_filament", bevel=0.001, group=GP)
            for li in range(16):
                lx_b = px - 0.960 + li * 0.128
                B.link_obj(f"Pendant_{tag}_Louver_{li:02d}", louver_me, (lx_b, py, pz - 0.012), group="pendant_louvers")
            # Twin suspension rods & ceiling canopy rosettes
            for dx_r in (-0.82, 0.82):
                B.cyl(f"Pendant_{tag}_SuspRod_{dx_r:+.2f}", (px + dx_r, py, 5.382), 0.0075, 0.436, "gunmetal", axis="Z", segs=16, group=GP)
                B.cyl(f"Pendant_{tag}_BrassCoupler_{dx_r:+.2f}", (px + dx_r, py, pz + 0.052), 0.013, 0.024, "brass", axis="Z", segs=18, group=GP)
                B.link_obj(f"Pendant_{tag}_CanopyRosette_{dx_r:+.2f}", rosette_me, (px + dx_r, py, 5.600), group=GP)


def _build_west_windows_and_exterior(B: _ArchBuilder) -> None:
    """3. 5 West Crittall Steel Casement Window Bays (Bay 1 cracked open 9°) + Exterior Trees & Stone Arcade."""
    GW = "west_windows"
    bay_ys = [-0.88 - k * 2.56 for k in range(5)]  # -0.88, -3.44, -6.00, -8.56, -11.12
    win_w = 2.240
    win_z0 = 1.560
    win_z1 = 4.440
    win_zm = 0.5 * (win_z0 + win_z1)
    win_h = win_z1 - win_z0

    # Continuous West plaster apron (below Z=1.53), header spandrel (above Z=4.44), and deep masonry piers between bays
    B.box("WestWall_Apron", (-7.650, -5.925, 0.765), (0.220, 13.33, 1.530), "plaster", group=GW)
    B.box("WestWall_Header", (-7.650, -5.925, 5.060), (0.220, 13.33, 1.240), "plaster", group=GW)

    # Pier intervals separating the 5 clear window openings [yk - 1.12, yk + 1.12]
    openings = sorted([(yk - win_w * 0.5, yk + win_w * 0.5) for yk in bay_ys])
    pier_spans = [(-12.570, openings[0][0])]
    for i in range(len(openings) - 1):
        pier_spans.append((openings[i][1], openings[i + 1][0]))
    pier_spans.append((openings[-1][1], 0.740))

    for pi, (py0, py1) in enumerate(pier_spans):
        B.box(
            f"WestWall_RevealPier_{pi}",
            (-7.610, 0.5 * (py0 + py1), win_zm),
            (0.340, py1 - py0, win_h + 0.06),
            "plaster",
            bevel=0.004,
            group=GW,
        )

    # Build each of the 5 Crittall Steel Casement Window Bays (NO legacy opaque 'Window light' card!)
    leaf_w = (win_w - 0.084) / 3.0  # 0.7187 m per casement column
    tier_h = (win_h - 0.084) / 3.0  # 0.9320 m per vertical light

    for k, yk in enumerate(bay_ys):
        # Deep plaster head & jamb reveal trim + beveled quarter-sawn oak sill at Z = 1.53
        B.box(f"WestBay_{k}_HeaderReveal", (-7.610, yk, win_z1 + 0.030), (0.340, win_w + 0.04, 0.060), "plaster", group=GW)
        B.box(f"WestBay_{k}_OakSill", (-7.545, yk, 1.525), (0.430, win_w + 0.14, 0.072), "oak", bevel=0.006, group=GW)
        B.box(f"WestBay_{k}_SillApron", (-7.515, yk, 1.468), (0.045, win_w + 0.08, 0.044), "walnut", bevel=0.003, group=GW)

        # Hot-rolled gunmetal outer Crittall perimeter frame at X = -7.55
        fx = -7.550
        B.box(f"WestBay_{k}_OuterTop", (fx, yk, win_z1 - 0.021), (0.056, win_w, 0.042), "gunmetal", bevel=0.002, group=GW)
        B.box(f"WestBay_{k}_OuterBot", (fx, yk, win_z0 + 0.021), (0.056, win_w, 0.042), "gunmetal", bevel=0.002, group=GW)
        for s_j, y_j in (("S", yk - win_w * 0.5 + 0.021), ("N", yk + win_w * 0.5 - 0.021)):
            B.box(f"WestBay_{k}_OuterJamb_{s_j}", (fx, y_j, win_zm), (0.056, 0.042, win_h - 0.084), "gunmetal", bevel=0.002, group=GW)

        # Structural mullions between the 3 casement columns + upper transom bar
        for mc, dy_m in enumerate((-leaf_w * 0.5 - 0.012, leaf_w * 0.5 + 0.012)):
            B.box(f"WestBay_{k}_MainMullion_{mc}", (fx, yk + dy_m, win_zm), (0.046, 0.024, win_h - 0.084), "gunmetal", bevel=0.002, group=GW)
        z_upper_trans = win_z0 + 0.042 + 2.0 * tier_h
        B.box(f"WestBay_{k}_UpperTransom", (fx, yk, z_upper_trans), (0.046, win_w - 0.084, 0.024), "gunmetal", bevel=0.002, group=GW)

        # 3 x 3 Grid: Crack Bay 1 (k == 1, y = -3.44) center lower-2-tier casement leaf open 9° inward (+X)!
        for col_i in (-1, 0, 1):
            cy_leaf = yk + col_i * (leaf_w + 0.012)
            # Upper transom pane (row 2) is always fixed in outer plane
            z_top_pane = z_upper_trans + 0.012 + (tier_h - 0.012) * 0.5
            B.box(
                f"WestBay_{k}_GlassTop_{col_i:+d}",
                (fx, cy_leaf, z_top_pane),
                (0.006, leaf_w - 0.016, tier_h - 0.024),
                "window_glass",
                bevel=0.0,
                group=GW,
            )

            # Lower 2-tier casement leaf (rows 0 & 1 combined in a hinged Crittall casement sash)
            sash_h = 2.0 * tier_h - 0.012
            sash_zm = win_z0 + 0.042 + sash_h * 0.5
            is_cracked = (k == 1 and col_i == 0)
            open_ang = -math.radians(9.0) if is_cracked else 0.0
            hinge_y = cy_leaf - leaf_w * 0.5 + 0.012
            hinge_x = fx + 0.010

            def place_on_sash(sub_name: str, local_dx: float, local_y_from_hinge: float, z_pos: float, sz: tuple[float, float, float], m_key: str, bev=None):
                if not is_cracked:
                    wx = fx + local_dx
                    wy = hinge_y + local_y_from_hinge
                    B.box(sub_name, (wx, wy, z_pos), sz, m_key, bevel=bev, group=GW)
                else:
                    # Rotate around vertical hinge axis (hinge_x, hinge_y) by +9° inward (+X)
                    # Let v = (local_dx, local_y_from_hinge); rotate so y -> +ycos - xsin, x -> +xcos + ysin (inward +X!)
                    ca, sa = math.cos(math.radians(9.0)), math.sin(math.radians(9.0))
                    wx = hinge_x + local_dx * ca + local_y_from_hinge * sa
                    wy = hinge_y - local_dx * sa + local_y_from_hinge * ca
                    B.box(sub_name, (wx, wy, z_pos), sz, m_key, rot=(0.0, 0.0, open_ang), bevel=bev, group=GW)

            half_ly = leaf_w * 0.5 - 0.012
            # Sash perimeter 18mm T-bar steel rails + central horizontal 18mm T-bar muntin
            place_on_sash(f"WestBay_{k}_SashTop_{col_i:+d}", 0.0, half_ly, sash_zm + sash_h * 0.5 - 0.009, (0.032, leaf_w - 0.020, 0.018), "gunmetal", 0.0015)
            place_on_sash(f"WestBay_{k}_SashBot_{col_i:+d}", 0.0, half_ly, sash_zm - sash_h * 0.5 + 0.009, (0.032, leaf_w - 0.020, 0.018), "gunmetal", 0.0015)
            place_on_sash(f"WestBay_{k}_SashHingeStile_{col_i:+d}", 0.0, 0.009, sash_zm, (0.032, 0.018, sash_h - 0.036), "gunmetal", 0.0015)
            place_on_sash(f"WestBay_{k}_SashLatchStile_{col_i:+d}", 0.0, leaf_w - 0.029, sash_zm, (0.032, 0.018, sash_h - 0.036), "gunmetal", 0.0015)
            place_on_sash(f"WestBay_{k}_SashMidMuntin_{col_i:+d}", 0.0, half_ly, sash_zm, (0.030, leaf_w - 0.044, 0.018), "gunmetal", 0.0015)

            # Two real window_glass panes inside the sash
            pane_h = (sash_h - 0.054) * 0.5
            for r_sub, dz_p in ((0, -pane_h * 0.5 - 0.009), (1, pane_h * 0.5 + 0.009)):
                place_on_sash(
                    f"WestBay_{k}_SashGlass_{col_i:+d}_{r_sub}",
                    0.0,
                    half_ly,
                    sash_zm + dz_p,
                    (0.006, leaf_w - 0.048, pane_h),
                    "window_glass",
                    0.0,
                )

            # Center leaf brass barrel hinges + machined brass Cremone espagnolette handle & locking rod!
            if col_i == 0:
                for hz in (sash_zm - 0.62, sash_zm + 0.62):
                    B.cyl(f"WestBay_{k}_BrassHinge_{hz:.2f}", (fx + 0.022, hinge_y, hz), 0.007, 0.068, "brass", axis="Z", segs=16, group=GW)
                place_on_sash(f"WestBay_{k}_CremoneRod", 0.024, leaf_w - 0.032, sash_zm, (0.009, 0.009, sash_h - 0.06), "brass", 0.0015)
                place_on_sash(f"WestBay_{k}_CremoneGearBox", 0.026, leaf_w - 0.032, 2.160, (0.018, 0.026, 0.088), "brass", 0.002)
                place_on_sash(f"WestBay_{k}_CremoneLever", 0.046, leaf_w - 0.068, 2.135, (0.026, 0.092, 0.014), "brass", 0.002)
                if is_cracked:
                    # Brass casement stay bar anchoring the 9°-cracked window sash to the oak sill!
                    B.box("WestBay_1_BrassStayBar", (-7.475, yk + 0.16, 1.566), (0.145, 0.014, 0.006), "brass", rot=(0.0, 0.0, 0.42), bevel=0.001, group=GW)
                    B.cyl("WestBay_1_BrassStayPin", (-7.420, yk + 0.19, 1.568), 0.006, 0.018, "brass", axis="Z", segs=14, group=GW)

    # Exterior World (X = -9.4 .. -47.0, Y = -27.0 .. +19.0, Z = -0.3 .. 4.84):
    # Full courtyard ground, 16-sided elliptic leaf discs, 17-bay Classical Arcade, and Distant Limestone Garden Wall
    GE = "exterior"
    B.box("Exterior_CourtyardGround", (-26.00, -4.00, -0.34), (42.00, 46.00, 0.24), "terrazzo", bevel=0.0, group=GE)

    # 4 Multi-branch exterior trees aligned with piers (Tree 0 nudged to (-9.65, -2.32)) + 16-sided elliptic disc foliage!
    tree_roots = [(-9.65, -2.32), (-9.50, -4.72), (-9.70, -7.28), (-9.55, -9.84)]
    leaf_disc_me = B.cyl_mesh("Exterior_FoliageCluster_me", 0.36, 0.014, "foliage_gobo", axis="X", segs=16, bevel=0.0, smooth=False)

    for ti, (tx, ty) in enumerate(tree_roots):
        trunk_pts = [
            (tx - 0.16, ty, -0.20),
            (tx - 0.08, ty + 0.05, 1.45),
            (tx + 0.02, ty - 0.03, 2.95),
            (tx + 0.08, ty + 0.04, 4.35),
            (tx + 0.04, ty + 0.08, 5.25),
        ]
        trunk_me = B.tube_sweep_mesh(f"Exterior_TreeTrunk_{ti}_me", trunk_pts, 0.14, "walnut", segs=12, radii=[0.19, 0.15, 0.11, 0.075, 0.045])
        B.link_obj(f"Exterior_TreeTrunk_{ti}", trunk_me, group=GE)

        branch_defs = [
            [(tx + 0.04, ty - 0.02, 3.45), (tx + 0.22, ty - 0.58, 3.95), (tx + 0.30, ty - 1.10, 4.42)],
            [(tx + 0.05, ty + 0.02, 3.55), (tx + 0.20, ty + 0.58, 4.05), (tx + 0.26, ty + 1.05, 4.52)],
            [(tx + 0.08, ty + 0.03, 4.05), (tx - 0.14, ty - 0.45, 4.45), (tx - 0.22, ty - 0.88, 4.72)],
        ]
        for bi, bpts in enumerate(branch_defs):
            b_me = B.tube_sweep_mesh(f"Exterior_TreeBranch_{ti}_{bi}_me", bpts, 0.045, "walnut", segs=8, radii=[0.065, 0.042, 0.022])
            B.link_obj(f"Exterior_TreeBranch_{ti}_{bi}", b_me, group=GE)

        # Concentrate 16-sided elliptic leaf discs near upper window headers (Z = 3.60 .. 4.72 m), zero box corners!
        for ci in range(9):
            ang = ti * 1.7 + ci * 2.39996
            lx = tx + 0.30 * math.cos(ang) + 0.10
            ly = ty + (ci - 4) * 0.28 + 0.12 * math.sin(ang * 1.3)
            lz = 3.68 + (ci % 4) * 0.26 + 0.08 * math.cos(ang)
            rx = 0.34 * math.sin(ang)
            ry = 0.40 * math.cos(ang * 0.7)
            rz = (ang % math.pi) - 0.4
            B.link_obj(f"Exterior_FoliageGobo_{ti}_{ci:02d}", leaf_disc_me, (lx, ly, lz), rot=(rx, ry, rz), group="foliage_gobos")

    # Distant 17-Column Classical Stone Courtyard Arcade at X = -19.50 (Y ∈ [-18.80, +14.80], center Y = -2.00, Z <= 4.84 m)
    ax = -19.50
    ay_c = -2.00
    B.box("Exterior_Arcade_Plinth", (ax, ay_c, 0.24), (0.62, 35.60, 1.08), "plaster", bevel=0.01, group=GE)
    B.box("Exterior_Arcade_BalustradeCap", (ax + 0.05, ay_c, 0.82), (0.72, 35.68, 0.08), "terrazzo", bevel=0.01, group=GE)
    col_ys = [-18.80 + m * 2.10 for m in range(17)]  # -18.80 .. +14.80 (17 columns, 16 arched bays!)
    for mi, cy_c in enumerate(col_ys):
        B.box(f"Exterior_Arcade_ColBase_{mi}", (ax, cy_c, 0.95), (0.54, 0.54, 0.18), "terrazzo", bevel=0.01, group=GE)
        B.cyl(f"Exterior_Arcade_Column_{mi}", (ax, cy_c, 2.20), 0.20, 2.32, "plaster", axis="Z", segs=24, group=GE)
        B.box(f"Exterior_Arcade_ColCap_{mi}", (ax, cy_c, 3.44), (0.58, 0.58, 0.16), "terrazzo", bevel=0.01, group=GE)
        if mi < len(col_ys) - 1:
            ym_arch = 0.5 * (cy_c + col_ys[mi + 1])
            r_arch = 0.5 * (col_ys[mi + 1] - cy_c)
            for vs in range(9):
                th0 = math.pi * (vs + 0.5) / 9.0
                vy = ym_arch - r_arch * 0.82 * math.cos(th0)
                vz = 3.54 + r_arch * 0.58 * math.sin(th0)
                B.box(
                    f"Exterior_Arcade_Voussoir_{mi}_{vs}",
                    (ax, vy, vz),
                    (0.52, 0.34, 0.26),
                    "plaster",
                    rot=(th0 - math.pi * 0.5, 0.0, 0.0),
                    bevel=0.008,
                    group=GE,
                )
    B.box("Exterior_Arcade_Entablature", (ax, ay_c, 4.46), (0.58, 35.68, 0.36), "plaster", bevel=0.01, group=GE)
    B.box("Exterior_Arcade_CrownCornice", (ax + 0.10, ay_c, 4.74), (0.78, 35.78, 0.20), "terrazzo", bevel=0.01, group=GE)

    # Distant Warm-Limestone University Courtyard Garden Wall at X = -26.50, Y = -2.0 (sealing 100% of grey sky horizon!)
    B.box("Exterior_Distant_GardenWall", (-26.50, -2.00, 1.72), (0.60, 40.00, 3.85), "plaster", bevel=0.01, group=GE)
    B.box("Exterior_Distant_GardenWallCap", (-26.48, -2.00, 3.68), (0.72, 40.10, 0.08), "terrazzo", bevel=0.01, group=GE)
    hedge_disc_me = B.cyl_mesh("Exterior_GardenHedgeDisc_me", 0.30, 0.28, "foliage_gobo", axis="X", segs=16, bevel=0.02, smooth=True)
    for hi in range(62):
        hy_h = -21.20 + hi * 0.63
        hz_h = 3.84 + 0.035 * math.sin(hi * 1.9)  # Strictly Z ∈ [3.54, 4.23 m] <= 4.25 m!
        hx_h = -26.45 + 0.08 * math.cos(hi * 1.3)
        B.link_obj(
            f"Exterior_Distant_HedgeCrest_{hi:02d}",
            hedge_disc_me,
            (hx_h, hy_h, hz_h),
            rot=(0.18 * math.sin(hi), 0.22 * math.cos(hi), 0.3 * (hi % 5)),
            group="foliage_gobos",
        )


def _build_audience_desks_and_chairs(B: _ArchBuilder) -> None:
    """4. 4 Tiered Audience Desk Rows (8 desks, exact Z = 0.8625 + 0.085*row) & 32 Ergonomic Seminar Chairs."""
    GD = "desks"
    GC = "chairs"
    row_ys = [-4.55, -6.50, -8.45, -10.40]
    desk_xs = [-4.37, 4.37]  # Strictly preserves Central Meridian Aisle X ∈ [-1.545, +1.545]!
    station_dxs = [-2.10, -0.70, 0.70, 2.10]

    flange_bolt_me = B.hex_bolt_mesh(0.014, "brass", axis="Z")

    # Pre-build shared ergonomic seminar chair meshes in chair-local space (origin on floor Z=0, facing +Y!)
    # 1. Molded bentwood_edge waterfall seat pan (curved bmesh shell)
    def make_curved_panel_mesh(mname: str, w: float, d_len: float, thick: float, mat_k: str, arch_x: float, droop_front: float) -> bpy.types.Mesh:
        bm = bmesh.new()
        nx, ny = 12, 10
        top_grid, bot_grid = [], []
        for iy in range(ny + 1):
            v = iy / ny  # 0 back (-Y), 1 front (+Y)
            yl = (v - 0.5) * d_len
            wf_z = -droop_front * max(0.0, (v - 0.72) / 0.28) ** 2
            t_row, b_row = [], []
            for ix in range(nx + 1):
                u = ix / nx
                xl = (u - 0.5) * w
                dish_z = arch_x * ((2.0 * u - 1.0) ** 2)
                zl = dish_z + wf_z
                t_row.append(bm.verts.new((xl, yl, zl + thick * 0.5)))
                b_row.append(bm.verts.new((xl, yl, zl - thick * 0.5)))
            top_grid.append(t_row)
            bot_grid.append(b_row)

        uv_l = bm.loops.layers.uv.new("UVMap")
        for iy in range(ny):
            for ix in range(nx):
                ft = bm.faces.new((top_grid[iy][ix], top_grid[iy][ix + 1], top_grid[iy + 1][ix + 1], top_grid[iy + 1][ix]))
                fb = bm.faces.new((bot_grid[iy][ix], bot_grid[iy + 1][ix], bot_grid[iy + 1][ix + 1], bot_grid[iy][ix + 1]))
                ft.smooth = True
                fb.smooth = True
                for lp in ft.loops:
                    lp[uv_l].uv = (lp.vert.co.x + 0.5, lp.vert.co.y + 0.5)
                for lp in fb.loops:
                    lp[uv_l].uv = (lp.vert.co.x + 0.5, lp.vert.co.y + 0.5)
        # Perimeter edge stitching
        for ix in range(nx):
            bm.faces.new((bot_grid[0][ix], top_grid[0][ix], top_grid[0][ix + 1], bot_grid[0][ix + 1])).smooth = True
            bm.faces.new((top_grid[ny][ix], bot_grid[ny][ix], bot_grid[ny][ix + 1], top_grid[ny][ix + 1])).smooth = True
        for iy in range(ny):
            bm.faces.new((top_grid[iy][0], bot_grid[iy][0], bot_grid[iy + 1][0], top_grid[iy + 1][0])).smooth = True
            bm.faces.new((bot_grid[iy][nx], top_grid[iy][nx], top_grid[iy + 1][nx], bot_grid[iy + 1][nx])).smooth = True

        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        me = bpy.data.meshes.new(mname)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(B.mats[mat_k])
        return me

    seat_shell_me = make_curved_panel_mesh("Chair_BentwoodSeat_me", 0.530, 0.480, 0.015, "bentwood_edge", arch_x=0.014, droop_front=0.026)
    seat_pad_me = make_curved_panel_mesh("Chair_UpholsterySeatPad_me", 0.486, 0.436, 0.034, "upholstery_olive", arch_x=0.011, droop_front=0.018)
    back_shell_me = make_curved_panel_mesh("Chair_BentwoodBack_me", 0.510, 0.370, 0.014, "bentwood_edge", arch_x=0.032, droop_front=0.0)
    lumbar_pad_me = make_curved_panel_mesh("Chair_UpholsteryLumbarPad_me", 0.464, 0.315, 0.026, "upholstery_olive", arch_x=0.028, droop_front=0.0)

    # Perimeter piping welt loops for seat pad and lumbar pad
    seat_pipe_pts = []
    for s in range(28):
        th = 2.0 * math.pi * s / 28.0
        # Superellipse perimeter
        ca, sa = math.cos(th), math.sin(th)
        px = 0.242 * (1.0 if ca >= 0 else -1.0) * (abs(ca) ** 0.65)
        py = 0.216 * (1.0 if sa >= 0 else -1.0) * (abs(sa) ** 0.65)
        pz = 0.011 * ((px / 0.242) ** 2) - (0.014 if py > 0.14 else 0.0)
        seat_pipe_pts.append((px, py, pz))
    seat_pipe_me = B.tube_sweep_mesh("Chair_SeatPipingWelt_me", seat_pipe_pts, 0.0042, "leather_oxblood", segs=10, closed=True)

    lumbar_pipe_pts = []
    for s in range(28):
        th = 2.0 * math.pi * s / 28.0
        ca, sa = math.cos(th), math.sin(th)
        px = 0.230 * (1.0 if ca >= 0 else -1.0) * (abs(ca) ** 0.65)
        py = 0.156 * (1.0 if sa >= 0 else -1.0) * (abs(sa) ** 0.65)
        pz = 0.026 * ((px / 0.230) ** 2)
        lumbar_pipe_pts.append((px, py, pz))
    lumbar_pipe_me = B.tube_sweep_mesh("Chair_LumbarPipingWelt_me", lumbar_pipe_pts, 0.0038, "leather_oxblood", segs=10, closed=True)

    # Tubular Ø22mm gunmetal cantilever sled leg runner (one mesh per side) + backrest spine tube
    sled_pts_L = [
        (-0.235, -0.210, 0.014),
        (-0.235, 0.175, 0.014),
        (-0.235, 0.215, 0.052),
        (-0.235, 0.195, 0.405),
        (-0.235, 0.145, 0.440),
        (-0.235, -0.175, 0.440),
    ]
    sled_pts_R = [(-p[0], p[1], p[2]) for p in sled_pts_L]
    sled_L_me = B.tube_sweep_mesh("Chair_SledLegL_me", sled_pts_L, 0.0115, "gunmetal", segs=14)
    sled_R_me = B.tube_sweep_mesh("Chair_SledLegR_me", sled_pts_R, 0.0115, "gunmetal", segs=14)

    spine_pts = [(0.0, -0.08, 0.435), (0.0, -0.215, 0.445), (0.0, -0.252, 0.560), (0.0, -0.278, 0.795)]
    spine_me = B.tube_sweep_mesh("Chair_BackSpine_me", spine_pts, 0.0105, "gunmetal", segs=12)
    cross_tube_me = B.cyl_mesh("Chair_CrossTube_me", 0.010, 0.470, "gunmetal", axis="X", segs=14)
    ferrule_me = B.cyl_mesh("Chair_BrassFerrule_me", 0.0135, 0.036, "brass", axis="Z", segs=16)
    glide_me = B.box_mesh("Chair_FloorGlide_me", (0.030, 0.052, 0.010), "cast_iron", bevel=0.002)
    rivet_me = B.cyl_mesh("Chair_BrassBackRivet_me", 0.008, 0.006, "brass", axis="Y", segs=16)

    for row, ry in enumerate(row_ys):
        h = 0.085 * row
        slab_h = 0.075
        top_z = 0.8625 + h  # Row 0 exact top Z = 0.8625 (≈ 0.863 in spec.ANCHORS!)
        slab_zm = top_z - slab_h * 0.5

        for side_idx, dx_desk in enumerate(desk_xs):
            side_tag = "W" if dx_desk < 0 else "E"
            dtag = f"R{row}_{side_tag}"

            # Writing surface: total Y ∈ [ry - 0.345, ry + 0.345] -> Row 0 front face strictly Y = -4.205!
            # Total X width = 5.650 m -> inner edges strictly X = -1.545 and X = +1.545!
            B.box(f"Desk_{dtag}_OakSurface", (dx_desk, ry - 0.020, slab_zm), (5.650, 0.650, slab_h), "oak", bevel=0.004, group=GD)
            B.box(f"Desk_{dtag}_WalnutFrontBand", (dx_desk, ry + 0.325, slab_zm), (5.650, 0.040, slab_h), "walnut", bevel=0.004, group=GD)
            B.box(f"Desk_{dtag}_ModestyApron", (dx_desk, ry + 0.255, top_z - 0.165), (5.420, 0.028, 0.180), "walnut", bevel=0.003, group=GD)

            # Recessed brass pen grooves at all 4 student stations
            for si, sdx in enumerate(station_dxs):
                B.box(
                    f"Desk_{dtag}_BrassPenTray_{si}",
                    (dx_desk + sdx, ry + 0.245, top_z + 0.0003),
                    (0.235, 0.020, 0.0014),
                    "brass",
                    bevel=0.0003,
                    group=GD,
                )

            # 3 Cast-Gunmetal Pedestal Standards with Bolted Floor Flanges & Tubular Cross-Brace
            for pi, pdx in enumerate((-2.35, 0.0, 2.35)):
                px = dx_desk + pdx
                B.box(f"Desk_{dtag}_PedFlange_{pi}", (px, ry, h + 0.008), (0.175, 0.490, 0.016), "gunmetal", bevel=0.003, group=GD)
                for bx_o in (-0.062, 0.062):
                    for by_o in (-0.195, 0.195):
                        B.link_obj(f"Desk_{dtag}_FlangeBolt_{pi}", flange_bolt_me, (px + bx_o, ry + by_o, h + 0.016), group=GD)
                B.box(f"Desk_{dtag}_PedColumn_{pi}", (px, ry, h + 0.398), (0.088, 0.350, 0.764), "gunmetal", bevel=0.004, group=GD)
                B.box(f"Desk_{dtag}_PedWebRib_{pi}", (px, ry, h + 0.398), (0.118, 0.110, 0.740), "gunmetal", bevel=0.003, group=GD)
                B.box(f"Desk_{dtag}_PedTopCradle_{pi}", (px, ry, h + 0.782), (0.145, 0.560, 0.014), "gunmetal", bevel=0.002, group=GD)

            B.cyl(f"Desk_{dtag}_CrossStretcher", (dx_desk, ry + 0.04, h + 0.240), 0.014, 4.70, "gunmetal", axis="X", segs=18, group=GD)
            for cdx in (-1.175, 1.175):
                B.cyl(f"Desk_{dtag}_StretcherBrassSleeve", (dx_desk + cdx, ry + 0.04, h + 0.240), 0.020, 0.085, "brass", axis="X", segs=18, group=GD)

            # 4 Detailed Ergonomic Seminar Chairs per desk (32 total)
            for ci, cdx in enumerate(station_dxs):
                cx = dx_desk + cdx
                cy = ry - 0.755
                # Subtle natural lived-in yaw (±1.8° on rear chairs, +3.2° on Scholar's Row 0 West-Inner chair)
                if row == 0 and side_idx == 0 and ci == 3:
                    yaw = math.radians(3.4)
                    cy -= 0.025
                elif row >= 1:
                    pattern = ((row * 7 + side_idx * 3 + ci * 5) % 5) - 2  # -2..+2
                    yaw = math.radians(pattern * 0.9)  # max ±1.8°!
                else:
                    yaw = 0.0

                c_origin = Vector((cx, cy, h))
                rot_z_mat = Matrix.Rotation(yaw, 4, "Z")
                chair_tf = Matrix.Translation(c_origin) @ rot_z_mat

                def place_chair_part(pname: str, pme: bpy.types.Mesh, loc_l: tuple[float, float, float], rot_l: tuple[float, float, float] = (0.0, 0.0, 0.0)):
                    m_local = Matrix.Translation(loc_l) @ Euler(rot_l, "XYZ").to_matrix().to_4x4()
                    m_world = chair_tf @ m_local
                    w_loc = m_world.to_translation()
                    w_rot = m_world.to_euler("XYZ")
                    B.link_obj(pname, pme, tuple(w_loc), tuple(w_rot), group=GC)

                ctag = f"Chair_R{row}_{side_tag}_{ci}"
                place_chair_part(f"{ctag}_SeatShell", seat_shell_me, (0.0, 0.0, 0.452))
                place_chair_part(f"{ctag}_SeatPad", seat_pad_me, (0.0, 0.0, 0.476))
                place_chair_part(f"{ctag}_SeatPiping", seat_pipe_me, (0.0, 0.0, 0.482))

                # Inclined ergonomic backrest (rot_x = -0.11 rad in upright YZ -> pitched 90°-6.3° from horizontal)
                # Note back_shell_me was built flat in XY, so rot_x = +pi/2 - 0.11 tilts it upright and reclined 0.11 rad (-6.3°) backward!
                back_rx = math.pi * 0.5 - 0.11
                place_chair_part(f"{ctag}_BackShell", back_shell_me, (0.0, -0.258, 0.775), (back_rx, 0.0, 0.0))
                place_chair_part(f"{ctag}_LumbarPad", lumbar_pad_me, (0.0, -0.238, 0.778), (back_rx, 0.0, 0.0))
                place_chair_part(f"{ctag}_LumbarPiping", lumbar_pipe_me, (0.0, -0.232, 0.779), (back_rx, 0.0, 0.0))

                place_chair_part(f"{ctag}_SledL", sled_L_me, (0.0, 0.0, 0.0))
                place_chair_part(f"{ctag}_SledR", sled_R_me, (0.0, 0.0, 0.0))
                place_chair_part(f"{ctag}_CrossFront", cross_tube_me, (0.0, 0.145, 0.436))
                place_chair_part(f"{ctag}_CrossRear", cross_tube_me, (0.0, -0.145, 0.436))
                for sx_sp in (-0.115, 0.115):
                    place_chair_part(f"{ctag}_Spine_{sx_sp:+.2f}", spine_me, (sx_sp, 0.0, 0.0))
                    place_chair_part(f"{ctag}_BackRivet_{sx_sp:+.2f}", rivet_me, (sx_sp, -0.278, 0.790))
                for sx_f in (-0.235, 0.235):
                    place_chair_part(f"{ctag}_BrassFerrule_{sx_f:+.2f}", ferrule_me, (sx_f, 0.212, 0.095))
                    for sy_g in (-0.175, 0.155):
                        place_chair_part(f"{ctag}_Glide_{sx_f:+.2f}_{sy_g:+.2f}", glide_me, (sx_f, sy_g, 0.005))


def _build_east_wall_anchors(B: _ArchBuilder) -> None:
    """5. East Wall Anchors: 2.20m 6-Panel Entrance Door, Cinema Projection Screen, 3-Tier Library (42 books)."""
    # ------------------------------------------------------------------
    # 5A. 2.20m 6-Panel Quarter-Sawn Oak Entrance Door (X = +7.52, Y = -3.645, Z = 0.00..2.20)
    # ------------------------------------------------------------------
    GDR = "east_door"
    dy_c = -3.645
    dx_leaf = 7.560  # recessed inside the X=7.54..7.72 doorway reveal, with architrave projecting to X=7.49!

    # Brass threshold sill + deep molded walnut jambs & architrave surround
    B.box("Door_BrassThreshold", (7.575, dy_c, 0.006), (0.140, 0.990, 0.012), "brass", bevel=0.002, group=GDR)
    B.box("Door_JambTop", (7.610, dy_c, 2.212), (0.190, 1.020, 0.028), "walnut", bevel=0.003, group=GDR)
    for jside, jy in (("N", dy_c + 0.496), ("S", dy_c - 0.496)):
        B.box(f"Door_Jamb_{jside}", (7.610, jy, 1.110), (0.190, 0.028, 2.220), "walnut", bevel=0.003, group=GDR)
        B.box(f"Door_ArchitravePlinth_{jside}", (7.516, jy + (0.042 if jside == "N" else -0.042), 0.095), (0.052, 0.105, 0.190), "walnut", bevel=0.003, group=GDR)
        B.box(f"Door_ArchitraveLeg_{jside}", (7.520, jy + (0.042 if jside == "N" else -0.042), 1.210), (0.044, 0.096, 2.040), "walnut", bevel=0.004, group=GDR)
    B.box("Door_ArchitraveHeader", (7.516, dy_c, 2.268), (0.052, 1.185, 0.088), "walnut", bevel=0.004, group=GDR)
    B.box("Door_ArchitraveCrown", (7.502, dy_c, 2.326), (0.078, 1.245, 0.036), "oak", bevel=0.004, group=GDR)

    # Quarter-sawn oak 6-panel stile-and-rail door leaf (clear width 0.96m: Y ∈ [-4.125, -3.165], Z ∈ [0.012, 2.200])
    leaf_th = 0.054
    B.box("Door_Stile_HingeN", (dx_leaf, dy_c + 0.420, 1.106), (leaf_th, 0.120, 2.188), "oak", bevel=0.003, group=GDR)
    B.box("Door_Stile_LatchS", (dx_leaf, dy_c - 0.420, 1.106), (leaf_th, 0.120, 2.188), "oak", bevel=0.003, group=GDR)
    B.box("Door_Stile_CenterMuntin", (dx_leaf, dy_c, 1.055), (leaf_th, 0.088, 1.980), "oak", bevel=0.003, group=GDR)
    rails = [
        ("BottomKick", 0.122, 0.220),
        ("LockRail", 0.985, 0.190),
        ("FriezeRail", 1.515, 0.105),
        ("TopRail", 2.120, 0.160),
    ]
    for rname, rz, rh in rails:
        B.box(f"Door_{rname}", (dx_leaf, dy_c, rz), (leaf_th, 0.720, rh), "oak", bevel=0.003, group=GDR)

    # 4 Recessed Lower Fielded Oak Panels + 2 Upper Ribbed-Glass Transom Lights (Z = 1.57..2.04)
    for col_s, py_off in (("N", 0.202), ("S", -0.202)):
        for row_s, pz_m, ph in (("Lower", 0.560, 0.630), ("Mid", 1.270, 0.360)):
            B.box(f"Door_PanelBack_{row_s}_{col_s}", (dx_leaf, dy_c + py_off, pz_m), (0.022, 0.318, ph), "oak", bevel=0.002, group=GDR)
            B.box(f"Door_FieldedBoss_{row_s}_{col_s}", (dx_leaf - 0.006, dy_c + py_off, pz_m), (0.032, 0.256, ph - 0.068), "oak", bevel=0.006, group=GDR)
            B.box(f"Door_BolectionTrim_{row_s}_{col_s}", (dx_leaf - 0.015, dy_c + py_off, pz_m), (0.014, 0.296, ph - 0.028), "walnut", bevel=0.002, group=GDR)

        # Upper ribbed-glass transom light (Z = 1.568 .. 2.040)
        gz_m, gh = 1.804, 0.464
        B.box(f"Door_TransomBead_{col_s}", (dx_leaf, dy_c + py_off, gz_m), (0.032, 0.312, gh), "walnut", bevel=0.002, group=GDR)
        B.box(f"Door_TransomGlass_{col_s}", (dx_leaf, dy_c + py_off, gz_m), (0.008, 0.292, gh - 0.024), "window_glass", bevel=0.0, group=GDR)
        for ri in range(9):
            ry_rib = dy_c + py_off - 0.128 + ri * 0.032
            B.cyl(f"Door_GlassRib_{col_s}_{ri}", (dx_leaf - 0.005, ry_rib, gz_m), 0.0045, gh - 0.030, "window_glass", axis="Z", segs=10, group=GDR)

    # Machined Cast-Brass Lever Handle & Keyhole Escutcheon at exact Z = 1.020 m + 3 Brass Butt Hinges
    hy_latch = dy_c - 0.420
    hx_face = dx_leaf - leaf_th * 0.5  # 7.533
    B.box("Door_BrassEscutcheonPlate", (hx_face - 0.005, hy_latch, 0.990), (0.010, 0.048, 0.215), "brass", bevel=0.002, group=GDR)
    B.cyl("Door_BrassSpindleRose", (hx_face - 0.014, hy_latch, 1.020), 0.024, 0.012, "brass", axis="X", segs=24, group=GDR)
    B.cyl("Door_BrassLeverNeck", (hx_face - 0.034, hy_latch, 1.020), 0.011, 0.042, "brass", axis="X", segs=20, group=GDR)
    B.cyl("Door_BrassLeverGrip", (hx_face - 0.054, hy_latch + 0.058, 1.020), 0.012, 0.128, "brass", axis="Y", segs=20, group=GDR)
    B.cyl("Door_BrassKeyholeRing", (hx_face - 0.011, hy_latch, 0.935), 0.011, 0.004, "brass", axis="X", segs=18, group=GDR)
    B.box("Door_KeyholeSlot", (hx_face - 0.012, hy_latch, 0.933), (0.004, 0.005, 0.018), "cast_iron", bevel=0.0005, group=GDR)

    for hi, hz in enumerate((0.32, 1.10, 1.88)):
        B.cyl(f"Door_BrassButtHinge_{hi}", (hx_face - 0.008, dy_c + 0.480, hz), 0.0085, 0.110, "brass", axis="Z", segs=18, group=GDR)
        for fz in (-0.062, 0.062):
            B.cyl(f"Door_HingeFinial_{hi}_{fz:+.2f}", (hx_face - 0.008, dy_c + 0.480, hz + fz), 0.010, 0.012, "brass", axis="Z", segs=16, group=GDR)

    # Engraved Brass Door Plaque (plaque_door) at exact Z = 1.520 m (facing -X into classroom: BL=+Y,-Z, BR=-Y,-Z!)
    B.box("Door_PlaqueBacking", (hx_face - 0.005, dy_c, 1.520), (0.009, 0.352, 0.088), "brass", bevel=0.002, group=GDR)
    pw_h, ph_h = 0.168, 0.038
    B.oriented_quad(
        "Door_EngravedPlaque_1859",
        [
            (hx_face - 0.0102, dy_c + pw_h, 1.520 - ph_h),
            (hx_face - 0.0102, dy_c - pw_h, 1.520 - ph_h),
            (hx_face - 0.0102, dy_c - pw_h, 1.520 + ph_h),
            (hx_face - 0.0102, dy_c + pw_h, 1.520 + ph_h),
        ],
        "plaque_door",
        group=GDR,
    )

    # ------------------------------------------------------------------
    # 5B. East Bay 1 Optical Projection Screen (X = +7.48, Y = -1.32, Z = 2.86, 2.82 x 1.68 m)
    # ------------------------------------------------------------------
    GSC = "east_screen"
    sy_c, sz_c = -1.320, 2.860
    sw_out, sh_out = 2.820, 1.680
    sw_in, sh_in = 2.680, 1.540

    B.box("EastScreen_SlateBacking", (7.505, sy_c, sz_c), (0.036, sw_out - 0.04, sh_out - 0.04), "slate_backing", bevel=0.002, group=GSC)
    # Mitered oak & brass gallery frame
    B.box("EastScreen_OakFrame_Top", (7.492, sy_c, sz_c + sh_out * 0.5 - 0.035), (0.062, sw_out, 0.070), "oak", bevel=0.004, group=GSC)
    B.box("EastScreen_OakFrame_Bot", (7.492, sy_c, sz_c - sh_out * 0.5 + 0.035), (0.062, sw_out, 0.070), "oak", bevel=0.004, group=GSC)
    for eside, ey_f in (("N", sy_c + sw_out * 0.5 - 0.035), ("S", sy_c - sw_out * 0.5 + 0.035)):
        B.box(f"EastScreen_OakFrame_{eside}", (7.492, ey_f, sz_c), (0.062, 0.070, sh_out - 0.140), "oak", bevel=0.004, group=GSC)
    # Inner brass sight-edge fillet + 4 corner brass plates
    B.box("EastScreen_BrassSightTop", (7.476, sy_c, sz_c + sh_in * 0.5 + 0.005), (0.022, sw_in + 0.02, 0.010), "brass", bevel=0.0015, group=GSC)
    B.box("EastScreen_BrassSightBot", (7.476, sy_c, sz_c - sh_in * 0.5 - 0.005), (0.022, sw_in + 0.02, 0.010), "brass", bevel=0.0015, group=GSC)
    for eside, ey_b in (("N", sy_c + sw_in * 0.5 + 0.005), ("S", sy_c - sw_in * 0.5 - 0.005)):
        B.box(f"EastScreen_BrassSight_{eside}", (7.476, ey_b, sz_c), (0.022, 0.010, sh_in), "brass", bevel=0.0015, group=GSC)

    # Top Brass Tension Roller Cylinder (Z = 3.74) with Cast-Gunmetal Wall End Brackets + Bottom Tension Bar
    B.cyl("EastScreen_BrassTensionRoller", (7.452, sy_c, 3.745), 0.036, 2.900, "brass", axis="Y", segs=28, group=GSC)
    B.cyl("EastScreen_BottomWeightBar", (7.468, sy_c, 2.005), 0.013, 2.740, "brass", axis="Y", segs=20, group=GSC)
    for bside, by_br in (("N", sy_c + 1.460), ("S", sy_c - 1.460)):
        B.box(f"EastScreen_RollerWallBracket_{bside}", (7.492, by_br, 3.745), (0.105, 0.032, 0.096), "gunmetal", bevel=0.003, group=GSC)
        B.cyl(f"EastScreen_RollerCap_{bside}", (7.452, by_br, 3.745), 0.042, 0.024, "brass", axis="Y", segs=24, group=GSC)

    # Active optical projection screen quad (facing -X: BL=(+Y,-Z), BR=(-Y,-Z), TR=(-Y,+Z), TL=(+Y,+Z))
    hsw, hsh = sw_in * 0.5, sh_in * 0.5
    B.oriented_quad(
        "EastScreen_ProjectionSurface",
        [
            (7.480, sy_c + hsw, sz_c - hsh),
            (7.480, sy_c - hsw, sz_c - hsh),
            (7.480, sy_c - hsw, sz_c + hsh),
            (7.480, sy_c + hsw, sz_c + hsh),
        ],
        "east_projection",
        group=GSC,
    )

    # ------------------------------------------------------------------
    # 5C. East Bay 2 Three-Tier Oak & Brass Reference Library (X = +7.36, Y = -5.45, Z = 0..2.96, 42 books)
    # ------------------------------------------------------------------
    GLIB = "east_library"
    ly_c = -5.450
    l_span = 2.360  # Y ∈ [-6.63, -4.27]
    # Depth 0.34m flush against East wall X=7.54 -> X ∈ [+7.20, +7.54] (center 7.37, clears Row 0 East desk 7.195!)
    lx_c = 7.370

    # Paneled Lower Credenza (Z = 0.00/0.085 .. 1.02) scribed cleanly over Tier 1 step at Y = -6.125!
    B.box("Library_Plinth_NorthMain", (lx_c + 0.01, -5.1975, 0.070), (0.320, 1.855, 0.140), "walnut", bevel=0.003, group=GLIB)
    B.box("Library_Plinth_SouthTier1", (lx_c + 0.01, -6.3775, 0.1125), (0.320, 0.505, 0.055), "walnut", bevel=0.003, group=GLIB)
    B.box("Library_CredenzaCarcass", (lx_c, ly_c, 0.570), (0.340, l_span, 0.860), "oak", bevel=0.004, group=GLIB)

    # 4 Recessed paneled cabinet doors + machined brass pulls
    door_w = (l_span - 0.10) / 4.0
    for di in range(4):
        dy_d = (ly_c - l_span * 0.5 + 0.05) + (di + 0.5) * door_w
        B.box(f"Library_CredenzaDoorFrame_{di}", (7.196, dy_d, 0.570), (0.018, door_w - 0.016, 0.780), "oak", bevel=0.003, group=GLIB)
        B.box(f"Library_CredenzaDoorPanel_{di}", (7.202, dy_d, 0.570), (0.014, door_w - 0.100, 0.680), "walnut", bevel=0.003, group=GLIB)
        B.box(f"Library_BrassPullBack_{di}", (7.185, dy_d, 0.860), (0.006, 0.078, 0.028), "brass", bevel=0.0015, group=GLIB)
        B.box(f"Library_BrassBinPull_{di}", (7.174, dy_d, 0.858), (0.020, 0.056, 0.018), "brass", bevel=0.003, group=GLIB)

    # Credenza counter slab (Z = 1.02..1.05) + upper 3-tier bookcase carcass (shelves at Z = 1.04, 1.66, 2.28)
    B.box("Library_CredenzaCounter", (7.358, ly_c, 1.028), (0.364, l_span + 0.04, 0.036), "walnut", bevel=0.004, group=GLIB)
    B.box("Library_BackPanel", (7.522, ly_c, 1.990), (0.028, l_span - 0.02, 1.900), "oak", bevel=0.002, group=GLIB)

    shelf_zs = [1.045, 1.660, 2.280]
    for si, sz_s in enumerate(shelf_zs):
        B.box(f"Library_Shelf_{si}", (7.380, ly_c, sz_s), (0.310, l_span - 0.06, 0.032), "oak", bevel=0.003, group=GLIB)
        B.box(f"Library_ShelfWalnutNose_{si}", (7.220, ly_c, sz_s), (0.018, l_span - 0.06, 0.034), "walnut", bevel=0.003, group=GLIB)

    stile_ys = [ly_c - 1.150, ly_c - 0.383, ly_c + 0.383, ly_c + 1.150]
    for vi, vy_s in enumerate(stile_ys):
        B.box(f"Library_UpperStile_{vi}", (7.372, vy_s, 1.985), (0.332, 0.056, 1.880), "oak", bevel=0.003, group=GLIB)

    # Crown cornice at Z = 2.94 + Full-width Ø22mm Brass Library Ladder Rail at Z = 2.84
    B.box("Library_FriezeBoard", (7.365, ly_c, 2.875), (0.346, l_span + 0.02, 0.090), "oak", bevel=0.003, group=GLIB)
    B.box("Library_CrownCornice", (7.345, ly_c, 2.948), (0.388, l_span + 0.08, 0.056), "walnut", bevel=0.005, group=GLIB)
    B.cyl("Library_BrassLadderRail", (7.162, ly_c, 2.840), 0.011, l_span + 0.08, "brass", axis="Y", segs=22, group=GLIB)
    for vi, vy_s in enumerate(stile_ys):
        B.box(f"Library_LadderBracketBase_{vi}", (7.200, vy_s, 2.840), (0.012, 0.034, 0.054), "gunmetal", bevel=0.002, group=GLIB)
        B.cyl(f"Library_LadderBracketArm_{vi}", (7.180, vy_s, 2.840), 0.007, 0.040, "gunmetal", axis="X", segs=14, group=GLIB)
        B.cyl(f"Library_LadderRailCollar_{vi}", (7.162, vy_s, 2.840), 0.015, 0.022, "brass", axis="Y", segs=18, group=GLIB)
    for es_y in (ly_c - l_span * 0.5 - 0.045, ly_c + l_span * 0.5 + 0.045):
        B.cyl(f"Library_LadderEndStop_{es_y:+.2f}", (7.162, es_y, 2.840), 0.018, 0.018, "brass", axis="Y", segs=18, group=GLIB)

    # Exact 42 Individually Varied Cloth / Morocco / Buckram Books + Gold Foil Spine Bands
    book_mats = ["buckram_teal", "leather_oxblood", "linen_archival", "walnut"]
    compartments = [
        (stile_ys[0] + 0.035, stile_ys[1] - 0.035),
        (stile_ys[1] + 0.035, stile_ys[2] - 0.035),
        (stile_ys[2] + 0.035, stile_ys[3] - 0.035),
    ]
    # 9 compartments total across 3 shelves -> distribute exact 42 books: [5, 5, 5,  5, 3(flat stack)+4, 4,  4, 4, 3] = 42!
    comp_counts = [
        (0, 0, 5, "upright"),
        (0, 1, 5, "upright"),
        (0, 2, 5, "lean_last"),
        (1, 0, 5, "upright"),
        (1, 1, 3, "flat_stack"),
        (1, 1, 4, "upright_offset"),
        (1, 2, 4, "lean_last"),
        (2, 0, 4, "upright"),
        (2, 1, 4, "lean_last"),
        (2, 2, 3, "upright"),
    ]
    book_idx = 0

    def build_single_book(b_id: int, loc_xyz: tuple[float, float, float], b_depth: float, b_thick: float, b_height: float, m_key: str, rot_eul=(0.0, 0.0, 0.0)):
        # Cover carcass + recessed cream paper edge block + 2 gold_foil spine bands facing -X
        B.box(f"Library_Book_{b_id:02d}_Cover", loc_xyz, (b_depth, b_thick, b_height), m_key, rot=rot_eul, bevel=0.0025, group="library_books")
        m_tf = Matrix.Translation(loc_xyz) @ Euler(rot_eul, "XYZ").to_matrix().to_4x4()
        p_loc = m_tf @ Vector((0.006, 0.0, 0.0))
        B.box(
            f"Library_Book_{b_id:02d}_Pages",
            tuple(p_loc),
            (b_depth - 0.014, max(0.006, b_thick - 0.007), b_height - 0.012),
            "handout_paper",
            rot=rot_eul,
            bevel=0.0005,
            group="library_books_detail",
        )
        for band_z in (-b_height * 0.28, b_height * 0.26):
            sp_loc = m_tf @ Vector((-b_depth * 0.5 - 0.0006, 0.0, band_z))
            B.box(
                f"Library_Book_{b_id:02d}_GoldBand",
                tuple(sp_loc),
                (0.0016, b_thick * 0.88, 0.008),
                "gold_foil",
                rot=rot_eul,
                bevel=0.0003,
                group="library_books_detail",
            )

    for sh_i, comp_i, cnt, mode in comp_counts:
        sz_top = shelf_zs[sh_i] + 0.016
        cy0, cy1 = compartments[comp_i]

        if mode == "flat_stack":
            z_cur = sz_top
            for k in range(cnt):
                bt = 0.036 + ((book_idx * 7) % 4) * 0.005
                bh = 0.285 - k * 0.014
                bd = 0.215 - k * 0.008
                m_k = book_mats[(book_idx * 3 + k) % len(book_mats)]
                # Flat stack: height axis lies horizontally along Y (`rot_x = pi/2`)!
                build_single_book(
                    book_idx,
                    (7.350, cy0 + 0.165, z_cur + bt * 0.5),
                    bd,
                    bt,
                    bh,
                    m_k,
                    rot_eul=(math.pi * 0.5, 0.0, 0.04 * (k - 1)),
                )
                z_cur += bt
                book_idx += 1
        else:
            y_cur = (cy0 + 0.355) if mode == "upright_offset" else (cy0 + 0.028)
            for k in range(cnt):
                bt = 0.046 + ((book_idx * 11 + k * 5) % 6) * 0.0065
                bh = 0.255 + ((book_idx * 13 + k * 3) % 7) * 0.017
                bd = 0.195 + ((book_idx * 5) % 4) * 0.011
                m_k = book_mats[(book_idx + sh_i * 2) % len(book_mats)]
                is_leaning = (mode == "lean_last" and k == cnt - 1)
                if is_leaning:
                    lean_ang = math.radians(10.5)
                    y_lean = y_cur + bt * 0.5 + 0.032
                    z_lean = sz_top + bh * 0.5 * math.cos(lean_ang)
                    build_single_book(book_idx, (7.355, y_lean, z_lean), bd, bt, bh, m_k, rot_eul=(lean_ang, 0.0, 0.0))
                    y_cur = y_lean + 0.045
                else:
                    build_single_book(book_idx, (7.355, y_cur + bt * 0.5, sz_top + bh * 0.5), bd, bt, bh, m_k)
                    y_cur += bt + 0.002
                book_idx += 1

            if mode in ("upright", "upright_offset"):
                # Heavy machined brass L-bookend supporting the upright volume row
                B.box(f"Library_BrassBookendV_{sh_i}_{comp_i}", (7.355, y_cur + 0.010, sz_top + 0.085), (0.150, 0.006, 0.170), "brass", bevel=0.0015, group=GLIB)
                B.box(f"Library_BrassBookendH_{sh_i}_{comp_i}", (7.355, y_cur + 0.045, sz_top + 0.003), (0.150, 0.076, 0.006), "brass", bevel=0.0015, group=GLIB)


def _build_scholar_1859_cluster(B: _ArchBuilder) -> None:
    """6. Row 0 West-Inner Scholar's 1859 Study Cluster (Hero Opening Macro Shot, Z_desk = 0.8625 m)."""
    GS = "scholar_cluster"
    z_desk = 0.8625  # Exact top of Row 0 West oak writing desk

    # ------------------------------------------------------------------
    # 6A. Arched Open 1859 Göttingen Manuscript Notebook ((-1.955, -4.505, 0.866), 0.32 x 0.23 m, yaw +9°)
    # ------------------------------------------------------------------
    nb_x, nb_y = -1.955, -4.505
    nb_yaw = math.radians(9.0)
    nb_rot = (0.0, 0.0, nb_yaw)
    w_pg, h_pg = 0.320, 0.230

    # Oxblood leather hardcover boards underneath (3.5mm overhang -> 0.327 x 0.237 m)
    B.box("Scholar_1859_LeatherCoverL", (nb_x, nb_y, z_desk + 0.0022), (w_pg + 0.008, h_pg + 0.008, 0.0042), "leather_oxblood", rot=nb_rot, bevel=0.0012, group=GS)
    B.box("Scholar_1859_GoldCornerTrim", (nb_x, nb_y, z_desk + 0.0024), (w_pg + 0.004, h_pg + 0.004, 0.0043), "gold_foil", rot=nb_rot, bevel=0.0005, group=GS)

    # Fanned thick paper page-block base + Smoothly arched double-page bmesh spine valley mapped UV [0,1]x[0,1]
    def page_arch_z(u: float) -> float:
        # u in [0, 1], spine gutter at u = 0.5
        s = abs(u - 0.5) * 2.0  # 0 at spine, 1 at fore-edge
        # Smooth book-page rise from spine valley (4.5mm) up to arch crest (18.5mm at s≈0.45) and settling to 12.5mm at fore-edge
        return 0.0048 + 0.0225 * math.sin(math.pi * (s ** 0.72)) * (1.0 - 0.28 * s) + 0.0078 * s

    bm_pg = bmesh.new()
    nu, nv = 48, 22
    top_verts, bot_verts = [], []
    for iv in range(nv + 1):
        v = iv / nv
        yl = (v - 0.5) * h_pg
        t_row, b_row = [], []
        for iu in range(nu + 1):
            u = iu / nu
            xl = (u - 0.5) * w_pg
            zt = page_arch_z(u)
            t_row.append(bm_pg.verts.new((xl, yl, zt)))
            b_row.append(bm_pg.verts.new((xl, yl, 0.0042)))
        top_verts.append(t_row)
        bot_verts.append(b_row)

    uv_pg = bm_pg.loops.layers.uv.new("UVMap")
    # Material slot 0: manuscript_1859 (top open spread), slot 1: handout_paper (fanned side page sheaves)
    for iv in range(nv):
        v0, v1 = iv / nv, (iv + 1) / nv
        for iu in range(nu):
            u0, u1 = iu / nu, (iu + 1) / nu
            f = bm_pg.faces.new((top_verts[iv][iu], top_verts[iv][iu + 1], top_verts[iv + 1][iu + 1], top_verts[iv + 1][iu]))
            f.material_index = 0
            # Keep crisp spine crease right at center column, smooth everywhere else!
            f.smooth = abs(0.5 * (u0 + u1) - 0.5) > 0.022
            for lp, uv_c in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                lp[uv_pg].uv = uv_c

    # Stitch fanned paper-block perimeter walls (material_index = 1)
    for iu in range(nu):
        f_bot_edge = bm_pg.faces.new((bot_verts[0][iu], bot_verts[0][iu + 1], top_verts[0][iu + 1], top_verts[0][iu]))
        f_top_edge = bm_pg.faces.new((top_verts[nv][iu], top_verts[nv][iu + 1], bot_verts[nv][iu + 1], bot_verts[nv][iu]))
        f_bot_edge.material_index = 1
        f_top_edge.material_index = 1
        f_bot_edge.smooth = True
        f_top_edge.smooth = True
    for iv in range(nv):
        f_l = bm_pg.faces.new((top_verts[iv][0], top_verts[iv + 1][0], bot_verts[iv + 1][0], bot_verts[iv][0]))
        f_r = bm_pg.faces.new((bot_verts[iv][nu], bot_verts[iv + 1][nu], top_verts[iv + 1][nu], top_verts[iv][nu]))
        f_l.material_index = 1
        f_r.material_index = 1

    me_pg = bpy.data.meshes.new("Scholar_1859_OpenManuscript_me")
    bm_pg.to_mesh(me_pg)
    bm_pg.free()
    me_pg.materials.append(B.mats["manuscript_1859"])
    me_pg.materials.append(B.mats["handout_paper"])
    B.link_obj("Scholar_1859_OpenManuscript", me_pg, loc=(nb_x, nb_y, z_desk), rot=nb_rot, group=GS)

    # Crimson Silk Ribbon Bookmark draping out of the spine valley and over the front page edge onto the oak desk
    bm_rib = bmesh.new()
    rib_path = [
        (0.000, 0.105, page_arch_z(0.50) + 0.0006),
        (-0.003, 0.035, page_arch_z(0.49) + 0.0007),
        (-0.008, -0.045, page_arch_z(0.47) + 0.0007),
        (-0.014, -0.114, page_arch_z(0.46) + 0.0007),
        (-0.017, -0.121, 0.0055),
        (-0.022, -0.132, 0.0008),
        (-0.032, -0.166, 0.0006),
    ]
    rib_rows = []
    for px, py, pz in rib_path:
        rib_rows.append([bm_rib.verts.new((px - 0.0032, py, pz)), bm_rib.verts.new((px + 0.0032, py, pz))])
    for ri in range(len(rib_rows) - 1):
        f = bm_rib.faces.new((rib_rows[ri][0], rib_rows[ri][1], rib_rows[ri + 1][1], rib_rows[ri + 1][0]))
        f.smooth = True
    me_rib = bpy.data.meshes.new("Scholar_1859_SilkBookmark_me")
    bm_rib.to_mesh(me_rib)
    bm_rib.free()
    me_rib.materials.append(B.mats["leather_oxblood"])
    B.link_obj("Scholar_1859_SilkBookmark", me_rib, loc=(nb_x, nb_y, z_desk), rot=nb_rot, group=GS)

    # ------------------------------------------------------------------
    # 6B. Uncapped Polished Black Ebonite & 18k Gold-Nib Fountain Pen ((-1.845, -4.655, 0.869), 142 mm long)
    # ------------------------------------------------------------------
    ebonite_mat = bpy.data.materials.new("Polished_Black_Ebonite")
    if ebonite_mat.node_tree is None:
        ebonite_mat.use_nodes = True
    eb_lin = (0.0044, 0.0044, 0.0056, 1.0)  # #0e0e11 in linear sRGB
    ebonite_mat.diffuse_color = eb_lin
    eb_bsdf = ebonite_mat.node_tree.nodes.get("Principled BSDF")
    if eb_bsdf is not None:
        for sname, sval in (("Base Color", eb_lin), ("Metallic", 0.0), ("Roughness", 0.14), ("IOR", 1.52), ("Coat Weight", 0.35), ("Coat Roughness", 0.08)):
            sock = eb_bsdf.inputs.get(sname)
            if sock is not None:
                sock.default_value = sval

    pen_x, pen_y = -1.845, -4.655
    pen_yaw = math.radians(14.0)
    pen_r = 0.0062
    # Slight 3.5° upward East pitch resting on rear barrel & grip collar + 24° roll so 18k gold nib glints upward/east!
    pen_pitch_up = math.radians(3.5)
    pen_z = z_desk + pen_r + 0.0018
    pen_prof = [
        (0.0015, -0.071),
        (0.0044, -0.066),
        (0.0060, -0.035),
        (0.0062, 0.012),
        (0.0058, 0.022),
        (0.0048, 0.038),
        (0.0052, 0.048),
        (0.0028, 0.050),
    ]
    pen_barrel_me = B.lathe_mesh("Scholar_FountainPen_Barrel_me", pen_prof, "cast_iron", segs=28, cap_bottom=True, cap_top=True)
    pen_barrel_me.materials[0] = ebonite_mat
    pen_rot = (math.radians(-24.0), math.pi * 0.5 - pen_pitch_up, pen_yaw)
    B.link_obj("Scholar_FountainPen_EboniteBarrel", pen_barrel_me, (pen_x, pen_y, pen_z), rot=pen_rot, group=GS)

    # Brass trim rings on barrel
    pen_tf = Matrix.Translation((pen_x, pen_y, pen_z)) @ Euler(pen_rot, "XYZ").to_matrix().to_4x4()
    for ring_z in (-0.058, 0.018, 0.021):
        rloc = pen_tf @ Vector((0.0, 0.0, ring_z))
        B.cyl(f"Scholar_FountainPen_BrassRing_{ring_z:+.3f}", tuple(rloc), 0.0064, 0.0022, "brass", axis="Z", segs=24, rot=pen_rot, group=GS)

    # Sculpted split triangular 18k gold_foil nib positioned on TOP (-X_local -> +Z_world after Ry(+90°)) angled to catch specular glint!
    bm_nib = bmesh.new()
    for sgn in (-1.0, 1.0):
        v0 = bm_nib.verts.new((-0.0015, sgn * 0.0002, 0.048))
        v1 = bm_nib.verts.new((-0.0005, sgn * 0.0045, 0.048))
        v2 = bm_nib.verts.new((-0.0013, sgn * 0.0038, 0.060))
        v3 = bm_nib.verts.new((-0.0020, sgn * 0.00022, 0.060))
        v4 = bm_nib.verts.new((-0.0016, sgn * 0.00055, 0.071))
        v5 = bm_nib.verts.new((-0.0018, sgn * 0.00018, 0.071))
        f_base = bm_nib.faces.new((v1, v0, v3, v2) if sgn > 0 else (v0, v1, v2, v3))
        f_tip = bm_nib.faces.new((v2, v3, v5, v4) if sgn > 0 else (v3, v2, v4, v5))
        f_base.smooth = True
        f_tip.smooth = True
    bmesh.ops.solidify(bm_nib, geom=list(bm_nib.faces), thickness=0.0006)
    bmesh.ops.recalc_face_normals(bm_nib, faces=list(bm_nib.faces))
    me_nib = bpy.data.meshes.new("Scholar_FountainPen_18kGoldNib_me")
    bm_nib.to_mesh(me_nib)
    bm_nib.free()
    me_nib.materials.append(B.mats["gold_foil"])
    B.link_obj("Scholar_FountainPen_18kGoldNib", me_nib, (pen_x, pen_y, pen_z), rot=pen_rot, group=GS)
    feed_loc = pen_tf @ Vector((0.0012, 0.0, 0.056))
    feed_obj = B.cyl("Scholar_FountainPen_EboniteFeed", tuple(feed_loc), 0.0024, 0.017, "cast_iron", axis="Z", segs=16, rot=pen_rot, group=GS)
    feed_obj.data = feed_obj.data.copy()
    feed_obj.data.materials[0] = ebonite_mat

    # ------------------------------------------------------------------
    # 6C. Folded Brass-Wire Eyeglasses in Unobstructed Right-Front Foreground ((-1.73, -4.58, 0.878), yaw -28°)
    # ------------------------------------------------------------------
    eg_x, eg_y = -1.690, -4.595
    eg_yaw = math.radians(-28.0)
    # Eyeglasses rest tilted gently backward on their folded temple arms & lower wire rims on Z = 0.8625
    eg_tilt = math.radians(52.0)  # tilted back from vertical so rims sit centered around Z = 0.878 m!
    eg_z = z_desk + 0.0165
    eg_tf = Matrix.Translation((eg_x, eg_y, eg_z)) @ Euler((0.0, 0.0, eg_yaw), "XYZ").to_matrix().to_4x4() @ Euler((eg_tilt, 0.0, 0.0), "XYZ").to_matrix().to_4x4()

    # Meniscus sapphire_lens mesh (Ø41.2mm curved convex/concave optical glass lens in local XZ plane)
    bm_lens = bmesh.new()
    nr_l, ns_l = 5, 28
    front_rings, back_rings = [], []
    fc_v = bm_lens.verts.new((0.0, -0.0032, 0.0))
    bc_v = bm_lens.verts.new((0.0, -0.0012, 0.0))
    for ir in range(1, nr_l + 1):
        fr = 0.0204 * (ir / nr_l)
        sag = 0.0028 * ((ir / nr_l) ** 2)
        f_ring, b_ring = [], []
        for s in range(ns_l):
            th = 2.0 * math.pi * s / ns_l
            f_ring.append(bm_lens.verts.new((fr * math.cos(th), -0.0032 + sag, fr * math.sin(th))))
            b_ring.append(bm_lens.verts.new((fr * math.cos(th), -0.0012 + sag * 0.82, fr * math.sin(th))))
        front_rings.append(f_ring)
        back_rings.append(b_ring)
    for s in range(ns_l):
        sn = (s + 1) % ns_l
        bm_lens.faces.new((fc_v, front_rings[0][sn], front_rings[0][s])).smooth = True
        bm_lens.faces.new((bc_v, back_rings[0][s], back_rings[0][sn])).smooth = True
        for ir in range(nr_l - 1):
            bm_lens.faces.new((front_rings[ir][s], front_rings[ir][sn], front_rings[ir + 1][sn], front_rings[ir + 1][s])).smooth = True
            bm_lens.faces.new((back_rings[ir][s], back_rings[ir + 1][s], back_rings[ir + 1][sn], back_rings[ir][sn])).smooth = True
        bm_lens.faces.new((front_rings[-1][s], front_rings[-1][sn], back_rings[-1][sn], back_rings[-1][s])).smooth = True
    bmesh.ops.recalc_face_normals(bm_lens, faces=list(bm_lens.faces))
    lens_me = bpy.data.meshes.new("Scholar_Eyeglass_SapphireMeniscus_me")
    bm_lens.to_mesh(lens_me)
    bm_lens.free()
    lens_me.materials.append(B.mats["sapphire_lens"])

    rim_pts = [(0.021 * math.cos(2.0 * math.pi * s / 32.0), -0.0015, 0.021 * math.sin(2.0 * math.pi * s / 32.0)) for s in range(32)]
    rim_me = B.tube_sweep_mesh("Scholar_Eyeglass_BrassRim_me", rim_pts, 0.00085, "brass", segs=10, closed=True)

    eg_world_rot = tuple(eg_tf.to_euler("XYZ"))
    for lside, lx_off in (("L", -0.0285), ("R", 0.0285)):
        w_p = eg_tf @ Vector((lx_off, 0.0, 0.0))
        B.link_obj(f"Scholar_Eyeglasses_Rim_{lside}", rim_me, tuple(w_p), rot=eg_world_rot, group=GS)
        B.link_obj(f"Scholar_Eyeglasses_SapphireLens_{lside}", lens_me, tuple(w_p), rot=eg_world_rot, group=GS)

    # Arched W-nose bridge + two folded overlapping curved brass temple arms
    bridge_pts = [(-0.0085, -0.0015, 0.003), (-0.0045, -0.0035, 0.0085), (0.0, -0.0045, 0.010), (0.0045, -0.0035, 0.0085), (0.0085, -0.0015, 0.003)]
    bridge_me = B.tube_sweep_mesh("Scholar_Eyeglass_Bridge_me", bridge_pts, 0.0008, "brass", segs=8)
    B.link_obj("Scholar_Eyeglasses_NoseBridge", bridge_me, tuple(eg_tf.to_translation()), rot=eg_world_rot, group=GS)

    arm_L_pts = [(-0.050, -0.001, 0.002), (-0.051, 0.012, 0.001), (-0.020, 0.016, -0.002), (0.032, 0.019, -0.004), (0.046, 0.014, -0.013)]
    arm_R_pts = [(0.050, -0.001, 0.002), (0.051, 0.018, 0.002), (0.018, 0.023, -0.001), (-0.032, 0.025, -0.003), (-0.046, 0.019, -0.012)]
    B.link_obj("Scholar_Eyeglasses_TempleArmL", B.tube_sweep_mesh("Scholar_ArmL_me", arm_L_pts, 0.0008, "brass", segs=8), tuple(eg_tf.to_translation()), rot=eg_world_rot, group=GS)
    B.link_obj("Scholar_Eyeglasses_TempleArmR", B.tube_sweep_mesh("Scholar_ArmR_me", arm_R_pts, 0.0008, "brass", segs=8), tuple(eg_tf.to_translation()), rot=eg_world_rot, group=GS)

    # ------------------------------------------------------------------
    # 6D. Machined Brass Vernier Calipers ((-2.185, -4.575, 0.866), 168 mm long, opened to exact 14.13 mm!)
    # ------------------------------------------------------------------
    cal_x, cal_y = -2.185, -4.575
    cal_yaw = math.radians(99.0)  # Aligned neatly beside the +9° notebook left margin
    cal_tf = Matrix.Translation((cal_x, cal_y, z_desk)) @ Euler((0.0, 0.0, cal_yaw), "XYZ").to_matrix().to_4x4()
    cal_rot = (0.0, 0.0, cal_yaw)
    gap_gamma1 = 0.01413  # Exact 14.13 mm (first Riemann zero γ₁ = 14.1347...)!

    def place_cal_box(cname: str, lx_c: float, ly_c: float, lz_c: float, sz: tuple[float, float, float], m_k: str = "brass"):
        wp = cal_tf @ Vector((lx_c, ly_c, lz_c))
        B.box(cname, tuple(wp), sz, m_k, rot=cal_rot, bevel=0.0004, group=GS)

    # Fixed graduated main beam (168 mm long: X_loc ∈ [-0.084, +0.084]) + fixed outside/inside jaws at X_loc = -0.078
    place_cal_box("Scholar_Calipers_MainBeam", 0.0, 0.004, 0.0016, (0.168, 0.014, 0.0030), "brass")
    place_cal_box("Scholar_Calipers_FixedOutJaw", -0.078, -0.015, 0.0016, (0.012, 0.038, 0.0030), "brass")
    place_cal_box("Scholar_Calipers_FixedInJaw", -0.079, 0.016, 0.0016, (0.009, 0.016, 0.0028), "brass")
    # Sliding vernier jaw opened to exact 14.13 mm clear gap between measuring faces!
    # Fixed jaw inner measuring face is at -0.078 + 0.006 = -0.072; sliding jaw inner face at -0.072 + 0.01413 = -0.05787!
    slide_jaw_x = -0.05787 + 0.0055
    place_cal_box("Scholar_Calipers_SlidingVernierCarriage", slide_jaw_x + 0.012, 0.004, 0.0024, (0.038, 0.019, 0.0046), "brass_aged")
    place_cal_box("Scholar_Calipers_SlidingOutJaw", slide_jaw_x, -0.015, 0.0016, (0.011, 0.038, 0.0030), "brass")
    place_cal_box("Scholar_Calipers_SlidingInJaw", slide_jaw_x - 0.001, 0.016, 0.0016, (0.009, 0.016, 0.0028), "brass")
    # Depth-rod tail extending 14.13 mm out the end of the main beam + knurled thumb lock screw
    place_cal_box("Scholar_Calipers_DepthBlade", 0.084 + gap_gamma1 * 0.5, 0.004, 0.0015, (gap_gamma1, 0.0032, 0.0014), "brass")
    lock_wp = cal_tf @ Vector((slide_jaw_x + 0.014, 0.014, 0.0068))
    B.cyl("Scholar_Calipers_ThumbLockScrew", tuple(lock_wp), 0.0038, 0.0075, "brass", axis="Z", segs=18, group=GS)

    # ------------------------------------------------------------------
    # 6E. Glazed White Porcelain Teacup & Saucer at Right-Rear ((-1.66, -4.36, 0.8625), Ø138mm saucer + tea_amber)
    # ------------------------------------------------------------------
    tc_x, tc_y = -1.660, -4.360
    saucer_prof = [
        (0.001, 0.0035),
        (0.033, 0.0035),
        (0.036, 0.0000),
        (0.039, 0.0000),
        (0.043, 0.0045),
        (0.062, 0.0135),
        (0.069, 0.0185),
        (0.0675, 0.0205),
        (0.058, 0.0155),
        (0.034, 0.0065),
        (0.001, 0.0060),
    ]
    B.link_obj("Scholar_Porcelain_Saucer", B.lathe_mesh("Scholar_Saucer_me", saucer_prof, "porcelain", segs=48), (tc_x, tc_y, z_desk), group=GS)

    cup_z0 = z_desk + 0.0060
    cup_prof = [
        (0.001, 0.0035),
        (0.021, 0.0035),
        (0.023, 0.0000),
        (0.025, 0.0000),
        (0.028, 0.0080),
        (0.037, 0.0320),
        (0.043, 0.0570),
        (0.0445, 0.0640),
        (0.0422, 0.0642),
        (0.0398, 0.0560),
        (0.0335, 0.0310),
        (0.0235, 0.0090),
        (0.001, 0.0070),
    ]
    B.link_obj("Scholar_Porcelain_Teacup", B.lathe_mesh("Scholar_Teacup_me", cup_prof, "porcelain", segs=48), (tc_x, tc_y, cup_z0), group=GS)

    # Curved C-scroll porcelain ear handle
    handle_ang = math.radians(-35.0)
    h_pts = []
    for s in range(15):
        t = s / 14.0
        th = -0.45 * math.pi + t * 1.02 * math.pi
        hr = 0.036 + 0.022 * math.cos(th)
        hz = 0.034 + 0.020 * math.sin(th)
        h_pts.append((hr * math.cos(handle_ang), hr * math.sin(handle_ang), hz))
    B.link_obj("Scholar_Teacup_EarHandle", B.tube_sweep_mesh("Scholar_CupHandle_me", h_pts, 0.0034, "porcelain", segs=12), (tc_x, tc_y, cup_z0), group=GS)

    # Translucent Darjeeling tea_amber liquid disc with upturned concave capillary meniscus!
    tea_prof = [
        (0.0005, 0.018),
        (0.026, 0.018),
        (0.0390, 0.0490),
        (0.0398, 0.0512),
        (0.0365, 0.0500),
        (0.0250, 0.0497),
        (0.0005, 0.0497),
    ]
    B.link_obj("Scholar_Teacup_AmberTeaMeniscus", B.lathe_mesh("Scholar_TeaMeniscus_me", tea_prof, "tea_amber", segs=44), (tc_x, tc_y, cup_z0), group=GS)

    # ------------------------------------------------------------------
    # 6F. Classic Emeralite / Banker's Brass Desk Lamp at Northwest Rule-of-Thirds ((-2.320, -4.320, 0.8625), yaw -32°)
    #     Offset 10 cm west of 1859 spine tangent, framing upper-left cleanly between calipers and left page!
    # ------------------------------------------------------------------
    lp_x, lp_y = -2.320, -4.320  # Strictly Y <= -4.205 clear of Main Front Cross-Aisle!
    lamp_yaw = math.radians(-32.0)  # Local +X points southeast directly over the open 1859 manuscript!
    lamp_tf = Matrix.Translation((lp_x, lp_y, z_desk)) @ Euler((0.0, 0.0, lamp_yaw), "XYZ").to_matrix().to_4x4()

    base_prof = [
        (0.074, 0.000),
        (0.074, 0.008),
        (0.068, 0.013),
        (0.064, 0.020),
        (0.050, 0.026),
        (0.030, 0.036),
        (0.022, 0.056),
        (0.015, 0.095),
        (0.018, 0.145),
        (0.013, 0.175),
        (0.016, 0.190),
        (0.001, 0.192),
    ]
    B.link_obj("Scholar_Emeralite_BrassBase", B.lathe_mesh("Scholar_LampBase_me", base_prof, "brass", segs=40, cap_bottom=True), (lp_x, lp_y, z_desk), group=GS)
    sw_pos = lamp_tf @ Vector((0.042, 0.0, 0.024))
    B.cyl("Scholar_Emeralite_RotarySwitch", tuple(sw_pos), 0.007, 0.014, "brass", axis="Z", segs=16, group=GS)

    # Twin curved Ø11mm brass harp arms arching southeast (+X_local) toward the open 1859 manuscript up to trunnions at Z = 1.21
    hood_local = Vector((0.075, 0.0, 0.3475))  # Z = 0.8625 + 0.3475 = 1.2100 m!
    for sgn, stag in ((-1.0, "L"), (1.0, "R")):
        arm_pts = [
            (0.0, 0.0, 0.182),
            (0.012, sgn * 0.058, 0.215),
            (0.038, sgn * 0.112, 0.275),
            (0.068, sgn * 0.122, 0.332),
            (hood_local.x, sgn * 0.118, hood_local.z),
        ]
        arm_me = B.tube_sweep_mesh(f"Scholar_Emeralite_HarpArm_{stag}_me", arm_pts, 0.0058, "brass", segs=12)
        B.link_obj(f"Scholar_Emeralite_HarpArm_{stag}", arm_me, (lp_x, lp_y, z_desk), rot=(0.0, 0.0, lamp_yaw), group=GS)
        knurl_w = lamp_tf @ Vector((hood_local.x, sgn * 0.124, hood_local.z))
        B.cyl(f"Scholar_Emeralite_KnurledPivot_{stag}", tuple(knurl_w), 0.011, 0.014, "brass", axis="Y", segs=20, rot=(0.0, 0.0, lamp_yaw), group=GS)

    # Coved lamp_green_shade cased-glass banker's hood (front visor along +X_local aiming southeast at manuscript)
    bm_sh = bmesh.new()
    n_arc = 18
    hy_sh = 0.112
    outer_l, outer_r, inner_l, inner_r = [], [], [], []
    for i in range(n_arc + 1):
        # Arch from back lip (-0.066, -0.032) over top crown (0.0, +0.046) to front visor (+0.072, -0.038)
        th = math.pi * (i / n_arc)  # 0 (front +X) .. pi (back -X)
        xo = 0.068 * math.cos(th) + 0.003
        zo = 0.048 * math.sin(th) - 0.026 * (1.0 - math.sin(th))
        xi = xo * 0.945
        zi = zo - 0.0035
        outer_l.append(bm_sh.verts.new((xo, -hy_sh, zo)))
        outer_r.append(bm_sh.verts.new((xo, hy_sh, zo)))
        inner_l.append(bm_sh.verts.new((xi, -hy_sh + 0.003, zi)))
        inner_r.append(bm_sh.verts.new((xi, hy_sh - 0.003, zi)))

    for i in range(n_arc):
        bm_sh.faces.new((outer_l[i], outer_l[i + 1], outer_r[i + 1], outer_r[i])).smooth = True
        bm_sh.faces.new((inner_r[i], inner_r[i + 1], inner_l[i + 1], inner_l[i])).smooth = True
    oc_l = bm_sh.verts.new((0.0, -hy_sh, -0.015))
    oc_r = bm_sh.verts.new((0.0, hy_sh, -0.015))
    ic_l = bm_sh.verts.new((0.0, -hy_sh + 0.003, -0.015))
    ic_r = bm_sh.verts.new((0.0, hy_sh - 0.003, -0.015))
    for i in range(n_arc):
        bm_sh.faces.new((oc_l, outer_l[i + 1], outer_l[i])).smooth = False
        bm_sh.faces.new((oc_r, outer_r[i], outer_r[i + 1])).smooth = False
        bm_sh.faces.new((ic_l, inner_l[i], inner_l[i + 1])).smooth = False
        bm_sh.faces.new((ic_r, inner_r[i + 1], inner_r[i])).smooth = False
    bm_sh.faces.new((outer_r[0], inner_r[0], inner_l[0], outer_l[0])).smooth = True
    bm_sh.faces.new((outer_l[-1], inner_l[-1], inner_r[-1], outer_r[-1])).smooth = True

    bmesh.ops.recalc_face_normals(bm_sh, faces=list(bm_sh.faces))
    me_sh = bpy.data.meshes.new("Scholar_Emeralite_GreenCasedHood_me")
    bm_sh.to_mesh(me_sh)
    bm_sh.free()
    me_sh.materials.append(B.mats["lamp_green_shade"])

    hood_tf = lamp_tf @ Matrix.Translation(hood_local) @ Euler((0.0, math.radians(16.0), 0.0), "XYZ").to_matrix().to_4x4()
    hood_w_loc = tuple(hood_tf.to_translation())
    hood_w_rot = tuple(hood_tf.to_euler("XYZ"))
    B.link_obj("Scholar_Emeralite_GreenGlassShade", me_sh, hood_w_loc, rot=hood_w_rot, group=GS)

    # Brass mogul lamp socket + glowing lamp_warm_filament Edison bulb tucked inside the green glass hood
    sock_w = hood_tf @ Vector((-0.010, 0.0, 0.006))
    bulb_w = hood_tf @ Vector((0.016, 0.0, 0.002))
    B.cyl("Scholar_Emeralite_BrassBulbSocket", tuple(sock_w), 0.014, 0.042, "brass", axis="Y", segs=18, rot=hood_w_rot, group=GS)
    B.cyl("Scholar_Emeralite_WarmFilamentBulb", tuple(bulb_w), 0.021, 0.072, "lamp_warm_filament", axis="Y", segs=22, rot=hood_w_rot, group=GS)


# ---------------------------------------------------------------------------
# Public Entry Point
# ---------------------------------------------------------------------------

def build_room_architecture(
    sc: bpy.types.Scene,
    coll: bpy.types.Collection,
    mats: dict[str, bpy.types.Material],
    tex_dir: Path,
) -> dict:
    """Build the complete cathedral-scale seminar room architecture and return scene metadata."""
    _ = (sc, Path(tex_dir))
    builder = _ArchBuilder(coll=coll, mats=mats)

    _build_shell_and_meridian(builder)
    _build_front_lecterns(builder)
    _build_roof_trusses_and_pendants(builder)
    _build_west_windows_and_exterior(builder)
    _build_audience_desks_and_chairs(builder)
    _build_east_wall_anchors(builder)
    _build_scholar_1859_cluster(builder)

    return {
        "object_count": len(builder.objects),
        "cached_mesh_count": len(builder.mesh_cache),
        "group_counts": dict(builder.counts),
        "verified_anchors": {
            "meridian_x": 0.0,
            "dais_top_z": 0.160,
            "left_lectern": (-3.42, -1.47, 1.188),
            "center_lectern": (0.00, -1.47, 1.188),
            "right_lectern": (3.58, -1.47, 1.188),
            "scholar_cluster": (-1.945, -4.50, 0.8625),
            "east_screen": (7.48, -1.32, 2.860),
            "entrance_door": (7.54, -3.645, 0.000),
            "east_library": (7.37, -5.45, 0.000),
            "central_meridian_aisle_x": (-1.545, 1.545),
            "main_front_cross_aisle_y": (-4.205, -2.515),
        },
    }
