"""Fronsen compact battle wing (SKY-BAT 1.0 size class) - original design.
~158 m span, ~58 m long, ~15 m high. The wing is the hull: armoured centre section, six buried early jets,
manned WWII-pattern gun positions placed at the bureau's slots. glTF frame: Y up, +Z bow, metres.
usage: python3 fwing.py loadout.json out.glb [res]"""
import sys, json, numpy as np
from geo import *

LOAD = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
RES = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
def sg(n, lo=4): return max(lo, int(round(n * RES)))

def orient_ref(p, ref):
    a, b, c = p.P[p.F[:, 0]], p.P[p.F[:, 1]], p.P[p.F[:, 2]]
    n = np.cross(b - a, c - a); cen = (a + b + c) / 3
    return Part(p.P, p.F[:, ::-1], p.UV[:, ::-1], p.smooth, p.tint) if np.einsum('ij,ij->', cen - ref(cen), n) < 0 else p
def orient_vol(p):
    return orient_ref(p, lambda cen: np.broadcast_to(p.P.mean(0), cen.shape))
def split(p, mask):
    return Part(p.P, p.F[mask], p.UV[mask], p.smooth, p.tint), Part(p.P, p.F[~mask], p.UV[~mask], p.smooth, p.tint)
def both(node, mat, part):
    node.add(mat, part); node.add(mat, part.mirror_x())

# ============================================================ airfoil + planform
def ft(x, tr):
    x = np.clip(x, 0, 1)
    return 5 * tr * (0.2969 * np.sqrt(x) - 0.1260 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1015 * x ** 4) + 0.003 * x
def fc(x, cm, p=0.35):
    x = np.clip(x, 0, 1)
    m = np.where(x < p, cm / p ** 2 * (2 * p * x - x ** 2), cm / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x ** 2))
    return m - 0.4 * cm * np.clip((x - 0.8) / 0.2, 0, 1) ** 2       # reflexed trailing edge (tailless trim)

HS, AJ = 79.0, 12.0          # half span, centre-section half width
LE0, C0, CT = 27.0, 51.0, 12.0
SW = np.tan(np.radians(32.0))
TIPR = 6.0
def _tipf(a): return np.sqrt(np.clip(1 - (np.clip(a - (HS - TIPR), 0, None) / TIPR) ** 2, 0.03, 1))
def _cf(a): return C0 + (CT - C0) * np.clip((a - AJ) / (HS - AJ), 0, 1)
def le_z(x):
    a = np.abs(np.asarray(x, float))
    return LE0 - np.clip(a - AJ, 0, None) * SW - (1 - _tipf(a)) * _cf(a) * 0.3
def chord(x):
    a = np.abs(np.asarray(x, float)); return _cf(a) * _tipf(a)
def tr_x(x):
    a = np.abs(np.asarray(x, float)); return np.interp(a, [0, AJ, HS], [0.175, 0.165, 0.10])
def cm_x(x):
    a = np.abs(np.asarray(x, float)); return np.interp(a, [0, AJ, HS], [0.008, 0.012, 0.022])
def yo_x(x):
    a = np.abs(np.asarray(x, float)); return np.clip(a - AJ, 0, None) * np.tan(np.radians(2.5))
def wing_surf(x, xc, top=True):
    x = np.asarray(x, float); xc = np.asarray(xc, float); x, xc = np.broadcast_arrays(x, xc)
    c = chord(x); s = 1 if top else -1
    return np.stack([x, yo_x(x) + (fc(xc, cm_x(x)) + s * ft(xc, tr_x(x))) * c, le_z(x) - xc * c], -1)
def wing_n(x, xc, top=True):
    e = 1e-3
    dx = wing_surf(np.asarray(x) + e * 20, xc, top) - wing_surf(np.asarray(x) - e * 20, xc, top)
    dc = wing_surf(x, np.clip(np.asarray(xc) + e, 0, 1), top) - wing_surf(x, np.clip(np.asarray(xc) - e, 0, 1), top)
    n = np.cross(dc, dx); s = 1 if top else -1
    n = n * np.sign(n[..., 1:2] * s + 1e-12)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)
def wing_ref(cen):
    xc = np.clip((le_z(cen[:, 0]) - cen[:, 2]) / chord(cen[:, 0]), 0, 1)
    return np.stack([cen[:, 0], yo_x(cen[:, 0]) + fc(xc, cm_x(cen[:, 0])) * chord(cen[:, 0]), cen[:, 2]], 1)
def wframe(x, xc, top=True, upright=False):
    p = wing_surf(x, xc, top); n = np.array([0, 1.0 if top else -1.0, 0]) if upright else wing_n(x, xc, top)
    fwd = np.array([0, 0, 1.0]); xa = np.cross(n, fwd); xa /= np.linalg.norm(xa); fz = np.cross(xa, n)
    M = np.eye(4); M[:3, 0] = xa; M[:3, 1] = n; M[:3, 2] = fz; M[:3, 3] = p; return M
