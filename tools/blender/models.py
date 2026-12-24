"""Armes, ennemis et objets de Ferraille. blender -b -P tools/blender/models.py [-- apercu.png]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from kit import *

STEEL, DARK, BLACK, LIGHT = '#77808f', '#3a3f4c', '#22242d', '#c3c8cf'
SKIN, SLEEVE, GLOVE = '#33363f', '#4d6b5a', '#2b2c33'


# ---------------------------------------------------------------- Armes
def hand(m, p, side, forward=False):
    """Gant serré autour de `p`, avec l'avant-bras qui part vers le joueur."""
    x, y, z = p
    m.box((x, y, z), (.075, .085, .085), GLOVE, .018)
    for i in range(4):  # doigts repliés
        if forward:
            m.box((x - side * .042, y - .036 + i * .024, z + .02), (.026, .021, .062), GLOVE, .008)
        else:
            m.box((x - side * .012, y + .05, z + .03 - i * .022), (.07, .028, .02), GLOVE, .008)
    m.box((x + side * .035, y + .01, z + .045), (.024, .07, .028), GLOVE, .009)
    m.box((x, y - .015, z + .03), (.05, .04, .06), '#c0582f', .01)
    a = Vector((x + side * .012, y - .05, z - .015)); b = Vector((x + side * .13, y - .5, z - .19))
    m.rod(a, a.lerp(b, .22), .043, GLOVE, 12, .05)
    m.rod(a.lerp(b, .18), b, .053, SLEEVE, 12, .078)
    m.rod(a.lerp(b, .17), a.lerp(b, .23), .058, '#2c4035', 12)


def weapon(name, build):
    root = empty(name)
    m = Mesh()
    spec = build(m, root)
    m.obj(name + '_body', parent=root)
    h = Mesh(); hand(h, spec['grip'], 1); h.obj(name + '_handR', parent=root)
    h = Mesh(); hand(h, spec['fore'], -1, True); h.obj(name + '_handL', origin=spec['fore'], parent=root)
    empty(name + '_muzzle', spec['muzzle'], root)
    empty(name + '_sight', spec['sight'], root)
    bake_ao(root, .16, 36)
    return root


def grip(m, y, z, c, h=.13):
    m.prism([(y - .03, z), (y + .035, z), (y + .012, z - h), (y - .058, z - h)], .042, c, .01)
    for i in range(4):
        m.box((0, y - .016 - i * .006, z - .03 - i * .024), (.047, .05, .008), BLACK, .002, rot=(-10, 0, 0))


def trigger(m, y, z):
    m.torus((0, y, z), .03, .005, DARK, 'x', 14, 5, METAL)
    m.box((0, y - .004, z + .004), (.01, .009, .034), LIGHT, .002, rot=(12, 0, 0), mat=METAL)


def rail(m, y0, y1, z, w=.034):
    m.box((0, (y0 + y1) / 2, z), (w * .7, y1 - y0, .012), DARK, .002, mat=METAL)
    n = int((y1 - y0) / .022)
    for i in range(n):
        m.box((0, y0 + (i + .5) * (y1 - y0) / n, z + .009), (w, .012, .009), DARK, .002, mat=METAL)


def red_dot(m, y, z):
    m.box((0, y, z + .012), (.044, .07, .02), BLACK, .004, mat=METAL)
    for s in (-1, 1):
        m.box((s * .026, y + .016, z + .048), (.007, .03, .06), BLACK, .003, mat=METAL)
    m.box((0, y + .016, z + .08), (.059, .034, .008), BLACK, .003, mat=METAL)
    m.ball((0, y + .02, z + .048), .0028, '#ff4030', 1, mat=GLOW)
    return (0, y, z + .048)


def pistol(m, root):
    m.box((0, .06, .0), (.042, .2, .032), DARK, .006, mat=METAL)
    grip(m, -.012, -.01, '#8a4a2c', .125)
    trigger(m, .052, -.03)
    m.cyl((0, .185, .034), .012, .05, BLACK, 'y', 12, mat=METAL)
    m.box((.022, .045, .0), (.004, .05, .012), '#e8a13c', .001)
    s = Mesh()
    s.box((0, .06, .036), (.044, .235, .044), STEEL, .009, mat=METAL, seg=2)
    for i in range(6):
        s.box((0, -.032 + i * .011, .036), (.047, .004, .032), DARK, .001, mat=METAL)
    s.box((.013, .09, .047), (.022, .055, .024), BLACK, .003)
    s.box((0, .165, .063), (.006, .012, .012), '#ff9a3c', .001, mat=GLOW)
    for q in (-1, 1):
        s.box((q * .011, -.045, .064), (.009, .012, .013), BLACK, .001)
    s.obj('moustique_slide', parent=root)
    g = Mesh(); g.box((0, -.052, -.137), (.05, .078, .02), DARK, .005, rot=(-8, 0, 0)); g.box((0, -.03, -.075), (.028, .045, .11), STEEL, .004, rot=(-10, 0, 0), mat=METAL)
    g.obj('moustique_mag', origin=(0, -.03, -.08), parent=root)
    return dict(grip=(0, -.035, -.07), fore=(-.03, -.005, -.09), muzzle=(0, .215, .034), sight=(0, -.045, .071))


