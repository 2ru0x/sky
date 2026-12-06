"""Geometry toolkit: parts, lofts, lathes, hulls, autosmooth, GLB export."""
import numpy as np, json, struct
from scipy.spatial import ConvexHull
UVS = 1.0 / 6.0  # 1 UV unit = 6 m (plating tile)

# ---------------------------------------------------------------- transforms
def T(x=0, y=0, z=0):
    M = np.eye(4); M[:3, 3] = (x, y, z); return M

def S(x, y=None, z=None):
    y = x if y is None else y; z = x if z is None else z
    return np.diag([x, y, z, 1.0])

def Rx(a):
    c, s = np.cos(a), np.sin(a); M = np.eye(4); M[1, 1] = c; M[1, 2] = -s; M[2, 1] = s; M[2, 2] = c; return M

def Ry(a):
    c, s = np.cos(a), np.sin(a); M = np.eye(4); M[0, 0] = c; M[0, 2] = s; M[2, 0] = -s; M[2, 2] = c; return M

def Rz(a):
    c, s = np.cos(a), np.sin(a); M = np.eye(4); M[0, 0] = c; M[0, 1] = -s; M[1, 0] = s; M[1, 1] = c; return M

def chain(*Ms):
    M = np.eye(4)
    for m in Ms: M = M @ m
    return M

def align_y(d):
    """rotation matrix taking +Y to direction d"""
    d = np.asarray(d, float); d = d / np.linalg.norm(d)
    y = np.array([0, 1.0, 0])
    v = np.cross(y, d); c = np.dot(y, d)
    M = np.eye(4)
    if np.linalg.norm(v) < 1e-9:
        if c < 0: M[1, 1] = -1; M[0, 0] = -1
        return M
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    M[:3, :3] = np.eye(3) + vx + vx @ vx * (1 / (1 + c))
    return M

def quat_from_matrix(M):
    m = M[:3, :3]; tr = np.trace(m)
    if tr > 0:
        s = np.sqrt(tr + 1.0) * 2; w = 0.25 * s
        x = (m[2, 1] - m[1, 2]) / s; y = (m[0, 2] - m[2, 0]) / s; z = (m[1, 0] - m[0, 1]) / s
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = np.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        w = (m[2, 1] - m[1, 2]) / s; x = 0.25 * s; y = (m[0, 1] + m[1, 0]) / s; z = (m[0, 2] + m[2, 0]) / s
    elif m[1, 1] > m[2, 2]:
        s = np.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        w = (m[0, 2] - m[2, 0]) / s; x = (m[0, 1] + m[1, 0]) / s; y = 0.25 * s; z = (m[1, 2] + m[2, 1]) / s
    else:
        s = np.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        w = (m[1, 0] - m[0, 1]) / s; x = (m[0, 2] + m[2, 0]) / s; y = (m[1, 2] + m[2, 1]) / s; z = 0.25 * s
    q = np.array([x, y, z, w]); return q / np.linalg.norm(q)

# ---------------------------------------------------------------- part
class Part:
    """triangle soup with per-corner UVs. smooth = autosmooth angle (deg)."""
    def __init__(self, P, F, UV, smooth=35.0, tint=(1, 1, 1)):
        self.P = np.asarray(P, float); self.F = np.asarray(F, np.int64).reshape(-1, 3)
        self.UV = np.asarray(UV, float).reshape(-1, 3, 2); self.smooth = smooth
        self.tint = np.array(tint, float)

    def tf(self, M):
        P = self.P @ M[:3, :3].T + M[:3, 3]
        F = self.F.copy(); UV = self.UV.copy()
        if np.linalg.det(M[:3, :3]) < 0:
            F = F[:, ::-1]; UV = UV[:, ::-1]
        return Part(P, F, UV, self.smooth, self.tint)

    def tinted(self, t):
        p = Part(self.P, self.F, self.UV, self.smooth, t); return p

    def mirror_x(self):
        return self.tf(S(-1, 1, 1))

