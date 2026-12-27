# Baut daten/muskeln.bin + muskeln.json: alle Muskeln der linken Seite aus den Originaldaten, die rechte wird beim Auspacken gespiegelt.
# Aufruf: python3 tools/modell/muskeln.py <Klon von kevin-mattheus-moerman/bodyparts3d>, danach node tools/modell/bauen.mjs
# Braucht numpy, scipy, trimesh, fast-simplification. Läuft unter einer Minute.
#
# Jeder Eckpunkt bekommt außer Lage und Knochengewichten:
#   hold   Wo die Faser am anderen Knochen festhängt (Punkt in Ruhe). Der Muskel liegt auf einem Knochen auf und geht mit ihm mit, sein anderes Ende
#          wird mit dem Haltepunkt gezogen. So bleiben Ursprung und Ansatz in jeder Haltung am Knochen. 0 = biegt sich nur mit den Gelenken
#   high   Höhe über dem Brustkorb. Der Shader schiebt den Muskel dorthin zurück, damit die Schichten in jeder Haltung übereinander liegen
#   fib    Lage quer zur Faser (entlang jeder Faser gleich), daraus zeichnet der Shader den Faserverlauf
#   ten    1 = Sehne, 0 = Muskelfleisch
import sys, os, json, re, numpy as np, trimesh, fast_simplification as fs
from concurrent.futures import ProcessPoolExecutor
from scipy import sparse as sp
import scipy.sparse.csgraph
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)) + '/daten/'
SRC = sys.argv[1] + '/assets/BodyParts3D_data/'
META = json.load(open(HERE + 'skelett.json')); J = {k: np.array(v) for k, v in META['joints'].items()}; BN = META['bones']
FMA = json.load(open(HERE + 'quellen.json'))
B = lambda n: BN.index(n if n in BN else n + '_L')
sm = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))