def smg(m, root):
    c = '#d99a2b'
    m.box((0, .06, .02), (.056, .3, .075), DARK, .012, mat=METAL)
    m.box((0, .06, .052), (.05, .31, .03), c, .01)
    m.box((0, .25, .018), (.05, .11, .058), BLACK, .014)
    for i in range(4):
        m.box((0, .215 + i * .023, .02), (.056, .009, .034), DARK, .003, mat=METAL)
    m.cyl((0, .345, .026), .019, .1, BLACK, 'y', 14, .004, mat=METAL)
    m.cyl((0, .4, .026), .012, .03, STEEL, 'y', 12, mat=METAL)
    grip(m, -.03, -.01, BLACK); trigger(m, .03, -.034)
    for s in (-1, 1):
        m.rod((s * .02, -.09, .035), (s * .02, -.27, .025), .007, STEEL, 8, mat=METAL)
    m.box((0, -.275, .0), (.052, .025, .12), BLACK, .01)
    m.box((.031, .08, .03), (.012, .07, .024), BLACK, .003)
    rail(m, -.06, .19, .07)
    s = red_dot(m, .03, .08)
    g = Mesh(); g.box((0, .105, -.105), (.032, .05, .2), STEEL, .006, rot=(5, 0, 0), mat=METAL); g.box((0, .113, -.205), (.038, .058, .018), c, .004, rot=(5, 0, 0))
    g.obj('abeille_mag', origin=(0, .1, -.05), parent=root)
    b = Mesh(); b.box((-.036, .13, .045), (.03, .014, .014), LIGHT, .004, mat=METAL); b.obj('abeille_slide', parent=root)
    return dict(grip=(0, -.052, -.075), fore=(-.005, .25, -.035), muzzle=(0, .42, .026), sight=s)


def rifle(m, root):
    c = '#6c7a52'
    m.prism([(-.1, -.02), (-.1, .05), (.24, .056), (.24, -.012), (.12, -.03)], .056, c, .01)
    m.box((0, .07, .044), (.05, .34, .032), DARK, .008, mat=METAL)
    m.prism([(.24, -.008), (.24, .058), (.5, .052), (.5, .008)], .054, c, .012)
    for i in range(5):
        for s in (-1, 1):
            m.box((s * .027, .28 + i * .043, .03), (.006, .026, .018), BLACK, .003)
    m.cyl((0, .59, .032), .0125, .2, DARK, 'y', 12, mat=METAL)
    m.cyl((0, .69, .032), .019, .06, BLACK, 'y', 12, .003, mat=METAL)
    m.box((0, .52, .066), (.012, .02, .04), DARK, .003, mat=METAL)
    m.cyl((0, -.14, .022), .019, .12, DARK, 'y', 12, mat=METAL)
    m.prism([(-.15, .05), (-.16, -.02), (-.27, -.078), (-.31, -.078), (-.31, .05)], .046, c, .012)
    m.box((0, -.315, -.014), (.05, .018, .13), BLACK, .006)
    grip(m, -.025, -.02, BLACK); trigger(m, .035, -.043)
    m.box((.031, .09, .025), (.006, .075, .026), BLACK, .003)
    m.box((-.03, .0, .015), (.005, .05, .02), '#e8632b', .002)
    rail(m, -.08, .42, .063)
    s = red_dot(m, .02, .075)
    g = Mesh()
    g.prism([(.075, -.02), (.135, -.02), (.15, -.1), (.175, -.19), (.112, -.2), (.09, -.11)], .034, DARK, .006, mat=METAL)
    g.obj('corsaire_mag', origin=(0, .1, -.03), parent=root)
    b = Mesh(); b.box((0, -.105, .056), (.05, .025, .013), LIGHT, .004, mat=METAL); b.obj('corsaire_slide', parent=root)
    return dict(grip=(0, -.045, -.085), fore=(-.006, .36, -.03), muzzle=(0, .73, .032), sight=s)