def merge(parts):
    parts = [p for p in parts if p is not None]
    off = 0; Ps = []; Fs = []; UVs = []
    for p in parts:
        Ps.append(p.P); Fs.append(p.F + off); UVs.append(p.UV); off += len(p.P)
    return Part(np.vstack(Ps), np.vstack(Fs), np.vstack(UVs), parts[0].smooth, parts[0].tint)

def boxuv(P, F, scale=UVS):
    """box-projected world-scale UVs per corner"""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    n = np.cross(b - a, c - a); ax = np.argmax(np.abs(n), axis=1)
    UV = np.zeros((len(F), 3, 2))
    for k in range(3):
        p = P[F[:, k]]
        u = np.where(ax == 0, p[:, 2], p[:, 0]); v = np.where(ax == 1, p[:, 2], p[:, 1])
        UV[:, k, 0] = u * scale; UV[:, k, 1] = v * scale
    return UV

# ---------------------------------------------------------------- builders
def loft(rings, closed=True, scale=UVS, smooth=40.0, cap0=False, cap1=False, flip=False):
    """rings: (S,N,3). closed: ring wraps. UV u = arc length along ring, v = along columns."""
    R = np.asarray(rings, float); Sn, N, _ = R.shape
    P = R.reshape(-1, 3)
    if closed:
        Rw = np.concatenate([R, R[:, :1]], axis=1)
    else:
        Rw = R
    du = np.linalg.norm(np.diff(Rw, axis=1), axis=2)
    U = np.concatenate([np.zeros((Sn, 1)), np.cumsum(du, axis=1)], axis=1)
    dv = np.linalg.norm(np.diff(Rw, axis=0), axis=2)
    V = np.concatenate([np.zeros((1, Rw.shape[1])), np.cumsum(dv, axis=0)], axis=0)
    # center u so panels stay symmetric-ish
    ncol = N if closed else N - 1
    i, j = np.meshgrid(np.arange(Sn - 1), np.arange(ncol), indexing='ij'); i = i.ravel(); j = j.ravel()
    j1 = (j + 1) % N
    a = i * N + j; b = i * N + j1; c = (i + 1) * N + j1; d = (i + 1) * N + j
    F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    def uv(ii, jj): return np.stack([U[ii, jj], V[ii, jj]], -1)
    UV1 = np.stack([uv(i, j), uv(i, j + 1), uv(i + 1, j + 1)], 1)
    UV2 = np.stack([uv(i, j), uv(i + 1, j + 1), uv(i + 1, j)], 1)
    UV = np.concatenate([UV1, UV2]) * scale
    parts = [Part(P, F, UV, smooth)]
    if flip:
        parts[0] = Part(P, F[:, ::-1], UV[:, ::-1], smooth)
    if cap0: parts.append(cap(R[0], flip=flip, scale=scale))
    if cap1: parts.append(cap(R[-1], flip=not flip, scale=scale))
    return merge(parts)

def cap(ring, flip=False, scale=UVS):
    ring = np.asarray(ring, float); n = len(ring); c = ring.mean(0)
    P = np.vstack([ring, c[None]])
    F = np.array([[n, (k + 1) % n, k] for k in range(n)])
    if flip: F = F[:, ::-1]
    return Part(P, F, boxuv(P, F, scale), 30.0)

def lathe(profile, seg=24, scale=UVS, smooth=40.0, a0=0.0, a1=2 * np.pi):
    """profile: list of (r, y). revolve around +Y. Outward normals when profile goes downward->upward... use flip if needed"""
    pr = np.asarray(profile, float)
    full = abs((a1 - a0) - 2 * np.pi) < 1e-6
    n = seg if full else seg + 1
    th = a0 + (a1 - a0) * np.arange(n) / seg
    rings = np.stack([np.stack([r * np.cos(th), np.full_like(th, y), -r * np.sin(th)], -1) for r, y in pr])
    # rings ordered along profile; ring direction ccw seen from +Y -> outward normals for increasing y
    p = loft(rings, closed=full, scale=scale, smooth=smooth)
    return Part(p.P, p.F, p.UV, smooth)

