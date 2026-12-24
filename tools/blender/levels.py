"""Cartes de Ferraille : géométrie, collisions et lightmap. blender -b -P levels.py -- <depot|canyon|givre> [--vite : brouillon | --geo : sans recalculer la lumière]

Repère du jeu : x à droite, z vers le joueur, y en haut. Les collisions sont des boîtes posées au sol [x, z, w, d, hauteur]."""
import sys, os, math, json, random
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np

GROUND, WALL, IRON, NEON = 0, 1, 2, 3
HALF = 23
TILE = {GROUND: 5.0, WALL: 4.0, IRON: 2.5, NEON: 1.0}


class Level:
    def __init__(self, seed):
        self.m = Mesh(); self.far = Mesh(); self.boxes = []; self.lights = []; self.rnd = random.Random(seed)
        self.data = dict(spawns=[], barrels=[], gens=[], zones=[], items=[], start=[0, 18, 0])

    def solid(self, x, z, w, d, h):
        self.boxes.append([round(v, 3) for v in (x, z, w, d, h)])

    def b(self, x, y, z, w, h, d, c, mat=WALL, bevel=.03, rot=(0, 0, 0), taper=None):
        """Boîte visuelle, `y` = base, dimensions dans le repère du jeu."""
        self.m.box((x, -z, y + h / 2), (w, d, h), c, bevel, rot, mat, 1, taper)

    def block(self, x, z, w, d, h, c, trim=None, y=0, mat=WALL, bevel=.05):
        self.b(x, y, z, w, h, d, c, mat, bevel)
        if trim:
            self.b(x, y + h - .16, z, w + .08, .16, d + .08, trim, IRON, .03)
        self.solid(x, z, w, d, y + h)

    def crate(self, x, z, s, c='#a8743f', y=0, frame='#6d4524', turn=0):
        self.b(x, y, z, s * .94, s * .94, s * .94, c, WALL, .02)
        t = s * .09
        for sx in (-1, 1):
            for sz in (-1, 1):
                self.b(x + sx * (s - t) / 2, y, z + sz * (s - t) / 2, t, s, t, frame, WALL, .01)
            for yy in (y, y + s - t):
                self.b(x + sx * (s - t) / 2, yy, z, t, t, s, frame, WALL, .01); self.b(x, yy, z + sx * (s - t) / 2, s, t, t, frame, WALL, .01)
            self.m.box((x + sx * (s * .475), -z, y + s / 2), (.03, t, s * 1.18), frame, .005, (45, 0, 0), WALL)
            self.m.box((x, -z + sx * (s * .475), y + s / 2), (t, .03, s * 1.18), frame, .005, (0, 45, 0), WALL)
        self.solid(x, z, s, s, y + s)

    def container(self, x, z, c, along='z', y=0, n=1):
        L, W, H = 6.2, 2.5, 2.6
        w, d = (W, L) if along == 'z' else (L, W)
        for k in range(n):
            yy = y + k * H; col = c[k % len(c)]
            self.b(x, yy + .06, z, w - .16, H - .12, d - .16, col, IRON, .02)
            cnt = 20
            for i in range(cnt):
                p = -L / 2 + .35 + i * (L - .7) / (cnt - 1)
                for s in (-1, 1):
                    if along == 'z': self.b(x + s * (W / 2 - .06), yy + .2, z + p, .07, H - .4, .15, col, IRON, .02)
                    else: self.b(x + p, yy + .2, z + s * (W / 2 - .06), .15, H - .4, .07, col, IRON, .02)
            dark = '#2e333d'
            for s in (-1, 1):
                for q in (0, H - .16):
                    if along == 'z': self.b(x + s * (W / 2 - .06), yy + q, z, .13, .16, L, dark, IRON, .02)
                    else: self.b(x, yy + q, z + s * (W / 2 - .06), L, .16, .13, dark, IRON, .02)
                for t in (-1, 1):
                    self.b(x + s * (w / 2 - .07), yy, z + t * (d / 2 - .07), .15, H, .15, dark, IRON, .02)
                for r in (-.75, -.25, .25, .75):
                    if along == 'z': self.b(x + r, yy + .15, z + s * (L / 2 - .05), .05, H - .3, .06, '#c3c8cf', IRON, .01)
                    else: self.b(x + s * (L / 2 - .05), yy + .15, z + r, .06, H - .3, .05, '#c3c8cf', IRON, .01)
        self.solid(x, z, w, d, y + n * H)

    def stairs(self, x, z, w, h, direction, c, trim='#d9a12b', run=.42):
        """Escalier qui monte vers `direction` ('+x', '-x', '+z', '-z') ; (x, z) = bord haut."""
        n = max(1, round(h / .3)); sg = 1 if direction[0] == '+' else -1
        for i in range(n):
            top = h * (i + 1) / (n + 0); off = (n - i - .5) * run
            px, pz = (x - sg * off, z) if direction[1] == 'x' else (x, z - sg * off)
            sw, sd = (run, w) if direction[1] == 'x' else (w, run)
            if i == n - 1 and n > 1: top = h
            self.b(px, 0, pz, sw, top, sd, c, WALL, .01); self.solid(px, pz, sw, sd, top)
            e = sg * (-run / 2 + .04)
            self.b(px + (e if direction[1] == 'x' else 0), top - .02, pz + (0 if direction[1] == 'x' else e), .07 if direction[1] == 'x' else w, .03, w if direction[1] == 'x' else .07, trim, IRON, 0)

    def barrier(self, x, z, l, along='x', c='#b9b3a6', h=1.05):
        w, d = (l, .5) if along == 'x' else (.5, l)
        pts = [(-.32, 0), (.32, 0), (.32, .12), (.17, .42), (.12, h), (-.12, h), (-.17, .42), (-.32, .12)]
        self.m.prism(pts, l, c, .02, WALL, (x, -z, 0), (0, 0, 0) if along == 'x' else (0, 0, 90))
        n = int(l / .6)
        for i in range(n):
            p = -l / 2 + (i + .5) * l / n
            if i % 2 == 0:
                for s in (-1, 1):
                    if along == 'x': self.b(x + p, h - .24, z + s * .128, l / n * .9, .16, .03, '#d9a12b', WALL, 0)
                    else: self.b(x + s * .128, h - .24, z + p, .03, .16, l / n * .9, '#d9a12b', WALL, 0)
        self.solid(x, z, w, d, h)

    def lamp(self, x, z, c='#ffd9a0', h=4.6, power=130, solid=True):
        self.b(x, 0, z, .5, .5, .5, '#565b66', WALL, .05); self.m.cyl((x, -z, h / 2), .07, h, '#3a3f4c', 'z', 10, mat=IRON)
        dx, dz = -x, -z; q = math.hypot(dx, dz) or 1; dx, dz = dx / q * .8, dz / q * .8
        self.m.rod((x, -z, h - .1), (x + dx, -(z + dz), h + .15), .05, '#3a3f4c', 8, mat=IRON)
        self.b(x + dx, h + .02, z + dz, .5, .14, .5, '#3a3f4c', IRON, .04); self.b(x + dx, h - .03, z + dz, .38, .05, .38, c, NEON, .01)
        if solid: self.solid(x, z, .5, .5, 3)
        self.lights.append((x + dx, h - .15, z + dz, c, power))

    def neon(self, x, y, z, w, h, d, c, power=45, out=(0, 0)):
        self.b(x, y, z, w, h, d, c, NEON, .01)
        self.lights.append((x + out[0], y + h / 2, z + out[1], c, power))

    def pipe(self, pts, r, c):
        for a, b in zip(pts, pts[1:]):
            A, B = (a[0], -a[2], a[1]), (b[0], -b[2], b[1])
            self.m.rod(A, B, r, c, 12, mat=IRON); self.m.ball(B, r * 1.18, c, 2, mat=IRON)

    def tank(self, x, z, r, h, c, band):
        self.m.cyl((x, -z, h / 2), r, h, c, 'z', 28, .08, mat=IRON); self.m.ball((x, -z, h), r * .98, c, 3, (1, 1, .28), IRON)
        for k in (.12, .5, .88): self.m.cyl((x, -z, h * k), r + .05, .18, band, 'z', 28, .03, mat=IRON)
        for i in range(int(h / .35)): self.b(x + r + .13, .2 + i * .35, z, .05, .04, .5, '#3a3f4c', IRON, .01)
        for s in (-1, 1): self.b(x + r + .13, 0, z + s * .25, .05, h, .05, '#3a3f4c', IRON, .01)
        self.solid(x, z, r * 1.8, r * 1.8, h)

    def rock(self, x, z, r, h, c, solid=True, far=False, sub=3):
        s = self.rnd.randint(0, 9999)
        (self.far if far else self.m).ball((x, -z, h * .32), r, c, sub, (1.05, 1.05, h / r * .68), 0 if far else WALL, .16, s, (0, 0, self.rnd.uniform(0, 360)))
        if solid: self.solid(x, z, r * 1.7, r * 1.7, h * .92)

    def pine(self, x, z, h, far=False):
        m = self.far if far else self.m; mt = 0 if far else WALL
        m.cyl((x, -z, h * .1), .17, h * .25, '#5b3d2c', 'z', 8, mat=mt)
        for i in range(4):
            r = h * (.27 - i * .055); y = h * (.24 + i * .19)
            m.cyl((x, -z, y), r, h * .28, ['#2f5a55', '#35665d'][i % 2], 'z', 9, r2=r * .18, mat=mt, rot=(0, 0, i * 25))
            m.cyl((x, -z, y + h * .045), r * .84, h * .2, '#dfe9f2', 'z', 9, r2=r * .12, mat=mt, rot=(0, 0, i * 25 + 12))
        if not far: self.solid(x, z, .5, .5, 3)

    def cactus(self, x, z, h, c='#5f8a4a'):
        self.m.cyl((x, -z, h / 2), .2, h, c, 'z', 10, .06, mat=WALL)
        self.m.rod((x, -z, h * .5), (x + .5, -z, h * .55), .12, c, 8, mat=WALL); self.m.rod((x + .5, -z, h * .53), (x + .5, -z, h * .85), .12, c, 8, mat=WALL)
        self.solid(x, z, .5, .5, 3)

    def sandbags(self, x, z, n, along='x', c='#b59b6d', rows=3):
        for r in range(rows):
            for i in range(n - r % 2):
                p = (i - (n - 1 - r % 2) / 2) * .56
                px, pz = (x + p, z) if along == 'x' else (x, z + p)
                self.m.ball((px, -pz, .16 + r * .27), .2, c, 2, (1.5, .95, .82) if along == 'x' else (.95, 1.5, .82), WALL, .05, r * 31 + i)
        l = n * .56
        self.solid(x, z, l if along == 'x' else .5, .5 if along == 'x' else l, rows * .27 + .08)

    def perimeter(self, c, trim, h=4.4, pillar=None):
        H = HALF
        for s in (-1, 1):
            self.block(0, s * (H + .5), H * 2 + 2, 1, h, c, trim); self.block(s * (H + .5), 0, 1, H * 2, h, c, trim)
            for i in range(-4, 5):
                p = i * 5.1
                self.b(p, 0, s * (H - .06), .55, h + .25, .3, pillar or trim, WALL, .05); self.b(s * (H - .06), 0, p, .3, h + .25, .55, pillar or trim, WALL, .05)

    def door(self, x, z, along, c, sign):
        """Portail décoratif d'où arrivent les ennemis."""
        w, d = (3.4, .14) if along == 'x' else (.14, 3.4)
        ix, iz = (0, -math.copysign(1, z)) if along == 'x' else (-math.copysign(1, x), 0)
        self.b(x, 0, z, w + .5 * (along == 'x'), 3.5, d + .5 * (along == 'z'), '#2e333d', IRON, .03)
        for i in range(7): self.b(x + ix * .09, .1 + i * .45, z + iz * .09, w, .38, d, c, IRON, .04)
        self.neon(x + ix * .16, 3.55, z + iz * .16, w * .8 if along == 'x' else .1, .1, d * .8 if along == 'z' else .1, sign, 28, (ix * .5, iz * .5))

    def ground(self, c):
        self.b(0, -.2, 0, HALF * 2 + 2, .2, HALF * 2 + 2, c, GROUND, 0)

    def paint(self, x, z, w, d, c, y=0):
        self.b(x, y - .01, z, w, .022, d, c, GROUND, 0)


