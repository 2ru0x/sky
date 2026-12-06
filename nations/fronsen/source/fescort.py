"""Fronsen escort interceptor 칼새 (12 m class) - original design, same family as the battle wing.
Short armoured pod with a nose intake, swept wing with raked tips and fences, single early jet,
framed bubble canopy, twin fixed cannons in the wing roots. glTF: Y up, +Z bow, metres.
usage: python3 fescort.py out.glb"""
import sys, numpy as np
from geo import *

OUT = sys.argv[1]
def orient_vol(p, c=None):
    c = p.P.mean(0) if c is None else np.asarray(c)
    a, b, cc = p.P[p.F[:, 0]], p.P[p.F[:, 1]], p.P[p.F[:, 2]]
    n = np.cross(b - a, cc - a); cen = (a + b + cc) / 3
    return Part(p.P, p.F[:, ::-1], p.UV[:, ::-1], p.smooth, p.tint) if np.einsum('ij,ij->', cen - c, n) < 0 else p
def ft(x, tr):
    x = np.clip(x, 0, 1); return 5 * tr * (0.2969 * np.sqrt(x) - 0.1260 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4) + 0.003 * x

def quad_cen(p, nq):
    """triangle centroids, with both triangles of each loft cell sharing the cell centre (zones follow the grid)"""
    a, b, c = p.P[p.F[:, 0]], p.P[p.F[:, 1]], p.P[p.F[:, 2]]; cen = (a + b + c) / 3
    cen[:nq] = cen[nq:2 * nq] = (cen[:nq] + cen[nq:2 * nq]) / 2
    return cen

ROOT = Node("FronsenInterceptor")
BODY = ROOT.child(Node("Airframe"))
DET = ROOT.child(Node("Details"))
GUNS = ROOT.child(Node("Guns"))

# ---- wing: half span 6 m, 35 deg sweep, raked tips, slight anhedral; zoned skin (no overlays)
HS, C0, CT, LE0 = 6.0, 4.6, 1.5, 1.6
def le(a): return LE0 - a * np.tan(np.radians(35)) - np.clip(a - 5.2, 0, None) * 0.9          # raked tip
def ch(a): return C0 + (CT - C0) * a / HS - np.clip(a - 5.2, 0, None) * 0.6
def wsurf(x, xc, top):
    a = abs(x); c = ch(a); y = (1 if top else -1) * ft(xc, 0.11) * c - 0.06 * a
    return np.array([x, y, le(a) - xc * c])
NC = 16
xcs = 0.5 * (1 - np.cos(np.linspace(0, np.pi, NC)))
for sx in (1, -1):
    stations = sx * np.r_[0.7, 1.4, 2.4, 3.4, 4.4, 5.2, 5.6, 6.0]
    rings = np.array([[wsurf(x, c, True) for c in xcs[::-1]] + [wsurf(x, c, False) for c in xcs[1:]] for x in stations])
    w = orient_vol(loft(rings, True, smooth=30, cap0=True, cap1=True), [sx * 3.0, 0, 0])
    cen = quad_cen(w, (len(stations) - 1) * (2 * NC - 1))
    A = np.abs(cen[:, 0]); XC = np.clip((le(A) - cen[:, 2]) / ch(A), 0, 1); top = cen[:, 1] > -0.06 * A
    m = np.where(top, "paint_hi", "paint_lo").astype(object)
    m[(XC < 0.04)] = "steel"                                     # armoured leading edge
    m[top & (XC > 0.25) & (XC < 0.5) & (A > 2.0) & (A < 3.6)] = "paint_mid"   # fuel cell panel
    m[(XC > 0.78)] = "paint_mid"                                 # elevons (hinge line by colour)
    for mm in sorted(set(m)):
        BODY.add(mm, Part(w.P, w.F[m == mm], w.UV[m == mm], w.smooth, w.tint))
    # wing fence + tip light
    a = 3.9; BODY.add("steel", convex([(sx * a + dx, wsurf(sx * a, c, True)[1] + h, wsurf(sx * a, c, True)[2]) for dx in (-0.03, 0.03) for c, h in [(0.0, 0.0), (0.05, 0.28), (0.7, 0.2), (0.9, 0.0)]]))
    BODY.add("glass", cbox(0.12, 0.08, 0.3, 0.02).tf(T(sx * 5.95, -0.3, float(le(5.95)) - 0.4)))

# ---- pod: armoured nose with intake, cockpit hump, jet tail; quad-zoned armour belt
zs = np.r_[4.45, 4.3, 4.0, np.linspace(3.4, -3.4, 10), -3.9]
def pod(z):
    r = 0.8 * np.sqrt(np.clip(1 - ((z - 0.25) / 4.6) ** 2, 0.2, 1)); hump = 0.28 * np.exp(-((z - 1.0) / 1.6) ** 2)
    return r, hump
th = np.linspace(0, 2 * np.pi, 16, endpoint=False)
prings = []
for z in zs:
    r, hump = pod(z)
    prings.append(np.stack([r * np.cos(th), 0.1 + r * 0.95 * np.sin(th) + hump * np.clip(np.sin(th), 0, None) ** 2, np.full_like(th, z)], 1))
pp = orient_vol(loft(np.array(prings), True, smooth=40), [0, 0.1, 0])
cen = quad_cen(pp, (len(zs) - 1) * len(th))
belt = (cen[:, 2] > -1.5) & (cen[:, 2] < 3.0) & (cen[:, 1] < 0.4)
m = np.where(belt, "paint_mid", "paint_hi").astype(object); m[cen[:, 2] < -2.8] = "steel"
for mm in sorted(set(m)):
    BODY.add(mm, Part(pp.P, pp.F[m == mm], pp.UV[m == mm], pp.smooth, pp.tint))