# ---------------------------------------------------------------- Muskeln
# Name (ohne „left“): [Gruppe, Art, Ursprung, Ansatz]. Arten:
#   band   liegt am Knochen des Ursprungs auf, der Ansatz zieht. Ursprung und Ansatz sind Bedingungen an die Eckpunkte
#   bandr  umgekehrt: liegt am Knochen des Ansatzes auf, der Ursprung zieht
#   feld   biegt sich mit den Gelenken, über die er läuft
# Bedingungen: near(Knochen, mm) = so nah am Knochen, low(z) = unterhalb, mid(mm) = so nah an der Körpermitte
near = lambda b, d: lambda c: c.dist(b) < d
low = lambda z: lambda c: c.v[:, 2] < z
high = lambda z: lambda c: c.v[:, 2] > z
mid = lambda d: lambda c: c.v[:, 0] < d
both = lambda *f: lambda c: np.all([g(c) for g in f], 0)
either = lambda *f: lambda c: np.any([g(c) for g in f], 0)
end = lambda q, up: lambda c: (c.v[:, 2] > np.quantile(c.v[:, 2], 1 - q)) if up else (c.v[:, 2] < np.quantile(c.v[:, 2], q))
SCAP, HUM, PEL, FEM, RIB, CLAV = 'scapula', 'humerus', 'hip bone', 'femur', 'ribs', 'clavicle'
spine_edge = mid(7)
MUSCLES = {
  'ascending part of * trapezius': ['upperback', 'band', spine_edge, both(near(SCAP, 7), lambda c: c.v[:, 0] > 62), 'spine', 'scap'],
  'transverse part of * trapezius': ['upperback', 'band', spine_edge, both(either(near(SCAP, 7), near(CLAV, 7)), lambda c: c.v[:, 0] > 80), 'spine', 'scap'],
  'descending part of * trapezius': ['upperback', 'band', either(spine_edge, high(1500)), both(either(near(CLAV, 9), near(SCAP, 7)), lambda c: c.v[:, 0] > 60), 'spine', 'clav'],
  '* rhomboid major': ['upperback', 'band', mid(9), near(SCAP, 6), 'spine', 'scap'],
  '* rhomboid minor': ['upperback', 'band', mid(9), near(SCAP, 6), 'spine', 'scap'],
  '* levator scapulae': ['upperback', 'band', high(1410), near(SCAP, 6), 'spine', 'scap'],
  '* supraspinatus': ['cuff', 'band', both(near(SCAP, 6), lambda c: c.v[:, 0] < 125), near(HUM, 7), 'scap', 'hum'],
  '* infraspinatus muscle': ['cuff', 'band', both(near(SCAP, 6), lambda c: c.v[:, 0] < 130), near(HUM, 7), 'scap', 'hum'],
  '* teres minor': ['cuff', 'band', both(near(SCAP, 6), lambda c: c.v[:, 0] < 140), near(HUM, 7), 'scap', 'hum'],
  '* subscapularis': ['cuff', 'band', both(near(SCAP, 6), lambda c: c.v[:, 0] < 125), near(HUM, 7), 'scap', 'hum'],
  '* teres major': ['lats', 'band', both(near(SCAP, 6), lambda c: c.v[:, 0] < 125), near(HUM, 7), 'scap', 'hum'],
  '* latissimus dorsi': ['lats', 'band', either(mid(8), near(PEL, 9), both(near(SCAP, 7), low(1222), lambda c: c.v[:, 0] < 118)), near(HUM, 9), 'spine', 'hum'],
  'clavicular part of * deltoid': ['frontdelt', 'bandr', both(near(CLAV, 7), high(1325)), both(near(HUM, 7), low(1245)), 'clav', 'hum'],
  'acromial part of * deltoid': ['sidedelt', 'bandr', high(1346), both(near(HUM, 7), low(1245)), 'scap', 'hum'],
  'spinal part of * deltoid': ['reardelt', 'bandr', both(near(SCAP, 7), high(1315)), both(near(HUM, 7), low(1235)), 'scap', 'hum'],
  '* coracobrachialis': ['biceps', 'bandr', high(1322), near(HUM, 6), 'scap', 'hum'],
  'medial head of * triceps brachii': ['triceps', 'arm'], 'lateral head of * triceps brachii': ['triceps', 'arm'],
  'long head of * triceps brachii': ['triceps', 'bandr', high(1292), low(1190), 'scap', 'arm'],
  'short head of * biceps brachii': ['biceps', 'bandr', high(1322), low(1200), 'scap', 'arm'],
  'long head of * biceps brachii': ['biceps', 'bandr', high(1335), low(1200), 'scap', 'arm'],
  '* brachialis': ['biceps', 'arm'], '* anconeus': ['triceps', 'arm'],
  'clavicular part of * pectoralis major': ['chest', 'band', both(near(CLAV, 9), lambda c: c.v[:, 0] < 95), near(HUM, 8), 'clav', 'hum'],
  'sternocostal part of * pectoralis major': ['chest', 'band', mid(22), near(HUM, 8), 'spine', 'hum'],
  'abdominal part of * pectoralis major': ['chest', 'band', low(1150), near(HUM, 8), 'spine', 'hum'],
  '* pectoralis minor': ['chest', 'band', both(near(RIB, 6), low(1262)), near(SCAP, 8), 'spine', 'scap'],
  '* serratus anterior': ['serratus', 'band', 'digits', both(near(SCAP, 8), lambda c: c.v[:, 1] > -62), 'spine', 'scap'],
  '* serratus posterior inferior': ['breath', 'feld'], '* serratus posterior superior': ['breath', 'feld'],
  '* external oblique': ['obliques', 'feld'], '* internal oblique': ['obliques', 'feld'],
  '* rectus abdominis': ['abs', 'feld'], '* transversus abdominis': ['abs', 'feld'],
  '* iliocostalis lumborum': ['lowerback', 'feld'], '* iliocostalis thoracis': ['lowerback', 'feld'], '* longissimus thoracis': ['lowerback', 'feld'],
  '* spinalis thoracis': ['lowerback', 'feld'], '* multifidus': ['lowerback', 'feld'], '* quadratus lumborum': ['lowerback', 'feld'],
  '* sternocleidomastoid': ['neck', 'feld'], '* splenius capitis': ['neck', 'feld'], '* semispinalis capitis': ['neck', 'feld'],
  '* psoas major': ['hipflexors', 'band', both(high(960), lambda c: c.v[:, 0] < 45), both(near(FEM, 8), low(790)), 'spine', 'femur'],
  '* iliacus': ['hipflexors', 'band', both(near(PEL, 7), high(870)), both(near(FEM, 8), low(790)), 'pelvis', 'femur'],
  '* gluteus maximus': ['glutes', 'band', both(either(near(PEL, 9), mid(24)), high(800)), either(both(near(FEM, 9), low(775)), low(720)), 'pelvis', 'femur'],
  '* gluteus medius': ['glutes', 'band', both(near(PEL, 6), high(870)), both(near(FEM, 8), low(840)), 'pelvis', 'femur'],
  '* gluteus minimus': ['glutes', 'band', both(near(PEL, 6), high(860)), both(near(FEM, 8), low(840)), 'pelvis', 'femur'],
  '* piriformis': ['rotators', 'band', mid(45), near(FEM, 8), 'pelvis', 'femur'],
  '* tensor fasciae latae': ['hipflexors', 'bandr', high(900), low(782), 'pelvis', 'femur'],
  '* sartorius': ['hipflexors', 'bandr', high(890), low(600), 'pelvis', 'leg'],
  '* rectus femoris': ['quads', 'bandr', high(852), low(650), 'pelvis', 'leg'],
  '* vastus lateralis': ['quads', 'leg'], '* vastus medialis': ['quads', 'leg'], '* vastus intermedius': ['quads', 'leg'],
  'long head of * biceps femoris': ['hamstrings', 'bandr', high(765), low(600), 'pelvis', 'leg'], 'short head of * biceps femoris': ['hamstrings', 'leg'],
  '* semitendinosus': ['hamstrings', 'bandr', high(757), low(600), 'pelvis', 'leg'], '* semimembranosus': ['hamstrings', 'bandr', high(750), low(600), 'pelvis', 'leg'],
  '* adductor magnus': ['adductors', 'bandr', both(near(PEL, 8), high(745)), both(near(FEM, 7), low(735)), 'pelvis', 'leg'],
  '* adductor longus': ['adductors', 'bandr', high(785), both(near(FEM, 7), low(700)), 'pelvis', 'femur'],
  '* adductor brevis': ['adductors', 'bandr', both(near(PEL, 8), high(770)), both(near(FEM, 7), low(740)), 'pelvis', 'femur'],
  '* pectineus': ['adductors', 'bandr', both(near(PEL, 8), high(790)), both(near(FEM, 7), low(765)), 'pelvis', 'femur'],
  '* gracilis': ['adductors', 'bandr', high(780), low(600), 'pelvis', 'leg'],
  'medial head of * gastrocnemius': ['calves', 'leg'], 'lateral head of * gastrocnemius': ['calves', 'leg'], '* soleus': ['calves', 'leg'],
  '* calcaneal tendon': ['calves', 'leg'],
  '* fibularis longus': ['shin', 'leg'], '* fibularis brevis': ['shin', 'leg'], '* tibialis anterior': ['shin', 'leg'], '* extensor digitorum longus': ['shin', 'leg'],
  '* extensor hallucis longus': ['shin', 'leg'], '* tibialis posterior': ['deepcalf', 'leg'], '* flexor hallucis longus': ['deepcalf', 'leg'], '* flexor digitorum longus': ['deepcalf', 'leg'],
}
for n in ['* brachioradialis', '* extensor carpi radialis longus', '* extensor carpi radialis brevis', '* extensor digitorum', '* extensor digiti minimi', '* abductor pollicis longus', '* extensor pollicis brevis', '* extensor pollicis longus',
          '* flexor carpi radialis', '* palmaris longus', 'humeroulnar head of * flexor digitorum superficialis', 'radial head of * flexor digitorum superficialis', 'humeral head of * pronator teres', 'humeral head of * flexor carpi ulnaris', 'ulnar head of * flexor carpi ulnaris', '* flexor digitorum profundus', '* supinator']:
    MUSCLES[n] = ['forearms', 'arm']