def twice(f):
    """Pose un élément et son symétrique par demi-tour : terrain équitable."""
    f(1); f(-1)


def depot():
    L = Level(3); con, trim = '#a9a297', '#d97f2b'
    L.ground('#8f8a84'); L.perimeter('#9c8878', '#7b4a36', 4.6, '#7d6a5d')
    L.block(0, 0, 9, 7.5, 1.5, con, '#d9a12b')
    twice(lambda s: L.stairs(s * 4.5, s * 1.2, 2.8, 1.5, '-x' if s > 0 else '+x', '#97918a'))
    twice(lambda s: L.stairs(-s * 2, s * 3.75, 3, 1.5, '-z' if s > 0 else '+z', '#97918a'))
    twice(lambda s: (L.crate(s * 3.3, -s * 2.5, 1.2, y=1.5), L.crate(-s * 3.4, -s * .4, 1.1, '#8a9a5a', 1.5, '#4f5c33')))
    L.b(0, 1.5, 0, 3.2, 1.05, .34, '#b9b3a6', WALL, .06); L.b(0, 2.25, 0, 3.1, .16, .38, '#d9a12b', WALL, .01); L.solid(0, 0, 3.2, .4, 2.55)
    twice(lambda s: L.container(s * -10.5, s * -13.5, ['#c4532e'] if s > 0 else ['#2f7f86'], 'z'))
    twice(lambda s: L.container(s * -17, s * -8.2, ['#2f7f86', '#d9a12b'] if s > 0 else ['#c4532e', '#5d7a4a'], 'x', n=2))
    twice(lambda s: L.container(s * 8.5, s * -14.5, ['#d9a12b'] if s > 0 else ['#7a5a8a'], 'x'))
    twice(lambda s: (L.crate(s * 16.5, s * -18.2, 1.5), L.crate(s * 17.9, s * -17.2, 1.2), L.crate(s * 16.4, s * -16.8, 1.0, '#8a9a5a', 0, '#4f5c33')))
    twice(lambda s: (L.block(s * 19.6, s * -3, 5.4, 9, 1.2, con, '#d9a12b'), L.stairs(s * 19.6, s * 1.5, 3, 1.2, '-z' if s > 0 else '+z', '#97918a'), L.crate(s * 21, s * -6, 1.3, y=1.2), L.crate(s * 18.2, s * -2.4, 1.1, y=1.2)))
    twice(lambda s: (L.barrier(s * 1.5, s * -8.8, 4.8), L.barrier(s * -10, s * -4.5, 4, 'z'), L.barrier(s * -3.2, s * -18, 3.6, 'z')))
    twice(lambda s: L.crate(s * -5.6, s * -10.2, 1.3))
    twice(lambda s: L.lamp(s * 11.2, s * -7.6, '#ffc887')); twice(lambda s: L.lamp(s * -14, s * -20.5, '#ffc887'))
    twice(lambda s: (L.door(s * -4, s * -22.95, 'x', '#5b6170', '#ff5a3c'), L.door(s * 22.95, s * 12, 'z', '#5b6170', '#ff5a3c')))
    twice(lambda s: (L.paint(s * 7.6, 0, .16, 30, '#d9b13a'), L.paint(s * -4, s * -20.6, 3.6, .3, '#d9b13a')))
    twice(lambda s: L.pipe([(s * -22.6, 3.6, s * -22), (s * -22.6, 3.6, s * 4), (s * -22.6, 0, s * 4)], .16, '#a8583a'))
    for i in range(9):  # entrepôts à l'horizon
        a = i / 9 * math.tau + .2; r = 46; w = L.rnd.uniform(9, 17); h = L.rnd.uniform(7, 15)
        L.far.box((math.cos(a) * r, math.sin(a) * r, h / 2 - 1), (w, w, h), L.rnd.choice(['#8a5a4a', '#75566a', '#9a6a4a']), 0, (0, 0, math.degrees(a)))
    for a, h in ((.9, 26), (3.3, 30), (5.1, 24)):
        L.far.cyl((math.cos(a) * 50, math.sin(a) * 50, h / 2 - 1), 2, h, '#8a5648', 'z', 14, r2=1.3)
    L.data.update(start=[0, 20, 0], spawns=[[-4, -21.5], [4, 21.5], [21.5, 12], [-21.5, -12], [20, -20.5], [-20, 20.5], [12.5, -20.5], [-12.5, 20.5]],
                  barrels=[[6.6, -10.8], [-6.6, 10.8], [13.6, 5], [-13.6, -4.6], [-19.6, -14.5], [19.6, 14.5], [2.6, -13], [-2.6, 13]],
                  gens=[[-14, -17], [14, 17], [14.4, -11.6]], zones=[[0, -2.6, 5]], items=[[0, 2.6], [-20, 3], [20, -3], [13, -17], [-13, 17], [0, -12]])
    return L, dict(sun=(1.12, '#ffb070', 5.2, 2.2), sky=('#8fa4d8', .62), exposure=1.0,
                   env=dict(top='#5b6fae', mid='#f0a070', low='#ffce8a', fog='#e2a37c', fogNear=30, fogFar=95, sun=[-.75, .42, .5], sunColor='#ffbe85', hemi='#c9c4e0', bounce='#b07a58', name='depot'))