BODY.add("steel", lathe([(0.52, 0.0), (0.64, -0.12), (0.63, -0.4), (0.52, -0.3)], 14).tf(chain(T(0, 0.1, 4.55), Rx(np.pi / 2))))   # intake lip
BODY.add("soot", lathe([(0.52, -0.25), (0.0, -0.3)], 12).tf(chain(T(0, 0.1, 4.55), Rx(np.pi / 2))))
BODY.add("steel", lathe([(0.0, 0.0), (0.2, -0.25), (0.3, -0.55), (0.3, -0.7)], 10).tf(chain(T(0, 0.1, 4.75), Rx(np.pi / 2))))      # starter bullet
for k in range(4):                                                                                                                # stator vanes
    BODY.add("steel", cbox(0.04, 0.42, 0.25, 0.01).tf(chain(T(0, 0.1, 4.3), Rz(np.pi / 4 + k * np.pi / 2), T(0, 0.34, 0))))
BODY.add("steel", lathe([(0.44, 0.0), (0.44, 0.55), (0.38, 0.8), (0.33, 0.78)], 14).tf(chain(T(0, 0.1, -3.75), Rx(-np.pi / 2))))   # exhaust
BODY.add("soot", lathe([(0.0, 0.55), (0.36, 0.6)], 12).tf(chain(T(0, 0.1, -3.75), Rx(-np.pi / 2))))
BODY.add("steel", lathe([(0, 1.1), (0.16, 0.85), (0.26, 0.5)], 8).tf(chain(T(0, 0.1, -3.75), Rx(-np.pi / 2))))                    # tail cone
# canopy: framed bubble, armoured headrest, windscreen
ts = np.linspace(0, np.pi / 2, 7)
canopy = lambda r, h, s: lathe([(r * np.cos(t), h * np.sin(t)) for t in ts], 14).tf(chain(T(0, 0.92, 1.0), S(1, 1, s)))
BODY.add("glass", canopy(0.46, 0.5, 2.1))
for a in (-0.6, 0.0, 0.6):
    BODY.add("steel", lathe([(0.465 * np.cos(t), 0.505 * np.sin(t)) for t in ts], 14, a0=np.pi / 2 + a - 0.06, a1=np.pi / 2 + a + 0.06).tf(chain(T(0, 0.92, 1.0), S(1, 1, 2.1))))
BODY.add("paint_mid", cbox(0.75, 0.1, 0.7, 0.03).tf(chain(T(0, 1.02, 2.15), Rx(0.55))))          # armoured windscreen
BODY.add("paint_mid", cbox(0.5, 0.45, 0.12, 0.03).tf(T(0, 1.15, 0.15)))                          # headrest armour
# fins: dorsal + ventral strake, tail bumper
BODY.add("paint_hi", convex([(dx, y, z) for dx in (-0.06, 0.06) for (y, z) in [(0.65, -1.3), (1.75, -3.3), (1.75, -4.0), (0.6, -3.9)]]))
BODY.add("paint_lo", convex([(dx, y, z) for dx in (-0.05, 0.05) for (y, z) in [(-0.55, -2.2), (-0.95, -3.4), (-0.95, -3.8), (-0.5, -3.7)]]))
# undercarriage doors, pitot, aerial
for sx in (1, -1):
    BODY.add("paint_lo", cbox(0.5, 0.08, 1.4, 0.02).tf(T(sx * 0.42, -0.62, 0.6)))
DET.add("steel", rod([2.6, float(wsurf(2.6, 0.0, False)[1]), float(le(2.6))], [2.6, float(wsurf(2.6, 0.0, False)[1]), float(le(2.6)) + 1.2], 0.03, 5))
DET.add("steel", rod([0, 1.35, -0.2], [0, 1.7, -0.8], 0.025, 4))
DET.add("steel", rod([0, 1.7, -0.8], [0, 1.72, -3.4], 0.012, 3))

# ---- fixed guns in the wing roots (separate nodes: they become weapon mounts)
for sx, nm in ((1, "Gun_L"), (-1, "Gun_R")):
    g = GUNS.child(Node(nm, T(sx * 1.05, -0.05, 1.2)))
    g.add("paint_mid", convex([(dx, dy, dz) for dz, w in [(-0.7, 0.22), (0.5, 0.2), (0.85, 0.12)] for dx, dy in [(-w, -w * 0.7), (w, -w * 0.7), (-w, w * 0.8), (w, w * 0.8)]]))
    g.add("steel", lathe([(0.07, 0.0), (0.07, 1.7), (0.11, 1.75), (0.11, 2.05), (0.08, 2.1)], 8).tf(chain(T(0, 0, 0.75), Rx(np.pi / 2))))
    g.add("soot", cbox(0.12, 0.06, 0.35, 0.01).tf(T(0, -0.17, -0.2)))                             # case ejection chute

g_ = GLB()
for name, rgb in [("paint_hi", (0.16, 0.165, 0.17)), ("paint_lo", (0.13, 0.135, 0.14)), ("paint_mid", (0.105, 0.11, 0.115)), ("steel", (0.2, 0.2, 0.2)), ("soot", (0.03, 0.028, 0.026)), ("glass", (0.02, 0.028, 0.03))]:
    g_.material(name, {"pbrMetallicRoughness": {"baseColorFactor": [*rgb, 1.0], "metallicFactor": 0.5, "roughnessFactor": 0.6}})
g_.add_node(ROOT, lambda P, N: np.ones((len(P), 3)))
g_.write(OUT); print(OUT, "tris:", g_.tris)