# Wer über wem liegt (größer = weiter außen). Nur für Muskeln, die sich gegeneinander verschieben
LAYER = {'trapezius': 4, 'latissimus': 3, 'deltoid': 5, 'infraspinatus': 2, 'teres': 2, 'rhomboid': 2, 'serratus anterior': 1, 'pectoralis major': 4, 'pectoralis minor': 2, 'supraspinatus': 2, 'levator': 2, 'serratus posterior': 1, 'gluteus maximus': 3, 'gluteus medius': 2, 'gluteus minimus': 1, 'rectus femoris': 2, 'sartorius': 3, 'tensor': 3, 'vastus intermedius': 0}

# ---------------------------------------------------------------- Knochen und Brustkorb
def load(n):
    m = trimesh.load(SRC + f'stl/FMA{FMA[n]}.stl'); m.merge_vertices(); return m
BONES = {k: load('left ' + k) for k in ['scapula', 'humerus', 'hip bone', 'femur', 'clavicle']}
O = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth'.split()
ribs = [load(f'left {o} rib') for o in O]
BONES['ribs'] = trimesh.util.concatenate(ribs + [load('body of sternum')])
def surf(m, n=60000):
    p = trimesh.sample.sample_surface(m, n, seed=1)[0]; return cKDTree(np.vstack([p, m.vertices]))
TREE = {k: surf(m) for k, m in BONES.items()}
def chest():
    # Querschnitt des Brustkorbs als Ellipse: Mitte in y, halbe Breite, halbe Tiefe, je als Parabel über die Höhe
    P = np.vstack([r.vertices for r in ribs] + [load('body of sternum').vertices]); Z = []; R = []
    for z in np.arange(1090, 1371, 10):
        q = P[abs(P[:, 2] - z) < 12]; y0, y1 = q[:, 1].min(), q[:, 1].max(); Z.append((z - 1230) / 150); R.append([(y0 + y1) / 2, q[:, 0].max(), (y1 - y0) / 2])
    return np.polyfit(Z, np.array(R), 3)[::-1]
CHEST = chest()
def height(p):
    z = np.clip((p[:, 2] - 1230) / 150, -1.3, 1.05); cy, a, b = (sum(CHEST[k][i] * z ** k for k in range(4)) for i in range(3))
    q = np.stack([p[:, 0], p[:, 1] - cy], 1); r = np.linalg.norm(q, axis=1); return r - r / np.maximum(np.hypot(q[:, 0] / a, q[:, 1] / b), 1e-6)

# ---------------------------------------------------------------- Rechnen auf dem Netz
class Case:
    def __init__(self, v, f): self.v, self.f, self.d = v, f, {}
    def dist(self, b):
        if b not in self.d: self.d[b] = TREE[b].query(self.v)[0]
        return self.d[b]
def grads(v, f):
    # Je Dreieck die drei Gradienten der Hutfunktionen und die Fläche
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; n = np.cross(b - a, c - a); A2 = np.maximum(np.linalg.norm(n, axis=1), 1e-6); n /= A2[:, None]
    return np.stack([np.cross(n, c - b), np.cross(n, a - c), np.cross(n, b - a)], 1) / A2[:, None, None], A2 / 2