def canyon():
    L = Level(8); r1, r2, con = '#c4764a', '#b0643c', '#cdb58d'
    L.ground('#d9ab72'); L.perimeter('#b97a50', '#8a4e33', 3.6, '#8a5638')
    for i in range(44):  # falaises tout autour
        a = i / 44 * math.tau; k = 1 / max(abs(math.cos(a)), abs(math.sin(a))); d = 28.5 * k ** .8
        L.rock(math.cos(a) * d, math.sin(a) * d, L.rnd.uniform(3.6, 5.4), L.rnd.uniform(6, 12), L.rnd.choice([r1, r2, '#cf8a5a']), False, True, 2)
    L.block(0, 0, 7, 7, 1.2, con, '#8a4e33')
    twice(lambda s: L.stairs(s * 3.5, 0, 3, 1.2, '-x' if s > 0 else '+x', '#bfa67d'))
    twice(lambda s: L.stairs(0, s * 3.5, 3, 1.2, '-z' if s > 0 else '+z', '#bfa67d'))
    for sx in (-1, 1):  # derrick central
        for sz in (-1, 1):
            L.m.rod((sx * 2.4, sz * 2.4, 1.2), (sx * .5, sz * .5, 10), .13, '#8a3a26', 8, mat=IRON); L.solid(sx * 2.35, sz * 2.35, .4, .4, 4)
    for k in (.3, .55, .8):
        q = 2.4 - 1.9 * k; y = 1.2 + 8.8 * k
        for s in (-1, 1): L.m.rod((-q, s * q, y), (q, s * q, y), .07, '#8a3a26', 8, mat=IRON); L.m.rod((s * q, -q, y), (s * q, q, y), .07, '#8a3a26', 8, mat=IRON)
    L.m.cyl((0, 0, 5), .16, 8, '#3a3f4c', 'z', 12, mat=IRON); L.b(0, 1.2, 0, 1.1, 1.1, 1.1, '#4a5468', IRON, .08); L.solid(0, 0, 1.1, 1.1, 2.3)
    twice(lambda s: L.tank(s * 13.5, s * -13, 2.3, 4.2, '#d8d2c0', '#c4532e')); twice(lambda s: L.tank(s * 18.6, s * -15.6, 1.9, 3.2, '#cfa24a', '#8a4e33'))
    twice(lambda s: (L.rock(s * -9.5, s * -9, 2.1, 3.0, r1), L.rock(s * -12.2, s * -11, 1.5, 1.9, r2), L.rock(s * 9.5, s * -4.2, 1.5, 1.5, r2), L.rock(s * -18.4, s * 4.4, 2.2, 3.4, r1), L.rock(s * 3.4, s * -17.4, 1.7, 2.2, r1)))
    twice(lambda s: (L.block(s * -17.8, s * -16.6, 5.6, 5, 3, '#a89272', '#8a4e33'), L.b(s * -17.8, 3, s * -16.6, 6.4, .16, 5.8, '#8a5a44', IRON, .03)))
    twice(lambda s: (L.b(s * -14.98, .9, s * -16.6, .1, 1, 1.8, '#2e333d', IRON, .02), L.neon(s * -14.9, 2.2, s * -16.6, .06, .1, 1.6, '#ffc887', 30, (s * .4, 0))))
    twice(lambda s: (L.sandbags(s * 5, s * -10.6, 7), L.sandbags(s * -4.6, s * -7.2, 5, 'z'), L.sandbags(s * 14.4, s * -2, 6, 'z')))
    twice(lambda s: (L.crate(s * -12.7, s * -19.5, 1.4), L.crate(s * -7, s * -15.4, 1.3), L.crate(s * -8.4, s * -15.8, 1.0), L.crate(s * 19.6, s * -6.4, 1.5, '#8a9a5a', 0, '#4f5c33')))
    twice(lambda s: L.pipe([(s * 13.5, .5, s * -10.6), (s * 13.5, .5, s * -7), (s * 20, .5, s * -7.9), (s * 22.6, .5, s * -7.9)], .22, '#a8583a'))
    twice(lambda s: L.solid(s * 13.5, s * -8.8, .5, 3.6, .72))
    twice(lambda s: (L.door(s * 6.5, s * -22.95, 'x', '#7d6650', '#ff5a3c'), L.door(s * -22.95, s * -9.5, 'z', '#7d6650', '#ff5a3c')))
    for _ in range(26):
        x, z = L.rnd.uniform(-22, 22), L.rnd.uniform(-22, 22); L.rock(x, z, L.rnd.uniform(.12, .34), .3, r2, False, sub=1)
    for s in (-1, 1):
        for cx, cz, ch in ((-21, -3, 2.4), (10.5, -20, 2), (-1.6, -13, 1.8)): L.cactus(s * cx, s * cz, ch)
    for i in range(12):
        a = i / 12 * math.tau; L.rock(math.cos(a) * 62, math.sin(a) * 62, L.rnd.uniform(9, 15), L.rnd.uniform(16, 32), '#c98a68', False, True, 2)
    L.data.update(start=[0, 20, 0], spawns=[[6.5, -21.5], [-6.5, 21.5], [-21.5, -9.5], [21.5, 9.5], [21, -20.5], [-21, 20.5], [-10, -21.3], [10, 21.3]],
                  barrels=[[10.6, -15.6], [-10.6, 15.6], [16.6, -11.2], [-16.6, 11.2], [-13.8, -14], [13.8, 14], [6.4, -7], [-6.4, 7]],
                  gens=[[-19, -11.4], [17.6, 11.2], [18.8, -10.8]], zones=[[0, 8.6, 4.2]], items=[[0, 2.2], [-14, 0], [14, 1.8], [0, -20], [-20.6, 8], [20, -18.6]])
    return L, dict(sun=(.62, '#fff0d2', 6.2, 1.6), sky=('#9cc4e8', .85), exposure=1.0,
                   env=dict(top='#3f8fc4', mid='#a9d2dc', low='#f0dcb4', fog='#e8c79c', fogNear=34, fogFar=110, sun=[.5, .8, .35], sunColor='#fff2d8', hemi='#bfdcf0', bounce='#d09a62', name='canyon'))


