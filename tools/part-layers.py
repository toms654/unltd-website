"""Makes part.json: the layers of the part that prints as you scroll, sliced from an STL file.
Not part of the normal build. Run it again only when the part or its angle changes:
  pip install trimesh shapely scipy networkx
  python3 tools/part-layers.py "Main Body_L_REV1_Work in Progress.stl" --turn 160
The STL itself stays out of this repository: only the sliced outlines go in part.json.

--turn turns the part about its upright axis (degrees, anticlockwise seen from above). At 0 the viewer
looks at the part from its -Y side, with +X to the right; 180 shows the +Y side.

part.json is [layer count, height of the part in part radii x 10000, layers]. A layer is a list of outlines, solids
first (the largest leading), then holes. An outline is [x0, y0, dx1, dy1, dx2, dy2 ...]: its first point, then each
point as a step from the one before, in part radii x 10000; y grows towards the viewer. Solids run anticlockwise
(positive area), holes clockwise."""
import argparse, json, math, sys
import numpy as np, trimesh
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient

ap = argparse.ArgumentParser()
ap.add_argument('stl')
ap.add_argument('--turn', type=float, default=0)
ap.add_argument('--layers', type=int, default=140)
ap.add_argument('--fit', type=float, default=1.0, help='largest distance from the centre, in part radii')
ap.add_argument('--tol', type=float, default=0.0015, help='simplify outlines to this many part radii')
ap.add_argument('--out', default='part.json')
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
Q = 10000

zs = [(k + 0.5) / a.layers * H for k in range(a.layers)]
secs = m.section_multiplane(plane_origin=[0, 0, 0], plane_normal=[0, 0, 1], heights=zs)
layers = []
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
    outlines = []
    for _, _, xy in rings:
        q = np.round(xy * Q).astype(int)
        q[1:] = np.diff(q, axis=0)
        outlines.append([int(v) for v in q.ravel()]); pts += len(q)
    layers.append(outlines)
text = json.dumps([a.layers, round(H * scale * 10000), layers], separators=(',', ':'))
open(a.out, 'w').write(text + '\n')
print('%s: %d layers, %d points, %d bytes, height %.3f part radii' % (a.out, a.layers, pts, len(text), H * scale), file=sys.stderr)