def cyl(r, h, seg=20, ch=0.0, y0=0.0, smooth=40.0):
    if ch > 0:
        prof = [(0, y0), (r - ch, y0), (r, y0 + ch), (r, y0 + h - ch), (r - ch, y0 + h), (0, y0 + h)]
    else:
        prof = [(0, y0), (r, y0), (r, y0 + h), (0, y0 + h)]
    return lathe(prof, seg, smooth=smooth)

def convex(points, scale=UVS, smooth=25.0):
    pts = np.asarray(points, float); h = ConvexHull(pts)
    F = h.simplices.copy(); c = pts.mean(0)
    a, b, cc = pts[F[:, 0]], pts[F[:, 1]], pts[F[:, 2]]
    n = np.cross(b - a, cc - a); flipm = np.einsum('ij,ij->i', n, a - c) < 0
    F[flipm] = F[flipm][:, ::-1]
    return Part(pts, F, boxuv(pts, F, scale), smooth)

def cbox(sx, sy, sz, c=0.1, scale=UVS):
    a, b, d = sx / 2, sy / 2, sz / 2; c = min(c, a * 0.9, b * 0.9, d * 0.9)
    pts = []
    for X in (-1, 1):
        for Y in (-1, 1):
            for Z in (-1, 1):
                pts += [(X * a, Y * (b - c), Z * (d - c)), (X * (a - c), Y * b, Z * (d - c)), (X * (a - c), Y * (b - c), Z * d)]
    return convex(pts, scale)

def rod(A, B, r, seg=10, ch=0.0):
    A = np.asarray(A, float); B = np.asarray(B, float); L = np.linalg.norm(B - A)
    return cyl(r, L, seg, ch).tf(chain(T(*A), align_y(B - A)))

def tube(path, r, seg=12, scale=UVS, smooth=50.0, caps=True):
    path = np.asarray(path, float); n = len(path)
    tang = np.gradient(path, axis=0); tang /= np.linalg.norm(tang, axis=1)[:, None]
    up = np.array([0, 1.0, 0]) if abs(tang[0, 1]) < 0.9 else np.array([1.0, 0, 0])
    nrm = np.cross(tang[0], up); nrm /= np.linalg.norm(nrm)
    rings = []
    th = 2 * np.pi * np.arange(seg) / seg
    for i in range(n):
        if i > 0:  # parallel transport
            nrm = nrm - tang[i] * np.dot(nrm, tang[i]); nrm /= np.linalg.norm(nrm)
        b = np.cross(tang[i], nrm)
        rings.append(path[i] + r * (np.cos(th)[:, None] * nrm + np.sin(th)[:, None] * b))
    return loft(np.array(rings), True, scale, smooth, cap0=caps, cap1=caps)

def polyline_smooth(pts, n_per=6, rad=1.0):
    """round corners of a polyline (for pipes/rails)"""
    pts = np.asarray(pts, float); out = [pts[0]]
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = pts[i - 1], pts[i], pts[i + 1]
        d0 = p0 - p1; d2 = p2 - p1
        r0 = min(rad, np.linalg.norm(d0) * 0.45); r2 = min(rad, np.linalg.norm(d2) * 0.45)
        a = p1 + d0 / np.linalg.norm(d0) * r0; b = p1 + d2 / np.linalg.norm(d2) * r2
        for t in np.linspace(0, 1, n_per):
            out.append((1 - t) ** 2 * a + 2 * (1 - t) * t * p1 + t ** 2 * b)
    out.append(pts[-1])
    return np.array(out)