def givre():
    L = Level(5); con, trim = '#8fa0b4', '#3f5068'
    L.ground('#d5e0ea'); L.perimeter('#7f90a6', '#4a5a72', 4.2, '#66778e')
    L.block(0, -1, 8, 6, 3.2, con, trim); L.m.ball((0, 1, 3.2), 2.5, '#e4ecf4', 3, (1, 1, .85), WALL)
    L.m.torus((0, 1, 3.3), 2.52, .12, '#e8863a', 'z', 28, 6, IRON)
    for s in (-1, 1):
        L.neon(s * 4.06, 1.7, -1, .08, .12, 3.6, '#4fd8ff', 60, (s * .5, 0)); L.neon(0, 1.7, -1 + s * 3.06, 4.6, .12, .08, '#4fd8ff', 60, (0, s * .5))
    twice(lambda s: (L.block(s * -11, s * -8.5, 1, 8, 2.6, con, trim), L.block(s * -7.6, s * -12, 5.8, 1, 2.6, con, trim), L.block(s * 10.5, s * -9.6, 7, 1, 2.6, con, trim)))
    twice(lambda s: (L.block(s * 18.6, s * -16.4, 7, 5.6, 1.5, con, '#e8863a'), L.stairs(s * 15.1, s * -16.4, 3, 1.5, '+x' if s > 0 else '-x', '#7f8ea2', '#e8863a'), L.crate(s * 20.4, s * -15, 1.3, '#5f7a94', 1.5, '#33475c'), L.crate(s * 18, s * -18.2, 1.1, '#5f7a94', 1.5, '#33475c')))
    twice(lambda s: L.container(s * -17.4, s * -16.8, ['#e8863a'] if s > 0 else ['#4a7aa8'], 'x')); twice(lambda s: L.container(s * -19.4, s * 1.4, ['#4a7aa8'] if s > 0 else ['#e8863a'], 'z'))
    twice(lambda s: (L.barrier(s * 7, s * -4.6, 3.4, 'z', '#a9b6c6'), L.barrier(s * -1.6, s * -8.8, 4, 'x', '#a9b6c6'), L.barrier(s * 14.2, s * -3, 4, 'x', '#a9b6c6')))
    twice(lambda s: (L.crate(s * 3.2, s * -16.8, 1.5, '#5f7a94', 0, '#33475c'), L.crate(s * 4.7, s * -17.2, 1.1, '#5f7a94', 0, '#33475c'), L.crate(s * -14, s * -6, 1.3, '#5f7a94', 0, '#33475c'), L.crate(s * -5, s * -18.6, 1.3, '#5f7a94', 0, '#33475c')))
    twice(lambda s: [L.pine(s * x, s * z, h) for x, z, h in ((21, -9.4, 4.4), (8.4, -20.8, 5), (-21.4, -12.4, 4.6), (12.6, -14.4, 3.6))])
    twice(lambda s: L.lamp(s * -8.6, s * -5.6, '#ffd7a0', 4.4, 170)); twice(lambda s: L.lamp(s * 12.4, s * -19.6, '#ffd7a0', 4.4, 170)); twice(lambda s: L.lamp(s * 16.4, s * 5.8, '#ffd7a0', 4.4, 170))
    twice(lambda s: (L.door(s * 0, s * -22.95, 'x', '#51627a', '#ff5a6c'), L.door(s * 22.95, s * -6, 'z', '#51627a', '#ff5a6c')))
    for _ in range(30):  # congères
        a = L.rnd.choice([-1, 1]); q = L.rnd.uniform(-22, 22); e = a * 22.7; r = L.rnd.uniform(.7, 1.5); x, z = (q, e) if L.rnd.random() < .5 else (e, q)
        L.m.ball((x, -z, 0), r, '#e6eef6', 3, (1.3, 1.3, .32), GROUND, .05, 1, cut=-.05)
    for i in range(60):
        a = i / 60 * math.tau; d = L.rnd.uniform(29, 42); k = 1 / max(abs(math.cos(a)), abs(math.sin(a))); L.pine(math.cos(a) * d * k ** .7, math.sin(a) * d * k ** .7, L.rnd.uniform(6, 11), True)
    for i in range(14):
        a = i / 14 * math.tau; L.rock(math.cos(a) * 72, math.sin(a) * 72, L.rnd.uniform(14, 20), L.rnd.uniform(18, 38), '#8fa6c4', False, True, 2)
    L.data.update(start=[0, 20, 0], spawns=[[0, -21.5], [0, 21.5], [21.5, -6], [-21.5, 6], [-20.6, -20.6], [20.6, 20.6], [14.6, -21.4], [-14.6, 21.4]],
                  barrels=[[-13, -13.6], [13, 13.6], [6.6, -11.6], [-6.6, 11.6], [15.4, -12.6], [-15.4, 12.6], [-19.6, -4.2], [19.6, 4.2]],
                  gens=[[-14.2, -10.6], [14.2, 10.6], [18.8, -10.4]], zones=[[0, 7.4, 4]], items=[[-8.4, -9.8], [8.4, 9.8], [21, -18.4], [-21, 18.4], [0, -14], [-14, 1.6]])
    return L, dict(sun=(.9, '#8fb0ff', 1.5, 3), sky=('#4a68b0', .5), exposure=1.0,
                   env=dict(top='#0f1c44', mid='#34558f', low='#7fa6d0', fog='#4d6d9f', fogNear=20, fogFar=90, sun=[.5, .62, -.4], sunColor='#b8ccff', hemi='#8fb0ea', bounce='#7f8fb8', name='givre', snow=True))