def shotgun(m, root):
    w = '#9a5a30'
    m.box((0, .02, .016), (.058, .24, .086), STEEL, .014, mat=METAL)
    m.cyl((0, .4, .036), .019, .54, DARK, 'y', 14, .003, mat=METAL)
    m.cyl((0, .36, -.006), .016, .46, BLACK, 'y', 12, .003, mat=METAL)
    m.cyl((0, .585, -.006), .02, .03, STEEL, 'y', 12, .004, mat=METAL)
    m.box((0, .56, .015), (.03, .025, .075), DARK, .005, mat=METAL)
    m.prism([(-.09, .05), (-.09, -.02), (-.15, -.052), (-.34, -.088), (-.36, .028), (-.17, .045)], .046, w, .014)
    m.box((0, -.362, -.03), (.05, .018, .125), BLACK, .006)
    trigger(m, .0, -.04)
    m.box((.031, .04, .024), (.006, .09, .032), BLACK, .003)
    for i in range(4):
        m.cyl((-.041, -.045 + i * .034, .024), .0125, .062, '#cf3f2e', 'z', 10, .002); m.cyl((-.041, -.045 + i * .034, -.012), .0132, .016, '#e8b64a', 'z', 10, mat=METAL)
    m.box((-.033, .006, .01), (.012, .15, .04), BLACK, .004)
    m.box((0, .655, .06), (.008, .012, .014), '#ff9a3c', .002, mat=GLOW)
    p = Mesh(); p.cyl((0, .33, -.006), .032, .17, w, 'y', 12, .008)
    for i in range(6):
        p.cyl((0, .27 + i * .024, -.006), .0345, .009, '#6d3a1e', 'y', 12)
    p.obj('tonnerre_slide', parent=root)
    return dict(grip=(0, -.105, -.045), fore=(-.004, .32, -.045), muzzle=(0, .68, .036), sight=(0, -.05, .071))


def sniper(m, root):
    c = '#3f5f78'
    m.prism([(-.14, -.03), (-.14, .042), (.26, .05), (.44, .04), (.44, .0), (.16, -.035)], .058, c, .014)
    m.cyl((0, .05, .05), .021, .32, DARK, 'y', 14, .003, mat=METAL)
    m.cyl((0, .55, .046), .0155, .72, DARK, 'y', 12, r2=.012, mat=METAL)
    m.box((0, .93, .046), (.044, .08, .032), BLACK, .008, mat=METAL)
    for i in range(2):
        m.box((0, .915 + i * .03, .046), (.05, .01, .02), STEEL, .002, mat=METAL)
    m.prism([(-.14, .042), (-.13, -.03), (-.2, -.075), (-.25, -.05), (-.37, -.09), (-.38, .05), (-.25, .062)], .05, c, .014)
    m.box((0, -.385, -.02), (.054, .02, .145), BLACK, .006)
    grip(m, -.07, -.03, BLACK, .11); trigger(m, -.005, -.052)
    m.cyl((0, .05, .118), .021, .3, BLACK, 'y', 16, mat=METAL)
    m.cyl((0, .22, .118), .034, .1, BLACK, 'y', 18, .004, r2=.034, mat=METAL); m.cyl((0, -.12, .118), .029, .08, BLACK, 'y', 18, .004, mat=METAL)
    m.cyl((0, .2705, .118), .029, .002, '#66c8ff', 'y', 18, mat=GLOW)
    m.cyl((0, .05, .148), .013, .03, STEEL, 'z', 12, .003, mat=METAL); m.cyl((.032, .05, .118), .013, .025, STEEL, 'x', 12, .003, mat=METAL)
    for y in (-.03, .13):
        m.box((0, y, .087), (.036, .03, .036), STEEL, .004, mat=METAL)
    for s in (-1, 1):
        m.rod((s * .015, .4, .0), (s * .04, .62, -.03), .007, STEEL, 8, mat=METAL)
    g = Mesh(); g.box((0, .1, -.07), (.036, .085, .09), DARK, .006, mat=METAL); g.obj('faucon_mag', origin=(0, .1, -.04), parent=root)
    b = Mesh(); b.rod((.015, -.07, .05), (.07, -.085, .03), .007, LIGHT, 8, mat=METAL); b.ball((.074, -.086, .028), .014, BLACK, 2); b.obj('faucon_slide', parent=root)
    return dict(grip=(0, -.09, -.085), fore=(-.005, .3, -.035), muzzle=(0, .98, .046), sight=(0, -.17, .118))