# ---------------------------------------------------------------- finalize
def finalize(part, colorfn=None, M=np.eye(4)):
    P, F, UV = part.P, part.F, part.UV
    key = np.round(P * 1e4).astype(np.int64)
    _, idx, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    Pw = P[idx]; F2 = inv[F]
    a, b, c = Pw[F2[:, 0]], Pw[F2[:, 1]], Pw[F2[:, 2]]
    n = np.cross(b - a, c - a); ar = np.linalg.norm(n, axis=1)
    keep = (ar > 1e-10) & (F2[:, 0] != F2[:, 1]) & (F2[:, 1] != F2[:, 2]) & (F2[:, 0] != F2[:, 2])
    F2 = F2[keep]; UV = UV[keep]; n = n[keep]; ar = ar[keep]
    fn = n / ar[:, None]
    m = len(F2)
    pidx = F2.ravel(); cface = np.repeat(np.arange(m), 3)
    order = np.argsort(pidx, kind='stable'); sp = pidx[order]; sf = cface[order]
    starts = np.flatnonzero(np.r_[True, sp[1:] != sp[:-1]])
    sizes = np.diff(np.r_[starts, len(sp)])
    ks = np.repeat(sizes, sizes); gs = np.repeat(starts, sizes)
    A = np.repeat(np.arange(len(sp)), ks)
    off = np.arange(len(A)) - np.repeat(np.cumsum(ks) - ks, ks)
    B = np.repeat(gs, ks) + off
    fa = sf[A]; fb = sf[B]
    cosA = np.cos(np.radians(part.smooth))
    msk = np.einsum('ij,ij->i', fn[fa], fn[fb]) > cosA
    w = (ar ** 0.5)  # soften area weighting
    contrib = fn[fb] * (w[fb] * msk)[:, None]
    cn_s = np.stack([np.bincount(A, contrib[:, k], len(sp)) for k in range(3)], 1)
    cn = np.zeros_like(cn_s); cn[order] = cn_s
    cn /= np.maximum(np.linalg.norm(cn, axis=1), 1e-12)[:, None]
    cuv = UV.reshape(-1, 2)
    vk = np.concatenate([pidx[:, None], np.round(cn * 500).astype(np.int64), np.round(cuv * 2000).astype(np.int64)], 1)
    _, vidx, vinv = np.unique(vk, axis=0, return_index=True, return_inverse=True)
    vinv = vinv.ravel()
    VP = Pw[pidx[vidx]]; VN = cn[vidx]; VUV = cuv[vidx]
    I = vinv.reshape(-1, 3)
    if colorfn is not None:
        WP = VP @ M[:3, :3].T + M[:3, 3]; WN = VN @ M[:3, :3].T
        col = colorfn(WP, WN) * part.tint
    else:
        col = np.ones((len(VP), 3)) * part.tint
    return VP, VN, VUV, np.clip(col, 0, 1), I

# ---------------------------------------------------------------- scene / export
class Node:
    def __init__(self, name, M=np.eye(4), extras=None):
        self.name = name; self.M = M; self.children = []; self.parts = {}; self.extras = extras

    def add(self, mat, part):
        if part is None: return
        self.parts.setdefault(mat, []).append(part)

    def child(self, node):
        self.children.append(node); return node