def tile_uv(ob):
    """UV « Tuile » : projection cubique en mètres, pour les textures de détail répétées."""
    me = ob.data
    uv = me.uv_layers.new(name='Tuile')
    for p in me.polygons:
        n = p.normal; s = TILE.get(p.material_index, 4)
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((c.y if ax == 0 else c.x) / s, (c.y if ax == 2 else c.z) / s)


def light(cfg, L):
    sc = bpy.context.scene
    elev, col, en, ang = cfg['sun']; d = cfg['env']['sun']
    v = Vector((-d[0], d[2], -d[1]))  # direction des rayons, repère Blender
    s = bpy.data.objects.new('soleil', bpy.data.lights.new('soleil', 'SUN')); s.data.energy = en; s.data.color = lin(col)[:3]; s.data.angle = math.radians(ang)
    s.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(s)
    w = bpy.data.worlds.new('ciel'); sc.world = w
    if not w.node_tree: w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = lin(cfg['sky'][0]); bg.inputs[1].default_value = cfg['sky'][1]
    for x, y, z, c, p in L.lights:
        l = bpy.data.objects.new('lampe', bpy.data.lights.new('lampe', 'POINT')); l.data.energy = p; l.data.color = lin(c)[:3]; l.data.shadow_soft_size = .25; l.location = (x, -z, y); sc.collection.objects.link(l)


