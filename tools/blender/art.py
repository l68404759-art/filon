"""Images du hub : icône Arcado et affiche de Ferraille. blender -b -P art.py -- <icone|affiche>"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import models


def scene(w, h, samples=160, view='AgX'):
    gpu(); sc = bpy.context.scene
    sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.view_settings.view_transform = view
    return sc


def cam(loc, target, lens):
    c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.scene.collection.objects.link(c); bpy.context.scene.camera = c
    c.location = loc; c.data.lens = lens; c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return c


def area(loc, target, size, power, color):
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA')); l.data.size = size; l.data.energy = power; l.data.color = lin(color)[:3]
    l.location = loc; l.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(l)


def world(color, k):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w
    if not w.node_tree: w.use_nodes = True
    b = w.node_tree.nodes['Background']; b.inputs[0].default_value = lin(color); b.inputs[1].default_value = k


def icone():
    """Un joystick d'arcade sur fond turquoise."""
    sc = scene(1024, 1024, 200, 'Standard')
    g = material('brillant', rough=.12); sat = material('satin', rough=.4)
    for m, coat in ((g, 1), (sat, .3)):
        next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Coat Weight'].default_value = coat
    M = [sat, material('metal', metallic=.9, rough=.22), g]
    b = Mesh()
    b.box((0, 0, -.55), (300, 300, .2), '#1fb8ab', 0)
    b.box((0, 0, .0), (3.3, 3.3, .9), '#ffcf4a', .42, seg=6)
    b.cyl((0, 0, .5), 1.02, .2, '#23304f', 'z', 64, .07); b.torus((0, 0, .58), .86, .1, '#3a4b76', 'z', 64, 14)
    b.ball((0, 0, .55), .55, '#23304f', 4, (1, 1, .6))
    b.rod((0, 0, .5), (.28, .22, 2.05), .17, '#d5dbe6', 32, mat=METAL)
    b.ball((.33, .26, 2.42), .78, '#f2453d', 5, mat=2)
    b.cyl((-1.12, -1.12, .5), .3, .22, '#ffffff', 'z', 40, .07, mat=2); b.cyl((1.12, -1.12, .5), .3, .22, '#2fc3b5', 'z', 40, .07, mat=2)
    b.obj('stick', mats=M)
    world('#8fdcd6', .75)
    area((-4, -4, 7), (0, 0, 1), 3, 620, '#fff3dc'); area((5, 2, 4), (0, 0, 1.4), 3, 170, '#ffd0e0'); area((0, 6, 3), (0, 0, 2), 4, 150, '#c8fff6')
    cam((-2.6, -7.6, 7.6), (.08, .1, .86), 71)
    for px in (180, 192, 512):
        sc.render.resolution_x = sc.render.resolution_y = px
        sc.render.filepath = os.path.join(ROOT, f'icons/icon-{px}.png'); bpy.ops.render.render(write_still=True)


def affiche():
    """Rôdeur en gros plan, Colosse en contre-jour."""
    sc = scene(1200, 1200, 128)
    r = models.biped('rodeur', '#d8cdb4', '#cf5a34', '#ff4030'); bake_ao(r, .45, 24)
    c = models.boss(); bake_ao(c, 1, 24)
    s = models.spider(); bake_ao(s, .45, 24)
    d = models.drone()
    byname = {o.name: o for o in bpy.data.objects}
    r.location = (-.42, 0, 0); r.rotation_euler = (0, 0, math.pi - .42)
    byname['rodeur_armR'].rotation_euler = (.5, 0, .1); byname['rodeur_head'].rotation_euler = (0, 0, .2); byname['rodeur_legL'].rotation_euler = (.3, 0, 0)
    c.location = (2.3, 6.4, -.3); c.rotation_euler = (0, 0, math.pi + .28); byname['colosse_armL'].rotation_euler = (.5, 0, 0)
    s.location = (.95, -.15, 0); s.rotation_euler = (0, 0, math.pi + .5)
    d.location = (-1.55, 2.2, 2.35); d.rotation_euler = (.12, .15, math.pi - .2)
    g = Mesh(); g.box((0, 10, -.1), (80, 60, .2), '#7d5747', 0)
    for i in range(16):
        g.box((-14 + i * 2.1, 17 + (i * 7 % 5), 2), (1.9, 2, 3 + (i * 37 % 70) / 12), '#6a3b3c', .02, rot=(0, 0, i * 9))
    for i in range(24):
        g.ball(((i * 1.7) % 8 - 4, (i * 2.3) % 7 - 1.5, .02), .05 + (i % 5) * .025, '#5b3f38', 1, noise=.3, seed=i)
    g.obj('sol')
    world('#f0703a', .75)
    area((5, 11, 6), (0, 0, 1.4), 5, 3600, '#ff9a4a'); area((-4, -3.5, 3.6), (-.3, 0, 1.2), 2.4, 260, '#ffe9cc'); area((-5, 5, 5), (0, 1, 1), 3, 700, '#4fb4d8')
    k = cam((.12, -4.3, .95), (.12, 0, 1.24), 42); k.data.dof.use_dof = True; k.data.dof.focus_distance = 4.3; k.data.dof.aperture_fstop = 1.6
    sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 84
    sc.render.filepath = os.path.join(ROOT, 'assets/ferraille.webp'); bpy.ops.render.render(write_still=True)


reset(); dict(icone=icone, affiche=affiche)[sys.argv[-1]]()
