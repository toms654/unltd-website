"""Makes part.bin: the layers of the part that prints as you scroll, sliced from an STL file.
Not part of the normal build. Run it again only when the part or its angle changes:
  pip install trimesh shapely scipy networkx
  python3 tools/part-layers.py "Main Body_L_REV1_Work in Progress.stl" --turn 160
The STL itself stays out of this repository: only the sliced outlines go in part.bin.

--turn turns the part about its upright axis (degrees, anticlockwise seen from above). At 0 the viewer
looks at the part from its -Y side, with +X to the right; 180 shows the +Y side.

part.bin is little-endian int16: layer count, height of the part in part radii x 10000, then per layer the
number of outlines, and per outline its number of points and the points (x, y in part radii x 30000, y grows
towards the viewer). Solid outlines run anticlockwise (positive area), holes clockwise."""
import argparse, math, struct, sys
import numpy as np, trimesh
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient

ap = argparse.ArgumentParser()
ap.add_argument('stl')
ap.add_argument('--turn', type=float, default=0)
ap.add_argument('--layers', type=int, default=140)
ap.add_argument('--fit', type=float, default=1.0, help='largest distance from the centre, in part radii')
ap.add_argument('--tol', type=float, default=0.0015, help='simplify outlines to this many part radii')
ap.add_argument('--out', default='part.bin')
a = ap.parse_args()

m = trimesh.load(a.stl, force='mesh')
c, s = math.cos(math.radians(a.turn)), math.sin(math.radians(a.turn))
T = np.eye(4); T[:2, :2] = [[c, -s], [s, c]]
m.apply_transform(T)
lo, hi = m.bounds
mid = (lo[:2] + hi[:2]) / 2
m.apply_translation([-mid[0], -mid[1], -lo[2]])
H = hi[2] - lo[2]
scale = a.fit / np.max(np.hypot(m.vertices[:, 0], m.vertices[:, 1]))
Q = 30000

zs = [(k + 0.5) / a.layers * H for k in range(a.layers)]
secs = m.section_multiplane(plane_origin=[0, 0, 0], plane_normal=[0, 0, 1], heights=zs)
out = [a.layers, round(H * scale * 10000)]
pts = 0
for k, sec in enumerate(secs):
    rings = []
    for p in (sec.polygons_full if sec is not None else []):
        # x stays, y flips: seen from -Y with z up, +X is on the right and -Y is nearest
        p = Polygon([(x * scale, -y * scale) for x, y in p.exterior.coords], [[(x * scale, -y * scale) for x, y in h.coords] for h in p.interiors])
        p = orient(p.simplify(a.tol), 1.0)
        if p.is_empty or p.geom_type != 'Polygon': continue
        for r, solid in [(p.exterior, True)] + [(h, False) for h in p.interiors]:
            ring = Polygon(r)
            if ring.area < 3e-5: continue
            xy = np.asarray(r.coords)[:-1]
            rings.append((solid, ring.area, xy))
    rings.sort(key=lambda r: (not r[0], -r[1]))           # solids first, the largest leading; then holes
    out.append(len(rings))
    for _, _, xy in rings:
        out.append(len(xy)); pts += len(xy)
        out.extend(int(v) for v in np.round(xy * Q).astype(int).ravel())
arr = np.array(out)
assert arr.max() < 32768 and arr.min() >= -32768
open(a.out, 'wb').write(struct.pack('<%dh' % len(out), *out))
print('%s: %d layers, %d points, %d bytes, height %.3f part radii' % (a.out, a.layers, pts, len(out) * 2, H * scale), file=sys.stderr)