def stiff(v, f, G, A, D=None):
    # Steifigkeitsmatrix, D = Richtung je Dreieck, entlang der bevorzugt ausgeglichen wird
    K = np.einsum('tik,tjk->tij', G, G) if D is None else np.einsum('ti,tj->tij', *[np.einsum('tik,tk->ti', G, D)] * 2) + .004 * np.einsum('tik,tjk->tij', G, G)
    K = K * A[:, None, None]; i = np.repeat(f, 3, 1).ravel(); j = np.tile(f, (1, 3)).ravel()
    return sp.csr_matrix((K.ravel(), (i, j)), shape=(len(v),) * 2)
def links(v, f):
    # Schwache Brücken zwischen getrennten Stücken desselben Muskels, damit der Verlauf über die Lücke weitergeht
    n = len(v); lab = sp.csgraph.connected_components(sp.csr_matrix((np.ones(f.size), (f.ravel(), f[:, [1, 2, 0]].ravel())), shape=(n, n)), False)[1]; I, K, W = [], [], []
    for c in range(lab.max() + 1):
        a, b = np.flatnonzero(lab == c), np.flatnonzero(lab != c)
        if len(b): d, j = cKDTree(v[b]).query(v[a]); I.append(a); K.append(b[j]); W.append(.05 * np.exp(-(d / 4) ** 2) + 1e-6)
    if not I: return sp.csr_matrix((n, n))
    W = sp.csr_matrix((np.concatenate(W), (np.concatenate(I), np.concatenate(K))), shape=(n, n)); W = W + W.T; return sp.diags(np.asarray(W.sum(1)).ravel()) - W
def solve(K, fixed, val, n):
    free = np.setdiff1d(np.arange(n), fixed); out = np.zeros((n,) + val.shape[1:]); out[fixed] = val
    if len(free): out[free] = splu(K[free][:, free].tocsc()).solve(-(K[free][:, fixed] @ val))
    return out

def spine_field(z):
    # Gewichte Becken, Lende, Brustkorb, Hals, Kopf nach der Höhe
    P = [(J['lpiv'][2], 45), (J['tpiv'][2], 90), (J['npiv'][2], 60), (J['hpiv'][2], 25)]; t = [sm((z - p + h) / (2 * h)) for p, h in P]
    W = np.zeros((len(z), len(BN))); left = np.ones(len(z))
    for k, b in enumerate(['pelvis', 'lumbar', 'thorax', 'neck']): W[:, B(b)] = left * (1 - t[k]); left = left * t[k]
    W[:, B('head')] = left; return W
def chain(z, parts):
    # Gelenkkette von oben nach unten: [(Knochen oben, Halbweg-Knochen, Knochen unten, Höhe, halbe Länge des Übergangs)]
    W = np.zeros((len(z), len(BN))); W[:, B(parts[0][0])] = 1
    for a, h, b, p, r in parts:
        t = sm((p + r - z) / (2 * r)); w = W[:, B(a)].copy()
        if h: W[:, B(a)] = w * np.maximum(0, 1 - 2 * t); W[:, B(h)] = w * (1 - abs(2 * t - 1)); W[:, B(b)] = w * np.maximum(0, 2 * t - 1)
        else: W[:, B(a)] = w * (1 - t); W[:, B(b)] = w * t
    return W
leg = lambda z: chain(z, [('femur', 'knee', 'tibia', J['kn_L'][2] + 4, 62), ('tibia', 'foot2', 'foot', J['an_L'][2] + 12, 22)])
arm = lambda z: chain(z, [('hum', 'elbow', 'fore', J['el_L'][2] - 6, 36)])
def rigid(b, n): W = np.zeros((n, len(BN))); W[:, B(b)] = 1; return W
def field(kind, v): return spine_field(v[:, 2]) if kind == 'spine' else leg(v[:, 2]) if kind == 'leg' else arm(v[:, 2]) if kind == 'arm' else rigid(kind, len(v))

def tendon(name, c, phi, thick):
    # Sehnen: dünne Enden, dazu die großen Sehnenplatten von Trapez und Latissimus sowie alles ab der Kniescheibe
    x, y, z = c.v.T; ends = np.minimum(phi, 1 - phi)
    t = sm((5.5 - thick) / 3) * sm((.16 - ends) / .08)
    if 'trapezius' in name: # Streifen an der Wirbelsäule, am 7. Halswirbel zur Raute verbreitert, kleine Platte an der Schulterblattgräte
        t = np.maximum(sm((5 + 27 * np.exp(-((z - 1372) / 42) ** 2) - x) / 9 + .5), sm((phi - .965) / .035))
    if 'latissimus' in name: t = np.maximum(sm((6 + 62 * sm((1090 - z) / 190) - x) / 14 + .5), sm((phi - .9) / .08))
    if 'gluteus maximus' in name: t = sm((ends < .02) * 1.)
    if re.search('vastus|rectus femoris', name): t = np.maximum(t * (z > 700), sm((468 - z + 14 * ('lateralis' in name) - 12 * ('medialis' in name)) / 24))
    if re.search('rectus abdominis', name): t = np.zeros(len(x))
    if 'calcaneal' in name: t = np.ones(len(x))
    if re.search('oblique|transversus', name): t = sm(1.15 - sheath(c.v) / 16) * (y < -88)
    if re.search('gastrocnemius|soleus', name): t = np.maximum(t, sm((225 - z) / 40))
    if re.search('serratus anterior', name): t = sm((phi - .94) / .05)
    return t