class GLB:
    def __init__(self):
        self.bin = bytearray(); self.j = {"asset": {"version": "2.0", "generator": "procedural-airship"},
                                         "scene": 0, "scenes": [{"nodes": []}], "nodes": [], "meshes": [],
                                         "accessors": [], "bufferViews": [], "materials": [], "textures": [],
                                         "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]}
        self.matidx = {}; self.tris = 0

    def view(self, data, target=None):
        while len(self.bin) % 4: self.bin.append(0)
        off = len(self.bin); self.bin += data
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
        if target: bv["target"] = target
        self.j["bufferViews"].append(bv); return len(self.j["bufferViews"]) - 1

    def acc(self, arr, ctype, typ, target, normalized=False, minmax=False):
        bv = self.view(arr.tobytes(), target)
        a = {"bufferView": bv, "componentType": ctype, "count": int(arr.shape[0]), "type": typ}
        if normalized: a["normalized"] = True
        if minmax:
            a["min"] = arr.min(0).tolist(); a["max"] = arr.max(0).tolist()
        self.j["accessors"].append(a); return len(self.j["accessors"]) - 1

    def image(self, png_bytes):
        bv = self.view(png_bytes)
        self.j["images"].append({"bufferView": bv, "mimeType": "image/png"})
        self.j["textures"].append({"sampler": 0, "source": len(self.j["images"]) - 1})
        return len(self.j["textures"]) - 1

    def material(self, name, m):
        self.j["materials"].append(m | {"name": name}); self.matidx[name] = len(self.j["materials"]) - 1

    def add_node(self, node, colorfn, parentM=np.eye(4), root=True):
        M = parentM @ node.M
        nd = {"name": node.name}
        t = node.M[:3, 3]; q = quat_from_matrix(node.M)
        if np.linalg.norm(t) > 1e-9: nd["translation"] = [float(x) for x in t]
        if abs(q[3] - 1) > 1e-9: nd["rotation"] = [float(x) for x in q]
        if node.extras: nd["extras"] = node.extras
        if node.parts:
            prims = []
            for mat, plist in node.parts.items():
                Vs = []; off = 0
                PP, NN, UU, CC, II = [], [], [], [], []
                for p in plist:
                    VP, VN, VUV, col, I = finalize(p, colorfn, M)
                    PP.append(VP); NN.append(VN); UU.append(VUV); CC.append(col); II.append(I + off); off += len(VP)
                VP = np.vstack(PP).astype(np.float32); VN = np.vstack(NN).astype(np.float32)
                VUV = np.vstack(UU).astype(np.float32); col = np.vstack(CC)
                I = np.vstack(II)
                self.tris += len(I)
                C4 = np.concatenate([np.round(col * 255), np.full((len(col), 1), 255)], 1).astype(np.uint8)
                attrs = {"POSITION": self.acc(VP, 5126, "VEC3", 34962, minmax=True),
                         "NORMAL": self.acc(VN, 5126, "VEC3", 34962),
                         "TEXCOORD_0": self.acc(VUV, 5126, "VEC2", 34962),
                         "COLOR_0": self.acc(C4, 5121, "VEC4", 34962, normalized=True)}
                if len(VP) < 65535:
                    ia = self.acc(I.astype(np.uint16).ravel(), 5123, "SCALAR", 34963)
                else:
                    ia = self.acc(I.astype(np.uint32).ravel(), 5125, "SCALAR", 34963)
                prims.append({"attributes": attrs, "indices": ia, "material": self.matidx[mat]})
            self.j["meshes"].append({"name": node.name, "primitives": prims})
            nd["mesh"] = len(self.j["meshes"]) - 1
        self.j["nodes"].append(nd); me = len(self.j["nodes"]) - 1
        kids = [self.add_node(c, colorfn, M, False) for c in node.children]
        if kids: self.j["nodes"][me]["children"] = kids
        if root: self.j["scenes"][0]["nodes"].append(me)
        return me

    def write(self, path):
        j = self.j
        for k in ["textures", "images"]:
            if not j[k]: del j[k]
        while len(self.bin) % 4: self.bin.append(0)
        j["buffers"] = [{"byteLength": len(self.bin)}]
        js = json.dumps(j, separators=(",", ":")).encode()
        while len(js) % 4: js += b" "
        out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(self.bin))
        out += struct.pack("<II", len(js), 0x4E4F534A) + js
        out += struct.pack("<II", len(self.bin), 0x004E4942) + bytes(self.bin)
        open(path, "wb").write(out)