def bake(ob, size, samples):
    gpu(); sc = bpy.context.scene; sc.cycles.samples = samples; sc.cycles.max_bounces = 3; sc.cycles.sample_clamp_indirect = 3
    img = bpy.data.images.new('lightmap', size, size, float_buffer=True, alpha=False)
    for m in ob.data.materials:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    r = sc.render.bake; r.use_pass_direct = r.use_pass_indirect = True; r.use_pass_color = False; r.margin = 6
    bpy.ops.object.bake(type='DIFFUSE')
    px = np.empty(size * size * 4, dtype=np.float32); img.pixels.foreach_get(px)
    return px.reshape(size, size, 4)[:, :, :3]


def save_image(rgb, path, q=88):
    h, w, _ = rgb.shape; out = bpy.data.images.new('out', w, h, alpha=False)
    a = np.ones((h, w, 4), dtype=np.float32); a[:, :, :3] = rgb
    out.pixels.foreach_set(a.ravel()); out.filepath_raw = os.path.join(ROOT, path); out.file_format = 'WEBP' if path.endswith('webp') else 'PNG'
    out.save(quality=q); print('IMAGE', path, os.path.getsize(os.path.join(ROOT, path)) // 1024, 'Ko')


def main():
    args = sys.argv[sys.argv.index('--') + 1:]; name = args[0]; fast = '--vite' in args
    reset(); L, cfg = dict(depot=depot, canyon=canyon, givre=givre)[name]()
    mats = [material(n, rough=.9) for n in ('sol', 'mur', 'fer')] + [material('neon', emit=0.0)]
    ob = L.m.obj('decor', mats=mats, weighted=False)
    me = ob.data
    # Les dessous posés au sol sont invisibles : ils gaspilleraient la lightmap
    bm = bmesh.new(); bm.from_mesh(me)
    dead = [f for f in bm.faces if f.normal.z < -.9 and max(v.co.z for v in f.verts) < .02 or max(v.co.z for v in f.verts) < -.05]
    bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(me); bm.free()
    tile_uv(ob)
    lm = me.uv_layers.new(name='Lumiere'); me.uv_layers.active = lm
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0012, scale_to_bounds=False)
    # Le sol mérite plus de détail que les petites pièces : on agrandit son îlot avant de tout ranger
    e = bmesh.from_edit_mesh(me); layer = e.loops.layers.uv['Lumiere']
    for f in e.faces:
        if f.material_index == GROUND and f.calc_area() > 100:
            for l in f.loops: l[layer].uv *= 2.1
    bmesh.update_edit_mesh(me); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=False, scale=True, margin_method='FRACTION', margin=.0009)
    bpy.ops.object.mode_set(mode='OBJECT')
    light(cfg, L)
    size = 512 if fast else 2048
    K = 2.0  # plage de luminosité encodée ; le jeu multiplie par la même valeur
    if '--geo' not in args:
        px = np.clip(bake(ob, size, 24 if fast else 220) * cfg['exposure'] / K, 0, 1)
        save_image(np.where(px <= .0031308, px * 12.92, 1.055 * px ** (1 / 2.4) - .055), f'ferraille/assets/{name}.webp')
    far = L.far.obj('horizon', mats=[material('horizon', rough=1)], weighted=False)
    print('TRIS', name, tris(ob), tris(far), 'boites', len(L.boxes))
    export(f'ferraille/assets/{name}.glb', [ob, far], uv=True, normals=False)  # éclairage déjà cuit
    L.data.update(boxes=L.boxes, half=HALF, env=cfg['env'], lightRange=K)
    json.dump(L.data, open(os.path.join(ROOT, f'ferraille/assets/{name}.json'), 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