def cut(v, f, s):
    # Netz an der Linie s = 0 sauber abschneiden, behalten wird s > 0
    k = s[f] > 0; keep = [f[k.all(1)]]; new = []; num = {}; n = len(v)
    def at(a, b):
        e = (min(a, b), max(a, b))
        if e not in num: num[e] = n + len(new); t = s[e[0]] / (s[e[0]] - s[e[1]]); new.append(v[e[0]] + t * (v[e[1]] - v[e[0]]))
        return num[e]
    for one, f_ in ((1, f[k.sum(1) == 1]), (0, f[k.sum(1) == 2])):
        i = (s[f_] > 0).argmax(1) if one else (s[f_] <= 0).argmax(1); r = []
        for t, j in zip(f_, i):
            a, b, c = t[j], t[(j + 1) % 3], t[(j + 2) % 3]; p, q = at(a, b), at(a, c)
            r += [(a, p, q)] if one else [(p, b, c), (p, c, q)]
        if r: keep.append(np.array(r))
    return np.vstack([v] + ([np.array(new)] if new else [])), np.vstack(keep)
def sheath(v):
    # Die Sehnenplatten der seitlichen Bauchmuskeln enden am Außenrand des geraden Bauchmuskels, der sonst verdeckt wäre
    r = load('left rectus abdominis').vertices; z = np.arange(815, 1206, 15.); e = [r[abs(r[:, 2] - q) < 12][:, 0].max() for q in z]
    e = np.convolve(np.pad(e, 2, mode='edge'), np.ones(5) / 5, 'valid'); return np.maximum(v[:, 0] - np.interp(v[:, 2], z, e) + 3, v[:, 1] + 85)
def trunk_core():
    # Rumpf unter den Muskeln: Brustkorb und Bauch als geschlossener Körper, damit man nicht durch den Körper auf die Muskeln der Gegenseite sieht
    N, zs = 24, np.r_[878, 890, np.arange(915, 1381, 24)]; h = np.clip((zs - 1230) / 150, -.95, 1); rib = np.array([[sum(CHEST[k][i] * q ** k for k in range(4)) for i in range(3)] for q in h]) * [1, .93, .93]
    belly = np.stack([np.interp(zs, [880, 960, 1090], k) for k in ([-92, -104, -110], [84, 92, 112], [48, 58, 74])], 1); t = sm((zs - 1010) / 90)[:, None]; E = belly * (1 - t) + rib * t
    E[:, 1:] *= np.minimum(1, np.sqrt(np.clip(np.minimum((zs - 877) / 30, (1384 - zs) / 60), 0.01, 1)))[:, None]
    w = np.linspace(-np.pi / 2, np.pi / 2, N + 1); v = np.stack([np.stack([np.cos(w) * a, c + np.sin(w) * b, np.full(N + 1, z)], 1) for z, (c, a, b) in zip(zs, E)]).reshape(-1, 3); v[:, 0] = np.maximum(v[:, 0], 0)
    r = np.arange(len(zs) - 1)[:, None] * (N + 1) + np.arange(N); f = np.stack([np.stack([r, r + 1, r + N + 1], -1), np.stack([r + N + 1, r + 1, r + N + 2], -1)]).reshape(-1, 3); k = len(v)
    W = spine_field(v[:, 2]); idx = np.argsort(-W, 1)[:, :4]; q = np.take_along_axis(W, idx, 1)
    return dict(name='core', g='core', layer=0), v, f, idx, q / q.sum(1, keepdims=True), np.zeros((k, 3)), np.full(k, -128.), v, np.zeros(k), None, '', None