def xc_at(x, z): return float((le_z(x) - z) / chord(x))
def wing_patch(x0, x1, c0, c1, top=True, d=0.12, n=3, mat=None, node=None):
    xs = np.linspace(x0, x1, n); cs = np.linspace(c0, c1, n)
    X, C = np.meshgrid(xs, cs, indexing='ij')
    P0 = wing_surf(X, C, top); N0 = wing_n(X, C, top)
    top_ = P0 + N0 * d; edge = P0 - N0 * 0.05
    rings = [edge[0], top_[0]] if False else None
    # raised plate = closed lofted slab (top sheet + skirt)
    ring = lambda A: np.vstack([A[0, :], A[1:, -1], A[-1, ::-1][1:], A[-2:0:-1, 0]])
    p = loft(np.array([ring(edge), ring(top_)]), True, smooth=20, cap1=True)
    return orient_vol(p)

# ============================================================ scene graph
ROOT = Node("FronsenBattleWing")
WING = ROOT.child(Node("Wing_Hull"))
CTRL = ROOT.child(Node("Control_Surfaces"))
ENG = ROOT.child(Node("Jet_Bank"))
CMD = ROOT.child(Node("Bridge"))
DET = ROOT.child(Node("Details"))
TUR = ROOT.child(Node("Gun_Positions"))

NCH = sg(34, 12)
xcs = 0.5 * (1 - np.cos(np.linspace(0, np.pi, NCH)))
def wing_rings(xlist):
    rr = []
    for x in xlist:
        top = wing_surf(np.full(NCH, x), xcs[::-1], True); bot = wing_surf(np.full(NCH - 1, x), xcs[1:], False)
        rr.append(np.vstack([top, bot]))
    return np.array(rr)