def launcher(m, root):
    c = '#a33d2c'
    m.cyl((0, .14, .05), .058, .74, c, 'y', 20, .006)
    for y in (-.2, .14, .46):
        m.cyl((0, y, .05), .063, .04, DARK, 'y', 20, .005, mat=METAL)
    m.cyl((0, .53, .05), .072, .06, BLACK, 'y', 20, .006, mat=METAL); m.cyl((0, .558, .05), .05, .01, '#0c0c10', 'y', 20)
    m.cyl((0, -.27, .05), .058, .1, DARK, 'y', 20, r2=.076, mat=METAL)
    m.box((0, .07, -.02), (.05, .24, .04), BLACK, .01)
    grip(m, -.0, -.03, BLACK); trigger(m, .06, -.052)
    m.box((0, .27, -.055), (.036, .044, .1), BLACK, .01)
    m.box((-.07, .1, .075), (.05, .13, .07), DARK, .01, mat=METAL); m.box((-.07, .167, .078), (.036, .004, .044), '#66ffb0', .001, mat=GLOW)
    for i in range(3):
        m.box((.0585, .28 + i * .035, .05), (.004, .016, .05), '#f2c84a', .001, rot=(25, 0, 0))
    m.box((0, .02, .118), (.012, .06, .02), DARK, .003, mat=METAL)
    m.box((0, .035, .14), (.03, .008, .035), BLACK, .002); m.ball((0, .029, .14), .003, '#ff4030', 1, mat=GLOW)
    g = Mesh(); g.cyl((0, .52, .05), .04, .1, '#d8d2bf', 'y', 16); g.cyl((0, .6, .05), .04, .08, '#e8632b', 'y', 16, r2=.008); g.obj('marteau_mag', origin=(0, .5, .05), parent=root)
    return dict(grip=(0, -.02, -.085), fore=(-.004, .27, -.08), muzzle=(0, .62, .05), sight=(0, -.02, .178))


# ---------------------------------------------------------------- Ennemis (avant = +Y Blender)
def rivets(m, pts, r=.014):
    for p in pts:
        m.ball(p, r, LIGHT, 1, mat=METAL)