def build(item):
    name, spec = item; full = name.replace('*', 'left'); g, kind = spec[:2]
    m = load(full); v, f = np.asarray(m.vertices, float), np.asarray(m.faces)
    if re.search('oblique|transversus', name): v, f = cut(v, f, np.maximum(sheath(v), 9 - v[:, 0]) if 'external' in name else sheath(v)) # der äußere behält die weiße Linie in der Mitte
    lab = trimesh.graph.connected_component_labels(trimesh.Trimesh(v, f, process=False).face_adjacency, node_count=len(f)); cnt = np.bincount(lab); f = f[cnt[lab] > .015 * len(f)]
    if g == 'forearms': f = f[v[f].mean(1)[:, 2] > J['wr_L'][2] - 19]
    if g in ('shin', 'calves', 'deepcalf') and 'calcaneal' not in name: f = f[v[f].mean(1)[:, 2] > J['an_L'][2] + 25]
    u, i = np.unique(f, return_inverse=True); v = v[u]; f = i.reshape(-1, 3); v[:, 0] = np.maximum(v[:, 0], .3)
    if 'external' in name: k = (v[:, 0] < 5) & (v[:, 1] < -100); v[k, 0] = 0
    small = g in ('forearms', 'neck', 'shin', 'deepcalf', 'breath'); goal = int(np.clip(len(f) * .06, 700, 800 if small else 2800))
    if re.search('latissimus|trapezius|external oblique|internal oblique|serratus anterior|transversus', name): goal = int(min(6000, len(f) * .12)) # dünn und breit: gröber gäbe es Löcher
    for agg in (5, 7, 9): # behutsam beginnen; dünne, zerklüftete Platten brauchen mehr Nachdruck
        if len(f) > goal * 1.1: v, f = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=goal, agg=agg)
    v = v.astype(float); f = f.astype(int)
    A2 = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1); f = f[(A2 > 1e-4) & (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    u, i = np.unique(f, return_inverse=True); v = v[u]; f = i.reshape(-1, 3); n = len(v); c = Case(v, f)
    G, A = grads(v, f); K = stiff(v, f, G, A) + links(v, f); note = ''
    # Verlauf 0 (Ursprung) bis 1 (Ansatz)
    band = kind in ('band', 'bandr')
    if band and spec[2] != 'digits': o, s = spec[2](c), spec[3](c)
    elif band: s = spec[3](c); q = solve(K + 1e-6 * sp.eye(n), np.flatnonzero(s), np.zeros(s.sum()), n); o = (c.dist('ribs') < 5) & (v[:, 1] < -88) & ~s
    else: ax = np.linalg.svd(v - v.mean(0), full_matrices=False)[2][0]; ax = ax * np.sign(ax[2] or 1); q = v @ ax; o, s = q > np.quantile(q, .95), q < np.quantile(q, .05)
    s &= ~o
    if o.sum() < 3 or s.sum() < 3: note = f'!! Ursprung {o.sum()} Ansatz {s.sum()}'; q = v[:, 2]; o = o if o.sum() > 2 else q > np.quantile(q, .95); s = s if s.sum() > 2 else q < np.quantile(q, .05)
    F = np.concatenate([np.flatnonzero(o), np.flatnonzero(s)]); phi = np.clip(solve(K, F, np.r_[np.zeros(o.sum()), np.ones(s.sum())], n), 0, 1)
    # Faserrichtung und Werte, die entlang der Faser gleich bleiben
    D = np.einsum('tik,ti->tk', G, phi[f]); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-9); KD = stiff(v, f, G, A, D) + links(v, f)
    lu = splu((KD + sp.diags(np.full(n, 2e-5) * np.bincount(f.ravel(), np.repeat(A, 3) / 3, n))).tocsc()); mass = 2e-5 * np.bincount(f.ravel(), np.repeat(A, 3) / 3, n)
    fib = lu.solve(mass[:, None] * v)
    if band:
        # Plätze 0 und 1: Knochen, auf dem er liegt. 2 und 3: Knochen am anderen Ende, Gewichte zusammen halb so groß wie der Zug (0 bis 1)
        far, home, away = (s, spec[4], spec[5]) if kind == 'band' else (o, spec[5], spec[4]); pull = phi if kind == 'band' else 1 - phi
        hold = solve(KD, np.flatnonzero(far), v[far], n)
        # Über 12 mm (an der Hüfte 24) mitteln: Das dicke Ende wird als Ganzes gezogen, statt sich mit dem fernen Knochen zu verdrehen und zu zerknittern
        d, j = cKDTree(v).query(v, k=min(n, 260)); g_ = np.exp(-(d / (24 if g in ('glutes', 'adductors', 'rotators', 'hipflexors') else 12)) ** 2) * np.bincount(f.ravel(), np.repeat(A, 3) / 3, n)[j]; hold = np.einsum('ij,ijk->ik', g_ / g_.sum(1, keepdims=True), hold[j])
        w0, w1 = field(home, v), field(away, hold)
        pull = np.where(pull < .004, 0, pull); hold[pull == 0] = 0
        pick = [np.argsort(-w0, 1)[:, :2], np.argsort(-w1, 1)[:, :2]]; idx = np.hstack(pick); a, b = [np.take_along_axis(x, k, 1) for x, k in zip((w0, w1), pick)]
        w = np.hstack([a / a.sum(1, keepdims=True) * (1 - pull / 2)[:, None], b / b.sum(1, keepdims=True) * (pull / 2)[:, None]])
    else:
        hold = np.zeros((n, 3)); w0 = field({'feld': 'spine'}.get(kind, kind), v); idx = np.argsort(-w0, 1)[:, :4]; w = np.take_along_axis(w0, idx, 1); w /= w.sum(1, keepdims=True)
    N = trimesh.Trimesh(v, f, process=False).vertex_normals
    # Dicke: Abstand zum nächsten Punkt, der in die Gegenrichtung zeigt
    d, j = cKDTree(v).query(v, k=40); opp = np.einsum('ijk,ik->ij', N[j], N) < -.3; thick = np.where(opp.any(1), np.where(opp, d, 1e9).min(1), 30)
    adj = sp.csr_matrix((np.ones(len(f) * 6), (f[:, [0, 1, 2, 1, 2, 0]].ravel(), f[:, [1, 2, 0, 0, 1, 2]].ravel())), shape=(n, n)); adj.data[:] = 1; adj = sp.diags(1 / np.maximum(np.asarray(adj.sum(1)).ravel(), 1)) @ adj
    for _ in range(4): thick = .5 * thick + .5 * (adj @ thick)
    ten = np.clip(tendon(name, c, phi, thick), 0, 1)
    # Der absteigende Teil des Trapez liegt über dem Brustkorb auf Hals und Schulter, die Brustwand gilt dort nicht
    on_chest = band and 'descending' not in name and re.search('trapezius|latissimus|rhomboid|serratus anterior|pectoralis|teres major|subscap|infraspin|teres minor', name) is not None
    high_ = np.clip(height(v), -20, 30) if on_chest else np.full(n, -128.)
    if on_chest: # Trapez immer außen, Latissimus und Rauten darunter, auch wenn sie sich verschieben
        if 'trapezius' in name: high_ = np.maximum(high_, 27 * sm(v[:, 0] / 45))
        if re.search('latissimus|rhomboid', name): high_ = np.minimum(high_, 22 + 8 * sm((phi - .75) / .2) * ('latissimus' in name))
        high_ = np.where((v[:, 2] < 1085) | (v[:, 2] > 1385), -128, high_)
    layer = next((k for p, k in LAYER.items() if p in name), 0)
    return dict(name=full, g=g, layer=layer), v, f, idx, w, hold, high_, fib, ten, N, note, phi

# ---------------------------------------------------------------- Knochen für die Ansicht „Nur Zielmuskel“
V_ = [f'{o} {k} vertebra' for k, n in (('cervical', 7), ('thoracic', 12), ('lumbar', 5)) for o in O[:n]]
SKELETON = [('left ' + n, b, t) for n, b, t in [('scapula', 'scap', 2200), ('clavicle', 'clav', 500), ('humerus', 'hum', 1400), ('radius', 'fore', 800), ('ulna', 'fore', 800), ('femur', 'femur', 2000), ('patella', 'knee', 500), ('tibia', 'tibia', 1400), ('fibula', 'tibia', 600), ('hip bone', 'pelvis', 2600)]]
SKELETON += [('sacrum', 'pelvis', 1100), ('manubrium', 'thorax', 300), ('body of sternum', 'thorax', 400)] + [(f'left {o} rib', 'thorax', 420) for o in O] + [(f'left {o} costal cartilage', 'thorax', 160) for o in O[:7]]
SKELETON += [(n, None, 460) for n in V_ if n in FMA] + [('atlas', None, 400), ('axis', None, 400)]
def bone(item):
    n, b, goal = item; m = load(n); v, f = np.asarray(m.vertices, float), np.asarray(m.faces)
    if not n.startswith('left'): v, f = cut(v, f, v[:, 0] + .01)
    u, i = np.unique(f, return_inverse=True); v = v[u]; f = i.reshape(-1, 3); v[:, 0] = np.maximum(v[:, 0], 0)
    if len(f) > goal: v, f = fs.simplify(v.astype(np.float32), f.astype(np.int32), target_count=goal, agg=6); v = v.astype(float); f = f.astype(int)
    u, i = np.unique(f, return_inverse=True); v = v[u]; f = i.reshape(-1, 3); k = len(v)
    W = rigid(b, k) if b else np.repeat(spine_field(np.array([v[:, 2].mean()])), k, 0)
    if n.endswith(('tibia', 'fibula', 'femur')): W = leg(v[:, 2]) if 'femur' not in n else rigid('femur', k)
    idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1)
    return dict(name=n, g='bone', layer=0), v, f, idx, w / w.sum(1, keepdims=True), np.zeros((k, 3)), np.full(k, -128.), v, np.zeros(k), None, '', None