xs_half = np.r_[np.linspace(0, AJ, sg(5, 3))[1:], np.linspace(AJ, HS - TIPR, sg(26, 8))[1:], HS - TIPR + TIPR * np.sin(np.linspace(0, np.pi / 2, sg(6, 3)))[1:]]
xs_all = np.r_[-xs_half[::-1], 0.0, xs_half]
skin_p = orient_ref(loft(wing_rings(xs_all), True, smooth=30, cap0=True, cap1=True), wing_ref)
a_, b_, c_ = skin_p.P[skin_p.F[:, 0]], skin_p.P[skin_p.F[:, 1]], skin_p.P[skin_p.F[:, 2]]
cen_ = (a_ + b_ + c_) / 3
# zone per quad (both triangles of a loft cell share a decision) so plate edges follow the grid, no sawtooth
nq = (len(xs_all) - 1) * (2 * NCH - 1)
qc = cen_.copy(); qc[:nq] = qc[nq:2 * nq] = (cen_[:nq] + cen_[nq:2 * nq]) / 2
cen_ = qc
topm = cen_[:, 1] > wing_ref(cen_)[:, 1]
A_ = np.abs(cen_[:, 0]); XC_ = np.clip((le_z(cen_[:, 0]) - cen_[:, 2]) / chord(cen_[:, 0]), 0, 1)
def zone():
    """plating drawn as material zones on the skin itself: no coplanar overlays (painter's-sort safe)"""
    m = np.where(topm, 0, 1).astype(object); m[:] = np.where(topm, "paint_hi", "paint_lo")
    belt = (A_ < 10.5) & (XC_ > 0.1) & (XC_ < 0.74)
    m[belt] = "paint_mid"
    seam = belt & (((XC_ * 34).astype(int) % 5) == 0)
    m[seam] = "steel"
    lead = (A_ > 13) & (A_ < 70) & (XC_ < 0.2) & topm & ((A_.astype(int) // 6) % 2 == 0)
    m[lead] = "paint_mid"
    walk = (A_ > 13) & (A_ < 60) & (XC_ > 0.3) & (XC_ < 0.345) & topm
    m[walk] = "corrugated"
    m[(A_ > 12) & (A_ < 74) & (XC_ < 0.025)] = "steel"                                   # armoured leading-edge strip
    insp = topm & (A_ > 16) & (A_ < 66) & (XC_ > 0.52) & (XC_ < 0.62) & ((A_.astype(int) // 4) % 3 == 1)
    m[insp] = "paint_mid"                                                                   # fuel / inspection panels
    bay = (~topm) & (A_ > 13) & (A_ < 30) & (XC_ > 0.35) & (XC_ < 0.6) & ((A_.astype(int) // 3) % 2 == 0)
    m[bay] = "steel"
    for a in JETS:
        m[(np.abs(A_ - a) < 1.0) & (XC_ > 0.8) & topm] = "soot"
    under = (~topm) & (A_ < 10.5) & (XC_ > 0.18) & (XC_ < 0.78) & ((((XC_ * 34).astype(int)) % 6) != 0)
    m[under] = "paint_mid"
    return m
JETS = [5.6, 8.6, 11.4]
mats = zone()
for mname in sorted(set(mats)):
    sel = mats == mname
    WING.add(mname, Part(skin_p.P, skin_p.F[sel], skin_p.UV[sel], skin_p.smooth, skin_p.tint))

# ---- spine: dorsal hump carrying the command deck, ammunition hoists and the radio mast
spine_z = np.linspace(22.0, -21.0, sg(14, 6))
rings = []
for z in spine_z:
    xc = xc_at(0, z); yt = float(wing_surf(0.0, xc, True)[1])
    f = np.sin(np.clip((22.0 - z) / 43.0, 0, 1) * np.pi) ** 0.5
    w, h = 3.4 * (0.4 + 0.6 * f), 1.7 * f + 0.15
    th = np.linspace(0, np.pi, sg(10, 6))
    rings.append(np.stack([w * np.cos(th), yt - 0.3 + h * np.sin(th) ** 0.8, np.full_like(th, z)], 1))
CMD.add("paint_hi", orient_vol(loft(np.array(rings), False, smooth=40)))
for k in range(1, len(spine_z) - 1, 2):                                   # frame ribs over the spine
    r0 = rings[k]; c0 = r0.mean(0)
    rib = np.array([c0 + (r0 - c0) * [1.06, 1.0, 1] + [0, 0.06, dz] for dz in (-0.22, 0.22)])
    CMD.add("steel", orient_vol(loft(rib, False, smooth=20)))
for k, z in enumerate((20.2, 18.8, 17.4)):                              # stepped command-deck windows
    xc = xc_at(0, z); yt = float(wing_surf(0.0, xc, True)[1]) + 1.0 + 0.25 * k
    for sx in (-1, 1):
        CMD.add("glass", cbox(0.9, 0.35, 0.9, 0.05).tf(chain(T(sx * 1.2, yt, z), Rx(-0.35))))
    CMD.add("glass", cbox(0.9, 0.35, 0.9, 0.05).tf(chain(T(0, yt + 0.1, z), Rx(-0.35))))

# ---- glazed bridge in the leading edge (stepped nose, framed), with armoured visor above
zb = float(le_z(0)); yb = float(wing_surf(0.0, 0.03, True)[1]) * 0.5
ts = np.linspace(0, np.pi / 2, sg(8, 5))
nose = lathe([(4.2 * np.cos(t), 3.4 * np.sin(t)) for t in ts], sg(22, 12)).tf(chain(T(0, yb, zb - 1.2), S(1.0, 0.62, 1.0), Rx(np.pi / 2)))
CMD.add("glass", nose)
for k in range(9):
    a = -np.pi / 2 + np.pi * k / 8
    CMD.add("steel", lathe([(4.25 * np.cos(t), 3.42 * np.sin(t)) for t in ts], sg(22, 12), a0=a - 0.03, a1=a + 0.03).tf(chain(T(0, yb, zb - 1.2), S(1.0, 0.62, 1.0), Rx(np.pi / 2))))
for r in (0.55, 0.85):
    CMD.add("steel", lathe([(4.28 * np.cos(np.arcsin(r)), 3.4 * r), (4.28 * np.cos(np.arcsin(r)) - 0.05, 3.4 * r + 0.08)], sg(22, 12)).tf(chain(T(0, yb, zb - 1.2), S(1.0, 0.62, 1.0), Rx(np.pi / 2))))
CMD.add("paint_mid", cbox(7.4, 0.35, 3.0, 0.12).tf(chain(T(0, yb + 2.4, zb - 1.2), Rx(-0.25))))      # armoured visor
CMD.add("steel", rod([0, yb, zb + 1.8], [0, yb, zb + 5.2], 0.08, 6))                                 # pitot / sounding boom (inside the 30 m envelope)

# ============================================================ six buried early jets: LE intakes, TE nozzles, scorched troughs
for a in JETS:
    for sx in (1, -1):
        x = sx * a
        zl = float(le_z(x)); yc = float(wing_surf(x, 0.04, False)[1]) * 0.35 + float(wing_surf(x, 0.04, True)[1]) * 0.65 - 0.6
        lip = lathe([(1.05, 0.0), (1.22, -0.2), (1.25, -0.6), (1.12, -0.9), (0.95, -0.7)], sg(18, 10)).tf(chain(T(x, yc, zl + 0.15), S(1.05, 0.78, 1.0), Rx(np.pi / 2)))
        ENG.add("steel", orient_vol(lip))
        ENG.add("steel", cbox(0.08, 1.3, 1.4, 0.02).tf(T(x, yc, zl - 0.4)))              # splitter vane
        ENG.add("soot", lathe([(0.97, -0.6), (0.0, -0.65)], sg(16, 8)).tf(chain(T(x, yc, zl + 0.15), S(1.05, 0.78, 1.0), Rx(np.pi / 2))))
        zt = float(le_z(x) - chord(x)); yt = float(wing_surf(x, 0.985, True)[1]) - 0.5
        noz = lathe([(0.95, 0.0), (0.95, 1.7), (0.82, 2.0), (0.7, 1.95)], sg(18, 10)).tf(chain(T(x, yt, zt + 0.6), Rx(-np.pi / 2)))
        ENG.add("steel", orient_vol(noz))
        ENG.add("soot", lathe([(0.0, 1.2), (0.72, 1.25)], sg(14, 8)).tf(chain(T(x, yt, zt + 0.6), Rx(-np.pi / 2))))
        ENG.add("steel", lathe([(0, 2.9), (0.3, 2.4), (0.5, 1.5)], sg(10, 6)).tf(chain(T(x, yt, zt + 0.6), Rx(-np.pi / 2))))   # exhaust bullet
# ============================================================ control surfaces: elevons, split drag rudders, airbrakes, tip fins
def surface(x0, x1, c0, deflect, node, mat="paint_hi", gap=0.08):
    """trailing-edge surface between spans x0..x1 from chord fraction c0 to TE, rotated about its hinge line"""
    xs = np.linspace(x0, x1, 3); pr = np.linspace(c0, 1.0, 4)
    top = wing_surf(xs[:, None], pr[None, :], True); bot = wing_surf(xs[:, None], pr[None, ::-1], False)
    rings = np.concatenate([top, bot[:, 1:-1]], 1)
    hinge0, hinge1 = (top[0, 0] + bot[0, -1]) / 2, (top[-1, 0] + bot[-1, -1]) / 2
    ax = (hinge1 - hinge0) / np.linalg.norm(hinge1 - hinge0)
    th = np.radians(deflect); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
    Rm = np.eye(3) + np.sin(th) * K + (1 - np.cos(th)) * K @ K
    rings = (rings - hinge0) @ Rm.T + hinge0 + np.array([0, -gap * 0.5, -gap])
    node.add(mat, orient_vol(loft(rings, True, smooth=25, cap0=True, cap1=True)))
    node.add("steel", rod(hinge0 + [0, 0.02, 0], hinge1 + [0, 0.02, 0], 0.16, 6))     # hinge fairing line
for sx in (1, -1):
    for (a0, a1, d) in [(15, 31, 3.0), (32, 48, 1.5), (49, 64, -2.5)]:
        surface(sx * a0 if sx > 0 else sx * a1, sx * a1 if sx > 0 else sx * a0, 0.8, d, CTRL)
        xm = sx * (a0 + a1) / 2; zte = float(le_z(xm) - chord(xm)); c = float(chord(xm))
        yb = float(wing_surf(xm, 0.8, False)[1])
        canoe = [(xm + dx * w, yb + dy, zte + dz) for (dz, w, dy) in [(c * 0.3, 0.2, 0.05), (c * 0.15, 0.55, -0.55), (0.0, 0.5, -0.55), (-1.4, 0.15, -0.25)] for dx in (-1, 1)] + [(xm, yb - 0.75, zte + c * 0.1)]
        CTRL.add("paint_lo", convex(canoe))
    # split "crocodile" drag rudders at the tips, cracked open
    for s, d in ((1, 9.0), (-1, -9.0)):
        xs = np.linspace(66, 73.5, 3) * sx; pr = np.linspace(0.72, 1.0, 4)
        sheet = wing_surf(xs[:, None], pr[None, :], s > 0)
        hinge = sheet[:, 0]; ax = hinge[-1] - hinge[0]; ax /= np.linalg.norm(ax)
        th = np.radians(d) * sx; K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); Rm = np.eye(3) + np.sin(th) * K + (1 - np.cos(th)) * K @ K
        sheet = (sheet - hinge[0]) @ Rm.T + hinge[0] + [0, 0.12 * s, 0]
        thick = sheet + np.array([0, -0.12 * s, 0])
        CTRL.add("paint_hi" if s > 0 else "paint_lo", orient_vol(loft(np.array([np.r_[sheet[0], sheet[-1][::-1]], np.r_[thick[0], thick[-1][::-1]]]), True, smooth=20, cap0=True, cap1=True)) if False else
                 orient_vol(convex(np.vstack([sheet.reshape(-1, 3), thick.reshape(-1, 3)]))))
    # upper-surface dive brakes: perforated plates on scissor links, half raised
    for a in (36.0, 40.5):
        x = sx * a; M = wframe(x, 0.42)
        plate = cbox(3.6, 0.12, 2.2, 0.03).tf(chain(M, T(0, 0.55, -0.4), Rx(-0.55)))
        CTRL.add("paint_mid", plate)
        for dx in (-1.2, 1.2):
            CTRL.add("steel", rod((M @ [dx, 0, 0.6, 1])[:3], (M @ [dx, 0.95, -0.2, 1])[:3], 0.07, 5))
        for k in range(4):
            CTRL.add("soot", cbox(0.5, 0.05, 0.3, 0.01).tf(chain(M, T(-1.2 + 0.8 * k, 0.62, -0.4), Rx(-0.55), T(0, 0.04, 0))))
    for s_ in (1,):                                                          # tip skid
        CTRL.add("steel", rod(wing_surf(sx * 77.0, 0.3, False) + [0, -0.1, 0], wing_surf(sx * 77.0, 0.75, False) + [0, -0.5, 0], 0.09, 6))
    # tip fins (small, above and below - endplate rudders)
    x = sx * 74.5; zl = float(le_z(x)); c = float(chord(x)); y0 = float(wing_surf(x, 0.5, True)[1])
    fin = [(x - 0.25 * sx * 0, y0 - 1.0, zl - 0.25 * c), (x, y0 + 2.9, zl - 0.62 * c), (x, y0 + 2.9, zl - 0.92 * c), (x, y0 - 1.6, zl - 1.0 * c)]
    pts = [(p[0] + dx, p[1], p[2]) for p in fin for dx in (-0.18, 0.18)]
    CTRL.add("paint_hi", convex(pts))
    CTRL.add("glass", cbox(0.12, 0.25, 0.5, 0.03).tf(T(x + 0.2 * sx, y0 + 0.2, zl - 0.15 * c)))          # nav light

# ============================================================ details: blisters, hatches, masts, gear doors, pitots
def dome(node, M, r, h, seg=12):
    ts = np.linspace(0, np.pi / 2, 5)
    node.add("glass", lathe([(r * np.cos(t), h * np.sin(t)) for t in ts], sg(seg, 8)).tf(M))
    node.add("steel", lathe([(r * 1.08, -0.05), (r * 1.08, 0.12), (r * 0.95, 0.14)], sg(seg, 8)).tf(M))
for sx in (1, -1):
    dome(DET, wframe(sx * 22.0, 0.16), 0.55, 0.45)                    # observer astrodomes (1.1 m)
    dome(DET, chain(wframe(sx * 18.0, 0.3, False)), 0.5, 0.35)        # lower observation blister
    for a, c in [(6.0, 0.6), (17.0, 0.45), (30.0, 0.4)]:              # crew hatches
        M = wframe(sx * a, c)
        DET.add("steel", lathe([(0.42, 0), (0.42, 0.1), (0.36, 0.12), (0, 0.12)], sg(12, 8)).tf(M))     # 0.85 m crew hatch
        DET.add("steel", cbox(0.12, 0.08, 0.25, 0.02).tf(chain(M, T(0.3, 0.12, 0))))
        for k in range(4):                                                                          # recessed foot steps
            DET.add("soot", cbox(0.3, 0.03, 0.12, 0.01).tf(chain(M, T(0, 0.01, -0.8 - 0.35 * k))))
    DET.add("steel", rod(wing_surf(sx * 30.0, 0.0, True) + [0, -0.2, 0], wing_surf(sx * 30.0, 0.0, True) + [0, -0.2, 3.2], 0.07, 6))   # pitot
    for z0 in (9.5, -2.5):                                              # main gear blisters with split doors
        M = wframe(sx * 7.5, xc_at(sx * 7.5, z0), False, upright=True)
        pts = [(dx, dy, dz) for dz, w, h in [(-4.2, 0.6, 0.15), (-2.5, 1.9, 0.8), (1.5, 2.0, 0.95), (4.0, 0.8, 0.2)] for dx, dy in [(-w, 0.0), (w, 0.0), (-w * 0.8, h), (w * 0.8, h)]]
        DET.add("paint_lo", convex([tuple((M @ [x, y, z, 1])[:3]) for x, y, z in pts]))
        DET.add("steel", cbox(0.08, 0.2, 7.6, 0.02).tf(chain(M, T(0, 0.98, -0.3))))
    rail = [wing_surf(sx * a, 0.345, True) + [0, 0.9, 0] for a in np.linspace(14, 58, 6)]
    DET.add("steel", tube(np.array(rail), 0.035, 5))
    for pnt in rail:
        DET.add("steel", rod(pnt - [0, 0.9, 0], pnt, 0.03, 4))
# radio mast + aerial wires from the spine to the fin tops
mast_base = np.array([0, float(wing_surf(0.0, xc_at(0, 4.0), True)[1]) + 1.6, 4.0]); mast_top = mast_base + [0, 2.2, -0.6]
DET.add("steel", rod(mast_base, mast_top, 0.12, 6))
for sx in (1, -1):
    x = sx * 74.5; ft_ = np.array([x, float(wing_surf(x, 0.5, True)[1]) + 2.8, float(le_z(x) - 0.7 * chord(x))])
    DET.add("steel", rod(mast_top, ft_, 0.03, 3))
DET.add("steel", rod(mast_top + [0, 0, -0.2], np.array([0, mast_base[1] - 0.6, -19.0]), 0.03, 3))

# ============================================================ gun positions (manned, WWII pattern)
def turret_node(name, M, cls, yaw_rng, pitch_rng, yaw_y, pitch_pos):
    base = TUR.child(Node(name, M, {"turret": {"class": cls, "yaw": list(yaw_rng), "pitch": list(pitch_rng), "yawNode": name + "_Yaw", "pitchNode": name + "_Pitch"}}))
    yaw = base.child(Node(name + "_Yaw", T(0, yaw_y, 0)))
    pitch = yaw.child(Node(name + "_Pitch", T(*pitch_pos)))
    return base, yaw, pitch
def bake_scale(node, k):
    """scale a turret subtree's geometry and joint offsets, keeping node transforms rigid (converter requirement)"""
    for mat in node.parts: node.parts[mat] = [p.tf(S(k)) for p in node.parts[mat]]
    for c in node.children:
        c.M = c.M.copy(); c.M[:3, 3] *= k; bake_scale(c, k)
def glaze_dome(nd, r, h, y0, meridians=6):
    ts = np.linspace(0, np.pi / 2, sg(6, 4)); prof = [(r * np.cos(t), y0 + h * np.sin(t)) for t in ts]
    nd.add("glass", lathe(prof, sg(16, 10)))
    for k in range(meridians):
        a = 2 * np.pi * k / meridians
        nd.add("steel", lathe([(p[0] * 1.015 + 0.01, p[1]) for p in prof], sg(16, 10), a0=a - 0.04, a1=a + 0.04))
def heavy_mount(name, M, arc):
    """twin heavy gun, open naval-pattern mount with curved splinter shield (built at 1:1, scaled x1.7)"""
    base, yaw, pitch = turret_node(name, M, "battery", arc["yaw"], arc["pitch"], 0.9, (0, 1.6, 0.3))
    base.add("paint_hi", lathe([(3.4, -1.2), (3.4, 0.7), (3.6, 0.75), (3.6, 0.95), (3.1, 0.95)], sg(26, 12)))
    yaw.add("steel", lathe([(3.2, 0.0), (3.2, 0.3), (0, 0.3)], sg(26, 12)))
    for a0_, a1_, hgt in [(-np.pi / 2 - 1.9, -np.pi / 2 - 0.5, 2.4), (-np.pi / 2 + 0.5, -np.pi / 2 + 1.9, 2.4), (-np.pi / 2 - 0.5, -np.pi / 2 + 0.5, 1.2)]:
        yaw.add("paint_mid", lathe([(3.05, 0.3), (3.05, hgt), (2.85, hgt + 0.2), (2.9, 0.3)], sg(12, 6), a0=a0_, a1=a1_))
    for sx in (-1, 1):
        yaw.add("steel", cbox(0.35, 1.8, 1.3, 0.06).tf(T(sx * 1.4, 1.2, 0.3)))
        yaw.add("canvas", cbox(0.6, 0.15, 0.6, 0.05).tf(T(sx * 1.25, 0.7, -1.7)))
    pitch.add("steel", cbox(2.2, 0.85, 2.4, 0.1).tf(T(0, 0, -0.2)))
    for sx in (-0.72, 0.72):
        pitch.add("steel", cbox(0.7, 0.7, 1.7, 0.08).tf(T(sx, 0, -1.5)))
        pitch.add("steel", lathe([(0.3, 0), (0.3, 1.3), (0.22, 1.5), (0.19, 8.2), (0.24, 8.3), (0.24, 9.0), (0.15, 9.05)], sg(12, 8)).tf(chain(T(sx, 0, 0.6), Rx(np.pi / 2))))
        pitch.add("canvas", lathe([(0.42, 0), (0.39, 0.4), (0.3, 0.65)], sg(10, 6)).tf(chain(T(sx, 0, 0.9), Rx(np.pi / 2))))
    bake_scale(base, 1.25)     # twin cruiser-calibre mount: ~9 m across, ~11 m barrels
def armoured_turret(name, M, arc, cls="cannon"):
    """enclosed armoured turret, single medium gun, commander's cupola"""
    base, yaw, pitch = turret_node(name, M, cls, arc["yaw"], arc["pitch"], 0.5, (0, 1.0, 1.2))
    base.add("paint_hi", lathe([(2.4, -1.0), (2.4, 0.4), (2.6, 0.5), (2.6, 0.62), (2.2, 0.62)], sg(22, 10)))
    pts = [(sx * w, y, z) for sx in (-1, 1) for (w, y, z) in [(1.9, 0.0, 2.2), (2.2, 0.0, -1.8), (1.5, 1.5, 1.6), (1.8, 1.5, -1.9), (1.3, 0.0, 2.6), (1.0, 1.2, 2.4)]]
    yaw.add("paint_mid", convex(pts))
    yaw.add("steel", cyl(0.45, 0.45, sg(10, 6)).tf(T(-0.8, 1.5, -0.6)))
    yaw.add("glass", cbox(0.6, 0.12, 0.08, 0.02).tf(T(-0.8, 1.8, -0.15)))
    pitch.add("paint_mid", cbox(1.0, 0.9, 0.7, 0.12).tf(T(0, 0, 0.1)))
    pitch.add("steel", lathe([(0.2, 0), (0.2, 0.8), (0.14, 0.95), (0.12, 5.2), (0.17, 5.3), (0.17, 5.7), (0.1, 5.75)], sg(10, 6)).tf(chain(T(0, 0, 0.3), Rx(np.pi / 2))))
    bake_scale(base, 0.8)      # enclosed medium turret: ~3.5 m across
def dorsal_mg(name, M, arc):
    """power-driven glazed dorsal turret, twin guns"""
    base, yaw, pitch = turret_node(name, M, "gun", arc["yaw"], arc["pitch"], 0.6, (0, 0.95, 0.7))
    base.add("paint_hi", lathe([(2.2, -1.0), (2.2, 0.4), (2.4, 0.52), (2.4, 0.62), (2.0, 0.62)], sg(22, 10)))
    yaw.add("paint_hi", lathe([(1.9, 0.0), (1.9, 0.6), (1.75, 0.68)], sg(22, 10)))
    glaze_dome(yaw, 1.75, 1.25, 0.68)
    yaw.add("paint_hi", cbox(1.4, 0.45, 1.8, 0.12).tf(T(0, 0.8, 0.8)))
    for sx in (-0.45, 0.45):
        pitch.add("steel", lathe([(0.12, 0), (0.12, 1.0), (0.08, 1.1), (0.07, 3.9), (0.1, 3.95), (0.1, 4.1)], sg(8, 6)).tf(chain(T(sx, 0, 0.2), Rx(np.pi / 2))))
    pitch.add("steel", cbox(1.2, 0.35, 0.8, 0.05))
    bake_scale(base, 0.5)      # powered dorsal turret: ~2.4 m drum, 1.75 m dome, ~2 m barrels (one gunner)
def ball(name, M, arc, cls="gun", r=1.45):
    """ventral ball turret (M already inverted: local +Y points down)"""
    base, yaw, pitch = turret_node(name, M, cls, arc["yaw"], arc["pitch"], 0.3, (0, 1.35, 0))
    base.add("paint_lo", lathe([(r + 0.75, -1.0), (r + 0.75, 0.25), (r + 0.95, 0.35), (r + 0.95, 0.48), (r + 0.5, 0.48)], sg(22, 10)))
    yaw.add("steel", lathe([(r + 0.4, 0.0), (r + 0.4, 0.18), (0, 0.18)], sg(20, 10)))
    for sx in (-1, 1):
        yaw.add("steel", cbox(0.22, 1.4, 0.8, 0.05).tf(T(sx * (r + 0.15), 0.8, 0)))
    ts = np.linspace(-np.pi / 2, np.pi / 2, sg(9, 6))
    pitch.add("paint_lo", lathe([(r * np.cos(t), r * np.sin(t)) for t in ts], sg(16, 10)).tf(Rx(np.pi / 2)))
    pitch.add("glass", lathe([(0.0, r + 0.02), (0.5 * r / 1.45, r - 0.08), (0.7 * r / 1.45, r - 0.18)], sg(12, 8)).tf(Rx(np.pi / 2)))
    n_g = 1 if cls == "cannon" else 2
    for sx in ((0.0,) if n_g == 1 else (-0.5, 0.5)):
        rr = 0.16 if cls == "cannon" else 0.1
        pitch.add("steel", lathe([(rr, r - 0.3), (rr, r + 0.6), (rr * 0.7, r + 0.7), (rr * 0.65, r + 3.2), (rr * 0.9, r + 3.3)], sg(8, 6)).tf(chain(T(sx, -0.2, 0), Rx(np.pi / 2))))
    bake_scale(base, 0.45 if cls == "gun" else 0.55)   # ball: 1.3 m (guns, one curled gunner) / 1.75 m (cannon)
def casemate(name, M, arc, cls):
    """armoured blister set into the wing, gun on a ball mantlet facing outboard"""
    base, yaw, pitch = turret_node(name, M, cls, arc["yaw"], arc["pitch"], 0.0, (0, 0, 0.3))
    pts = [(sx * 2.4, y, z) for sx in (-1, 1) for (y, z) in [(-1.3, -2.8), (1.1, -2.8), (-1.2, 0.4), (0.9, 0.4), (-0.6, 1.4), (0.5, 1.4)]]
    base.add("paint_mid", convex(pts))
    yaw.add("steel", lathe([(1.0, -0.6), (1.1, 0.0), (0.9, 0.5), (0.0, 0.55)], sg(14, 8)).tf(Rx(np.pi / 2)))
    n_g, rr = (1, 0.17) if cls == "cannon" else (2, 0.1)
    for sx in ((0.0,) if n_g == 1 else (-0.35, 0.35)):
        pitch.add("steel", lathe([(rr, 0), (rr, 0.6), (rr * 0.75, 0.7), (rr * 0.7, 4.2), (rr * 0.95, 4.3)], sg(8, 6)).tf(chain(T(sx, 0, 0.2), Rx(np.pi / 2))))
    bake_scale(base, 0.6)
def stinger(name, M, arc, cls):
    """glazed tail-gun position in the trailing edge, facing aft"""
    base, yaw, pitch = turret_node(name, M, cls, arc["yaw"], arc["pitch"], 0.0, (0, 0, 0.9))
    base.add("paint_hi", lathe([(1.6, -0.6), (1.7, 0.0), (1.7, 0.25), (1.4, 0.3)], sg(16, 8)).tf(Rx(np.pi / 2)))
    ts = np.linspace(0, np.pi / 2, sg(6, 4))
    yaw.add("glass", lathe([(1.4 * np.cos(t), 1.6 * np.sin(t)) for t in ts], sg(14, 8)).tf(Rx(np.pi / 2)))
    for k in range(5):
        a = 2 * np.pi * k / 5
        yaw.add("steel", lathe([(1.42 * np.cos(t), 1.62 * np.sin(t)) for t in ts], sg(14, 8), a0=a - 0.05, a1=a + 0.05).tf(Rx(np.pi / 2)))
    for sx in ((0.0,) if cls == "cannon" else (-0.35, 0.35)):
        pitch.add("steel", lathe([(0.1, 0), (0.1, 2.6), (0.07, 2.7)], sg(8, 6)).tf(chain(T(sx, 0, 0), Rx(np.pi / 2))))
    bake_scale(base, 0.6)      # tail position: ~2 m glazed cupola, ~1.6 m barrels

# slot placement on the real surface (glTF: x span, y up, z bow). Arcs are the bureau's declared arcs.
SLOTS = LOAD["slots"]
def top_frame(x, z, yaw=0.0):
    M = wframe(x, xc_at(x, z), True, upright=True); return chain(M, Ry(yaw))
def bot_frame(x, z):
    return wframe(x, xc_at(x, z), False, upright=True)   # local +Y already points down (rolled 180 deg): no extra flip
for sid, w in LOAD["weapons"].items():
    S_ = SLOTS[sid]; arc = S_["arc"]; cls = w["class"]; nm = "Gun_" + sid
    x, z = S_["gx"], S_["gz"]
    if S_["kind"] == "dorsal":
        M = top_frame(x, z)
        if cls == "battery": heavy_mount(nm, chain(M, T(0, -0.4, 0)), arc)
        elif cls == "cannon": armoured_turret(nm, chain(M, T(0, -0.3, 0)), arc)
        else: dorsal_mg(nm, chain(M, T(0, -0.3, 0)), arc)
    elif S_["kind"] == "ventral":
        M = bot_frame(x, z)
        if cls == "gun": ball(nm, chain(M, T(0, -0.3, 0)), arc)
        else: ball(nm, chain(M, T(0, -0.3, 0)), arc, "cannon" if cls == "cannon" else "battery", 1.9 if cls == "battery" else 1.6)
    elif S_["kind"] == "casemate":
        sx = np.sign(x); zl = float(le_z(x)); c = float(chord(x)); zz = zl - 0.22 * c
        y0 = float(wing_ref(np.array([[x, 0, zz]]))[0, 1])
        M = chain(T(x, y0, zz), Ry(sx * np.pi / 2))     # local +Z points outboard
        casemate(nm, M, arc, cls)
    elif S_["kind"] == "chin":
        M = chain(T(0, yb - 1.9, zb - 2.6), Rz(np.pi))
        ball(nm, M, arc, cls, 1.1)
    elif S_["kind"] == "stinger":
        zt = float(le_z(x) - chord(x)); y0 = float(wing_ref(np.array([[x, 0, zt + 1.0]]))[0, 1])
        M = chain(T(x, y0, zt + 0.3), Ry(np.pi))         # facing aft
        stinger(nm, M, arc, cls)

# fire-control director on the spine when no gun occupies the forward dorsal slot:
# optical rangefinder arms, director hood, radio direction-finding loop (not a weapon; nothing declared)
if "df" not in LOAD["weapons"]:
    z0 = 13.0; y0 = float(wing_surf(0.0, xc_at(0, z0), True)[1]) + 0.5
    DET.add("paint_mid", lathe([(2.6, 0.0), (2.6, 1.3), (2.2, 1.7), (0, 1.7)], sg(20, 10)).tf(T(0, y0 - 0.2, z0)))
    DET.add("paint_mid", convex([(sx * w, y0 + y, z0 + z) for sx in (-1, 1) for (w, y, z) in [(1.8, 1.6, 1.8), (2.0, 1.6, -1.6), (1.4, 3.1, 1.2), (1.6, 3.1, -1.4)]]))
    DET.add("glass", cbox(2.4, 0.35, 0.1, 0.02).tf(T(0, y0 + 2.6, z0 + 1.42)))
    DET.add("steel", cbox(9.5, 0.7, 0.8, 0.12).tf(T(0, y0 + 2.4, z0 - 0.2)))          # rangefinder arms
    for sx in (-1, 1):
        DET.add("steel", cyl(0.42, 0.5, sg(12, 6)).tf(chain(T(sx * 4.75, y0 + 2.4, z0 - 0.2), Rz(np.pi / 2), T(0, -0.25, 0))))

# ============================================================ export (flat league materials; PBR kept simple)
def colorfn(P, N):
    col = np.ones((len(P), 3)); up = np.clip(N[:, 1], 0, 1)
    return col * (1 + 0.06 * up ** 2)[:, None]
g = GLB()
for name, rgb, rough, metal in [("paint_hi", (0.16, 0.165, 0.17), 0.7, 0.4), ("paint_lo", (0.13, 0.135, 0.14), 0.75, 0.4), ("paint_mid", (0.105, 0.11, 0.115), 0.6, 0.6),
                                 ("steel", (0.2, 0.2, 0.2), 0.45, 0.85), ("canvas", (0.28, 0.26, 0.21), 0.95, 0.0), ("corrugated", (0.14, 0.145, 0.15), 0.6, 0.6),
                                 ("soot", (0.03, 0.028, 0.026), 0.9, 0.2), ("glass", (0.02, 0.028, 0.03), 0.25, 0.0)]:
    g.material(name, {"pbrMetallicRoughness": {"baseColorFactor": [*rgb, 1.0], "metallicFactor": metal, "roughnessFactor": rough}})
g.add_node(ROOT, colorfn)
g.write(OUT); print(OUT, "tris:", g.tris)