def biped(name, c, acc, eye, H=1.0, heavy=False):
    """Robot à deux jambes ; H = échelle, heavy = blindage et mitrailleuse rotative."""
    k = lambda *v: tuple(a * H for a in v)
    w = 1.35 if heavy else 1
    root = empty(name)
    b = Mesh()
    b.box(k(0, 0, 1.2), k(.5 * w, .34 * w, .42), c, .05 * H, taper=(1.18, 1.1), seg=2)
    b.box(k(0, .165 * w, 1.24), k(.34 * w, .07, .25), acc, .025 * H)
    b.box(k(0, .205 * w, 1.24), k(.12, .02, .12), eye, .01 * H, mat=GLOW)
    b.box(k(0, 0, .93), k(.3 * w, .22 * w, .16), DARK, .03 * H, mat=METAL)
    b.cyl(k(0, 0, 1.02), .12 * H, .1 * H, BLACK, 'z', 14)
    b.box(k(0, -.21 * w, 1.24), k(.32 * w, .14, .32), DARK, .03 * H, mat=METAL)
    for s in (-1, 1):
        b.cyl(k(s * .09 * w, -.25 * w, 1.46), .032 * H, .2 * H, STEEL, 'z', 10, .006 * H, mat=METAL)
        b.box(k(s * .33 * w, 0, 1.37), k(.2, .28 * w, .15), acc, .035 * H, rot=(0, s * 14, 0), seg=2)
        rivets(b, [k(s * .2 * w, .185 * w, 1.36), k(s * .2 * w, .185 * w, 1.13)], .013 * H)
    for i in range(3):
        b.box(k(0, -.285 * w, 1.15 + i * .07), k(.2 * w, .02, .03), BLACK, .005 * H)
    if heavy:
        for s in (-1, 1):
            b.box(k(s * .47, .02, 1.42), k(.3, .42, .24), c, .05 * H, rot=(0, s * 16, 0), seg=2)
            b.box(k(s * .47, .02, 1.56), k(.2, .3, .04), '#f2c84a', .012 * H, rot=(0, s * 16, 0))
    body = b.obj(name + '_body', origin=k(0, 0, .98), parent=root)

    h = Mesh(); z = 1.55
    h.cyl(k(0, 0, z - .06), .07 * H, .1 * H, BLACK, 'z', 12)
    h.box(k(0, .02, z + .09), k(.27, .28, .21), c, .045 * H, taper=(.86, .86), seg=2)
    h.box(k(0, .155, z + .1), k(.22, .03, .085), BLACK, .012 * H)
    h.box(k(0, .172, z + .1), k(.18, .012, .04), eye, .006 * H, mat=GLOW)
    h.box(k(0, .13, z + .01), k(.15, .06, .045), DARK, .01 * H, mat=METAL)
    for s in (-1, 1):
        h.cyl(k(s * .145, 0, z + .1), .05 * H, .035 * H, acc, 'x', 12, .008 * H)
    h.rod(k(.1, -.08, z + .18), k(.13, -.12, z + .38), .008 * H, DARK, 6); h.ball(k(.13, -.12, z + .39), .018 * H, eye, 1, mat=GLOW)
    h.obj(name + '_head', origin=k(0, 0, z - .06), parent=body)

    for s, side in ((-1, 'L'), (1, 'R')):
        X = .4 * w if not heavy else .52
        a = Mesh()
        a.ball(k(s * X, 0, 1.33), .085 * H, STEEL, 2, mat=METAL)
        a.rod(k(s * X, 0, 1.3), k(s * (X + .03), .02, 1.07), .048 * H, DARK, 10, mat=METAL)
        a.ball(k(s * (X + .03), .02, 1.05), .064 * H, STEEL, 2, mat=METAL)
        if side == 'R' or heavy:
            a.box(k(s * (X + .03), .2, 1.05), k(.15 * w, .34, .15 * w), c, .03 * H)
            if heavy:
                a.cyl(k(s * (X + .03), .42, 1.05), .085 * H, .08 * H, BLACK, 'y', 14, mat=METAL)
                for i in range(6):
                    q = i / 6 * math.tau
                    a.cyl(k(s * (X + .03) + .048 * math.cos(q), .58, 1.05 + .048 * math.sin(q)), .018 * H, .32 * H, STEEL, 'y', 8, mat=METAL)
                a.cyl(k(s * (X + .03), .7, 1.05), .08 * H, .03 * H, BLACK, 'y', 14, mat=METAL)
            else:
                a.cyl(k(s * (X + .03), .46, 1.05), .034 * H, .24 * H, BLACK, 'y', 10, .004 * H, mat=METAL)
                a.cyl(k(s * (X + .03), .585, 1.05), .022 * H, .01 * H, eye, 'y', 10, mat=GLOW)
                a.box(k(s * (X + .03), .17, 1.145), k(.05, .18, .04), acc, .01 * H)
        else:
            a.box(k(s * (X + .03), .15, 1.05), k(.12, .24, .12), c, .03 * H)
            for f in (-1, 0, 1):
                a.box(k(s * (X + .03) + f * .036, .31, 1.05), k(.022, .11, .04), STEEL, .006 * H, rot=(-10, 0, 0), mat=METAL)
        a.obj(f'{name}_arm{side}', origin=k(s * X, 0, 1.33), parent=body)
        l = Mesh(); x = s * .14 * w
        l.ball(k(x, 0, .88), .08 * H, STEEL, 2, mat=METAL)
        l.box(k(x, .01, .7), k(.13 * w, .16 * w, .3), c, .03 * H, taper=(1.12, 1.12))
        leg = l.obj(f'{name}_leg{side}', origin=k(x, 0, .88), parent=root)
        n = Mesh()
        n.cyl(k(x, 0, .5), .062 * H, .17 * w * H, STEEL, 'x', 12, .008 * H, mat=METAL)
        n.box(k(x, -.01, .3), k(.11 * w, .13 * w, .33), DARK, .025 * H, taper=(1.2, 1.2), mat=METAL)
        n.box(k(x, .07 * w, .31), k(.09 * w, .03, .24), acc, .012 * H)
        n.box(k(x, .05, .055), k(.16 * w, .32 * w, .11), c, .03 * H, taper=(.8, .8))
        n.box(k(x, .17 * w, .035), k(.165 * w, .1, .07), BLACK, .015 * H)
        n.obj(f'{name}_knee{side}', origin=k(x, 0, .5), parent=leg)
    return root