# ---------------------------------------------------------------- Schichten
def covers(res):
    # Wer liegt über wem? Von jedem Punkt der Außenseite 45 mm nach außen gehen und notieren, welche anderen Muskeln dort liegen
    S = 4.; lo = np.array([-60, -260, -40.]); n = np.array([110, 80, 420]); grid = {}
    for k, (head, v, f, *_ ) in enumerate(res):
        q = trimesh.sample.sample_surface(trimesh.Trimesh(v, f, process=False), 12000, seed=1)[0]; q = np.unique(((np.vstack([q, v]) - lo) / S).astype(int), axis=0)
        g = np.zeros(n, bool); q = q[((q >= 0) & (q < n)).all(1)]; g[tuple(q.T)] = 1; grid[k] = g
    ALL = np.stack([grid[k] for k in range(len(res))])
    line = lambda ks, z: np.stack([np.interp(z, [J[k][2] for k in ks], [J[k][x] for k in ks]) for x in (0, 1)], 1)
    out = []
    for k, (head, v, f, idx, w, hold, high_, fib, ten, N, *_ ) in enumerate(res):
        g = head['g']
        axis = line(('wr_L', 'el_L', 'gh_L'), v[:, 2]) if g in ('biceps', 'triceps', 'forearms', 'frontdelt', 'sidedelt', 'reardelt') else line(('an_L', 'kn_L', 'hip_L'), v[:, 2]) if g in ('quads', 'hamstrings', 'glutes', 'adductors', 'calves', 'shin', 'deepcalf', 'rotators') else np.tile([0, -75.], (len(v), 1))
        away = v[:, :2] - axis; face = np.einsum('ij,ij->i', away / np.linalg.norm(away, axis=1, keepdims=True), N[:, :2]) > .35; P, D = v[face], N[face]; hit = np.zeros((len(res), len(P)), bool)
        for d in np.arange(5, 46, 3.5):
            q = ((P + D * d - lo) / S).astype(int); ok = ((q >= 0) & (q < n)).all(1); q[~ok] = 0; hit |= ALL[:, q[:, 0], q[:, 1], q[:, 2]] & ok
        r = hit.mean(1) if len(P) else np.zeros(len(res)); r[k] = 0
        out.append({int(i): round(float(r[i]), 2) for i in np.flatnonzero(r > .1)})
    return out