def spider():
    root = empty('punaise')
    b = Mesh()
    b.ball((0, 0, .36), .25, '#c9462f', 2, (1, 1.12, .72)); b.ball((0, 0, .32), .23, DARK, 2, (1, 1.1, .7), METAL)
    b.torus((0, 0, .35), .262, .028, BLACK, 'z', 20, 6)
    b.ball((0, .21, .42), .085, BLACK, 2); b.ball((0, .245, .435), .06, '#ffd23c', 2, mat=GLOW)
    for s in (-1, 1):
        b.ball((s * .13, .2, .4), .035, '#ffd23c', 1, mat=GLOW)
        b.rod((s * .05, .24, .29), (s * .08, .38, .24), .018, LIGHT, 8, .003, METAL)
    b.cyl((0, -.05, .55), .07, .09, '#f2c84a', 'z', 12, .012); b.cyl((0, -.05, .605), .035, .03, '#ff4030', 'z', 10, mat=GLOW)
    for i in range(3):
        b.box((0, -.12 - i * .06, .5 - i * .05), (.2 - i * .03, .025, .03), BLACK, .006, rot=(28 + i * 12, 0, 0))
    body = b.obj('punaise_body', origin=(0, 0, .36), parent=root)
    for i, (sx, y, a) in enumerate([(-1, .15, .45), (1, .15, .45), (-1, -.15, -.45), (1, -.15, -.45)]):
        l = Mesh(); p = Vector((sx * .2, y, .36)); kn = Vector((sx * .5, y + a * .5, .58)); f = Vector((sx * .64, y + a * .95, 0))
        l.ball(p, .055, STEEL, 2, mat=METAL); l.rod(p, kn, .034, '#c9462f', 8, .027); l.ball(kn, .045, STEEL, 2, mat=METAL); l.rod(kn, f, .034, DARK, 8, .006, METAL)
        l.obj(f'punaise_leg{i}', origin=p, parent=root)
    return root


def drone():
    root = empty('frelon'); b = Mesh()
    b.ball((0, 0, 0), .24, '#e0a030', 2, (1, 1.25, .72)); b.box((0, -.02, .12), (.2, .34, .08), DARK, .03, mat=METAL)
    b.ball((0, .26, -.01), .1, BLACK, 2); b.ball((0, .31, -.005), .068, '#ff4a34', 2, mat=GLOW)
    b.box((0, -.32, .03), (.05, .24, .05), DARK, .012, mat=METAL); b.box((0, -.44, .11), (.02, .12, .2), '#e0a030', .006, rot=(-18, 0, 0))
    b.cyl((0, .16, -.2), .035, .32, BLACK, 'y', 10, .004, mat=METAL); b.box((0, .04, -.17), (.09, .16, .09), STEEL, .015, mat=METAL)
    for i in range(3):
        b.box((0, -.1 + i * .07, .035), (.485 - abs(i - 1) * .03, .025, .1), BLACK, .008)
    for s in (-1, 1):
        b.rod((s * .15, 0, .05), (s * .5, 0, .12), .028, STEEL, 8, mat=METAL); b.torus((s * .5, 0, .12), .21, .022, DARK, 'z', 22, 6, METAL)
        b.cyl((s * .5, 0, .1), .04, .09, BLACK, 'z', 10)
    body = b.obj('frelon_body', parent=root)
    for s, n in ((-1, 'L'), (1, 'R')):
        r = Mesh()
        for a in range(3):
            q = a / 3 * math.tau
            r.box((s * .5 + math.cos(q) * .1, math.sin(q) * .1, .16), (.18, .035, .008), LIGHT, .002, rot=(12, 0, math.degrees(q)))
        r.obj('frelon_rotor' + n, origin=(s * .5, 0, .16), parent=body)
    return root


def watcher():
    root = empty('veilleur'); b = Mesh(); c = '#7a5fa8'
    b.cyl((0, 0, 1.3), .1, .5, DARK, 'z', 12, .01, mat=METAL); b.cyl((0, 0, 1.12), .17, .12, c, 'z', 16, .02)
    b.cyl((0, 0, 1.36), .125, .1, c, 'z', 14, .02)
    body = b.obj('veilleur_body', origin=(0, 0, 1.1), parent=root)
    h = Mesh()
    h.box((0, -.04, 1.72), (.24, .4, .22), c, .045, seg=2); h.box((0, -.05, 1.85), (.16, .3, .05), LIGHT, .015)
    h.cyl((0, .2, 1.72), .085, .16, BLACK, 'y', 16, .01, mat=METAL); h.cyl((0, .283, 1.72), .062, .012, '#ff3b6b', 'y', 16, mat=GLOW)
    h.cyl((.19, .3, 1.68), .032, .95, DARK, 'y', 12, .004, mat=METAL); h.box((.17, -.02, 1.68), (.1, .26, .12), STEEL, .02, mat=METAL); h.box((.19, .78, 1.68), (.08, .09, .08), BLACK, .012)
    h.box((-.17, -.03, 1.72), (.07, .2, .14), DARK, .02, mat=METAL); h.cyl((0, 0, 1.58), .06, .1, BLACK, 'z', 10)
    h.obj('veilleur_head', origin=(0, 0, 1.6), parent=body)
    for i in range(3):
        q = i / 3 * math.tau + math.pi / 2; d = Vector((math.cos(q), math.sin(q), 0)); l = Mesh()
        p = d * .14 + Vector((0, 0, 1.1)); kn = d * .5 + Vector((0, 0, .85)); f = d * .62
        l.ball(p, .06, STEEL, 2, mat=METAL); l.rod(p, kn, .038, c, 8); l.ball(kn, .055, STEEL, 2, mat=METAL); l.rod(kn, f, .042, DARK, 8, .016, METAL); l.cyl(f + Vector((0, 0, .02)), .07, .04, BLACK, 'z', 10, .008)
        l.obj(f'veilleur_leg{i}', origin=p, parent=root)
    return root