def shell(res):
    # Körperform (huelle.bin): Knie und Ellbogen biegen sich wie die Muskeln darunter, dazu die Muskelgruppe, die an jeder Stelle außen liegt
    h = json.load(open(HERE + 'huelle.json')); raw = open(HERE + 'huelle.bin', 'rb').read(); n, ni = h['nv'], h['ni']
    v = np.frombuffer(raw, np.int16, n * 3).reshape(-1, 3) / 10; f = np.frombuffer(raw, np.uint16, ni, n * 18).reshape(-1, 3).astype(int); o = n * 18 + ni * 2
    idx = np.frombuffer(raw, np.uint8, n * 4, o).reshape(-1, 4); w = np.frombuffer(raw, np.uint8, n * 4, o + n * 4).reshape(-1, 4) / 255; old = np.frombuffer(raw, np.uint8, n, o + n * 8)
    W = np.zeros((n, len(BN))); np.add.at(W, (np.repeat(np.arange(n), 4), idx.ravel()), w.ravel())
    for sd in 'LR':
        flip = lambda A: A if sd == 'L' else A[:, [BN.index(b[:-2] + '_R') if b.endswith('_L') else BN.index(b[:-2] + '_L') if b.endswith('_R') else i for i, b in enumerate(BN)]]
        for names, z0, z1, fld in [(('femur', 'tibia'), 250, 560, leg), (('hum', 'fore', 'fing', 'fore2'), 960, 1150, arm)]:
            ii = [BN.index(f'{b}_{sd}') for b in names]; s = W[:, ii].sum(1); m = (s > .02) & (v[:, 2] > z0) & (v[:, 2] < z1) & (abs(v[:, 0]) > (20 if names[0] == 'femur' else 160)); W[np.ix_(m, ii)] = 0; W[m] += s[m, None] * flip(fld(v[m, 2]))
    top = np.argsort(-W, 1)[:, :4]; tw = np.take_along_axis(W, top, 1); tw /= tw.sum(1, keepdims=True)
    groups = sorted({r[0]['g'] for r in res}) + ['skin']; pts = np.vstack([r[1] for r in res]); gid = np.concatenate([np.full(len(r[1]), groups.index(r[0]['g'])) for r in res])
    N = trimesh.Trimesh(v, f, process=False).vertex_normals; q = v + N * 5; q[:, 0] = abs(q[:, 0]); gi = gid[cKDTree(pts).query(q)[1]]
    gi = np.where(old == h['groups'].index('skin'), groups.index('skin'), gi)
    return groups, [(top, np.uint8), (tw * 255, np.uint8), (gi, np.uint8)]

def by_name(n): return build((n, MUSCLES[n]))

if __name__ == '__main__':
    with ProcessPoolExecutor(4) as e: res = list(e.map(by_name, MUSCLES, chunksize=1)); bones_ = list(e.map(bone, SKELETON, chunksize=4))
    list_, out = [], []
    for head, v, f, idx, w, hold, high_, fib, ten, N, note, phi in res + bones_ + [trunk_core()]:
        if head['g'] not in ('bone', 'core'): print(f"{head['name']:52s} {len(v):5d} {len(f):6d} Sehne {ten.mean():.2f}", note)
        band = head['g'] not in ('bone', 'core') and MUSCLES[head['name'].replace('left', '*')][1].startswith('band')
        list_.append({**head, 'band': int(band), 'nv': len(v), 'ni': f.size})
        # Lage und Faserlage in 0,1 mm, Haltepunkt in 2 mm, Höhe in mm
        for a, t in [(v * 10, np.int16), (fib * 10, np.int16), (hold / 2, np.int16), (f.ravel(), np.uint16), (idx, np.uint8), (w * 255, np.uint8), (high_, np.int8), (ten * 255, np.uint8)]:
            b = np.round(a).astype(t).tobytes(); out.append(b + b'\0' * (-len(b) % 4))
    for p, c in zip(list_, covers(res)): p['over'] = c
    groups, tail = shell(res)
    for a, t in tail: b = np.round(a).astype(t).tobytes(); out.append(b + b'\0' * (-len(b) % 4))
    k = sum(p['nv'] for p in list_); print('Punkte', k, 'Dreiecke', sum(p['ni'] for p in list_) // 3)
    json.dump(dict(bones=BN, groups=groups, chest=np.round(CHEST, 3).tolist(), parts=list_), open(HERE + 'muskeln.json', 'w'))
    open(HERE + 'muskeln.bin', 'wb').write(b''.join(out))