def boss():
    root = biped('colosse', '#5b5f6e', '#c9462f', '#ffb52e', 2.3, True)
    body = next(o for o in tree(root) if o.name == 'colosse_body')
    p = Mesh()
    for s in (-1, 1):
        p.box((s * .72, -.38, 3.95), (.62, .75, .5), '#c9462f', .06, seg=2)
        for i in range(3):
            for j in range(2):
                p.cyl((s * .72 - .18 + i * .18, .0, 3.84 + j * .2), .07, .1, BLACK, 'y', 12, .008); p.cyl((s * .72 - .18 + i * .18, .03, 3.84 + j * .2), .04, .08, '#ffb52e', 'y', 10, r2=.01, mat=GLOW)
        p.rod((s * .55, -.4, 3.4), (s * .7, -.38, 3.8), .1, STEEL, 10, mat=METAL)
    p.cyl((0, .56, 2.85), .24, .12, BLACK, 'y', 20, .02, mat=METAL); p.cyl((0, .63, 2.85), .18, .03, '#ffb52e', 'y', 20, mat=GLOW)
    p.obj('colosse_pods', origin=(0, 0, 2.25), parent=body)
    return root


# ---------------------------------------------------------------- Objets dynamiques
def prop(name, build, dist=.4):
    root = empty(name); m = Mesh(); build(m); m.obj(name + '_m', parent=root); bake_ao(root, dist, 32, ground=True); return root


def barrel(m):
    m.cyl((0, 0, .5), .32, 1, '#c9402c', 'z', 18, .02)
    for z in (.05, .35, .66, .95):
        m.cyl((0, 0, z), .338, .045, '#8e2a1e', 'z', 18, .01)
    m.cyl((0, 0, .505), .3245, .17, '#f2c84a', 'z', 18); m.cyl((.12, .1, 1.01), .05, .03, DARK, 'z', 10, mat=METAL)
    m.prism([(-.07, .44), (.07, .44), (0, .57)], .66, BLACK, 0)


def medkit(m):
    m.box((0, 0, .17), (.46, .3, .3), '#f0ece2', .04, seg=2); m.box((0, 0, .17), (.47, .31, .03), DARK, .004)
    for s in (-1, 1):
        m.box((0, s * .153, .19), (.17, .01, .055), '#2fc26a', .002, mat=GLOW); m.box((0, s * .153, .19), (.055, .011, .17), '#2fc26a', .002, mat=GLOW)
    m.box((0, 0, .345), (.17, .035, .035), DARK, .01)


def ammo(m):
    m.box((0, 0, .14), (.46, .28, .26), '#5f6b45', .025); m.box((0, 0, .28), (.48, .3, .05), '#4a5436', .015); m.box((0, .145, .15), (.24, .01, .09), '#f2c84a', .002, mat=GLOW)
    for i in range(5):
        m.cyl((-.15 + i * .075, 0, .34), .024, .1, '#e8b64a', 'z', 10, .003, mat=METAL); m.cyl((-.15 + i * .075, 0, .41), .024, .05, '#c8693a', 'z', 10, r2=.006, mat=METAL)


def generator(m):
    m.box((0, 0, .12), (1.5, 1.5, .24), DARK, .05, mat=METAL); m.cyl((0, 0, 1.1), .5, 1.7, '#4a5468', 'z', 20, .05)
    for z in (.5, 1.1, 1.7):
        m.cyl((0, 0, z), .56, .16, '#d99a2b', 'z', 20, .03)
    for z in (.8, 1.4):
        m.cyl((0, 0, z), .52, .3, '#ff5a3c', 'z', 20, mat=GLOW)
    for q in range(4):
        a = q * math.pi / 2 + math.pi / 4; m.box((math.cos(a) * .6, math.sin(a) * .6, .95), (.12, .12, 1.6), STEEL, .02, rot=(0, 0, 45), mat=METAL)
    m.cyl((0, 0, 2.05), .3, .24, DARK, 'z', 16, .03, mat=METAL); m.rod((0, 0, 2.1), (0, 0, 2.7), .03, STEEL, 8, mat=METAL); m.ball((0, 0, 2.72), .07, '#ff5a3c', 2, mat=GLOW)


def grenade(m):
    m.ball((0, 0, 0), .055, '#55693f', 2, (1, 1, 1.2)); m.cyl((0, 0, .07), .022, .035, STEEL, 'z', 10, mat=METAL); m.box((.02, 0, .06), (.012, .02, .07), LIGHT, .002, mat=METAL); m.cyl((0, 0, 0), .057, .014, '#ff9a3c', 'z', 14, mat=GLOW)


def rocket(m):
    m.cyl((0, 0, 0), .04, .24, '#d8d2bf', 'y', 12, .003); m.cyl((0, .16, 0), .04, .09, '#e8632b', 'y', 12, r2=.006)
    for q in range(4):
        m.box((math.cos(q * math.pi / 2) * .05, -.1, math.sin(q * math.pi / 2) * .05), (.06, .07, .006), DARK, .001, rot=(0, -q * 90, 0))


WEAPONS = [('moustique', pistol), ('abeille', smg), ('corsaire', rifle), ('tonnerre', shotgun), ('faucon', sniper), ('marteau', launcher)]
ENEMIES = [lambda: biped('rodeur', '#d8cdb4', '#cf5a34', '#ff4030'), spider, drone, lambda: biped('blinde', '#59708a', '#d99a2b', '#ff4030', 1.22, True), watcher, boss]
PROPS = [('baril', barrel), ('soin', medkit), ('munitions', ammo), ('generateur', generator), ('grenade', grenade), ('roquette', rocket)]


def build():
    w = [weapon(n, f) for n, f in WEAPONS]
    e = []
    for f in ENEMIES:
        r = f(); bake_ao(r, 1.0 if r.name == 'colosse' else .45, 32); e.append(r)
    p = [prop(n, f, .12 if n in ('grenade', 'roquette') else .5) for n, f in PROPS]
    return w, e, p


def preview(path, groups):
    """Planche de contrôle rendue avec Eevee."""
    sc = bpy.context.scene
    w, e, p = groups
    for i, r in enumerate(w):
        r.location = ((i % 3) * 1.5 - 1.5, 0, 2.2 - (i // 3) * .75 + 3.4); r.rotation_euler = (0, 0, -math.pi / 2); r.scale = (1.25,) * 3
    x = -3.4
    for r in e:
        r.location = (x + (1.2 if r.name == 'colosse' else 0), 0, 1.4 if r.name == 'frelon' else 0); r.rotation_euler = (0, 0, math.pi - .5); x += 1.25
        if r.name == 'colosse': r.scale = (.62,) * 3
    for i, r in enumerate(p):
        r.location = (-3 + i * .95, -2.4, 0 if i < 4 else .3); r.rotation_euler = (0, 0, 2.6)
        if i >= 4: r.scale = (3,) * 3
        if i == 3: r.scale = (.45,) * 3
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (0, -13, 4.4); cam.rotation_euler = (math.radians(82), 0, 0); cam.data.lens = 50
    for rot, en, col in (((.7, .3, .5), 3.2, (1, .93, .82)), ((1.1, 0, -2.2), 1.2, (.6, .75, 1))):
        l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = en; l.data.color = col; l.rotation_euler = rot; sc.collection.objects.link(l)
    wd = bpy.data.worlds.new('w'); sc.world = wd
    if not wd.node_tree: wd.use_nodes = True
    wd.node_tree.nodes['Background'].inputs[0].default_value = (.32, .36, .45, 1)
    sc.render.engine = next(e for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT') if e in {i.identifier for i in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items} or e == 'BLENDER_EEVEE')
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x, sc.render.resolution_y = 1500, 1100; sc.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    reset()
    g = build()
    for r in sum(g, []):
        print('TRIS', r.name, tris(r))
    export('ferraille/assets/armes.glb', g[0]); export('ferraille/assets/ennemis.glb', g[1]); export('ferraille/assets/objets.glb', g[2])
    if '--' in sys.argv:
        preview(sys.argv[sys.argv.index('--') + 1], g)
