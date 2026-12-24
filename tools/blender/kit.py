"""Boîte à outils de modélisation : pièces biseautées, couleurs par sommet, occlusion, export glTF."""
import bpy, bmesh, math, random, os
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MATTE, METAL, GLOW = 0, 1, 2


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def lin(hexa):
    """Couleur hexadécimale sRGB vers RGBA linéaire."""
    h = hexa.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in c) + (1.0,)


def material(name, color=(1, 1, 1, 1), metallic=0.0, rough=.6, emit=0.0, vertex=True):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = rough
    p.inputs['Base Color'].default_value = color
    if vertex:
        a = nt.nodes.new('ShaderNodeVertexColor')
        a.layer_name = 'Color'
        nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
        if emit:
            nt.links.new(a.outputs['Color'], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = emit
    return m


def std_materials():
    return [material('matte', rough=.62), material('metal', metallic=.75, rough=.38), material('glow', emit=4.0)]


class Mesh:
    """Accumule des primitives dans un seul maillage. Repère Blender : +Y avant, +Z haut."""

    def __init__(self):
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new('Color')

    def _add(self, tmp, color, mat, matrix):
        c = lin(color) if isinstance(color, str) else color
        tmp.transform(matrix)
        if matrix.determinant() < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        vm = {v: self.bm.verts.new(v.co) for v in tmp.verts}
        for f in tmp.faces:
            try:
                nf = self.bm.faces.new([vm[v] for v in f.verts])
            except ValueError:
                continue
            nf.material_index = mat
            nf.smooth = True
            for l in nf.loops:
                l[self.col] = c
        tmp.free()
        return self

    @staticmethod
    def _mat(pos, rot):
        return Matrix.Translation(Vector(pos)) @ Euler([math.radians(a) for a in rot], 'XYZ').to_matrix().to_4x4()

    @staticmethod
    def _bevel(tmp, w, seg):
        if w > 0:
            edges = [e for e in tmp.edges if e.is_manifold and e.calc_face_angle(0) > .5]
            bmesh.ops.bevel(tmp, geom=edges, offset=w, segments=seg, affect='EDGES', profile=.6, clamp_overlap=True)

    def box(self, pos, size, color, bevel=.01, rot=(0, 0, 0), mat=MATTE, seg=1, taper=None):
        """`taper` = (sx, sy) : échelle de la face supérieure."""
        t = bmesh.new()
        bmesh.ops.create_cube(t, size=1)
        for v in t.verts:
            if taper and v.co.z > 0:
                v.co.x *= taper[0]; v.co.y *= taper[1]
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        self._bevel(t, min(bevel, min(size) * .45), seg)
        return self._add(t, color, mat, self._mat(pos, rot))

    def cyl(self, pos, r, length, color, axis='z', seg=14, bevel=0, r2=None, mat=MATTE, rot=(0, 0, 0)):
        t = bmesh.new()
        bmesh.ops.create_cone(t, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else max(r2, .0005), depth=length)
        self._bevel(t, bevel, 1)
        pre = {'z': Matrix(), 'y': Matrix.Rotation(-math.pi / 2, 4, 'X'), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y')}[axis]
        return self._add(t, color, mat, self._mat(pos, rot) @ pre)

    def rod(self, a, b, r, color, seg=8, r2=None, mat=MATTE):
        a, b = Vector(a), Vector(b)
        t = bmesh.new()
        bmesh.ops.create_cone(t, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=(b - a).length)
        q = (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        return self._add(t, color, mat, Matrix.Translation((a + b) / 2) @ q)

    def ball(self, pos, r, color, sub=2, scale=(1, 1, 1), mat=MATTE, noise=0, seed=0, rot=(0, 0, 0), cut=None):
        t = bmesh.new()
        bmesh.ops.create_icosphere(t, subdivisions=sub, radius=r)
        rnd = random.Random(seed)
        for v in t.verts:
            k = 1 + (rnd.random() - .5) * noise
            v.co = Vector((v.co.x * scale[0] * k, v.co.y * scale[1] * k, v.co.z * scale[2] * k))
            if cut is not None and v.co.z < cut:
                v.co.z = cut
        return self._add(t, color, mat, self._mat(pos, rot))

    def prism(self, pts, width, color, bevel=.006, mat=MATTE, pos=(0, 0, 0), rot=(0, 0, 0)):
        """Extrude un profil (y, z) sur l'axe X, centré."""
        t = bmesh.new()
        vs = [t.verts.new((-width / 2, y, z)) for y, z in pts]
        f = t.faces.new(vs)
        r = bmesh.ops.extrude_face_region(t, geom=[f])
        for v in r['geom']:
            if isinstance(v, bmesh.types.BMVert):
                v.co.x = width / 2
        bmesh.ops.recalc_face_normals(t, faces=t.faces[:])
        self._bevel(t, bevel, 1)
        return self._add(t, color, mat, self._mat(pos, rot))

    def torus(self, pos, R, r, color, axis='z', seg=20, ring=6, mat=MATTE):
        t = bmesh.new()
        grid = [[t.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
                 for b in [j / ring * math.tau for j in range(ring)]] for a in [i / seg * math.tau for i in range(seg)]]
        for i in range(seg):
            for j in range(ring):
                t.faces.new([grid[i][j], grid[(i + 1) % seg][j], grid[(i + 1) % seg][(j + 1) % ring], grid[i][(j + 1) % ring]])
        pre = {'z': Matrix(), 'y': Matrix.Rotation(-math.pi / 2, 4, 'X'), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y')}[axis]
        return self._add(t, color, mat, self._mat(pos, (0, 0, 0)) @ pre)

    def obj(self, name, origin=(0, 0, 0), parent=None, mats=None, weighted=True):
        """Crée l'objet. `origin` (repère monde) devient le pivot d'animation."""
        o = Vector(origin)
        self.bm.transform(Matrix.Translation(-o))
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me); self.bm.free()
        for m in mats or std_materials():
            me.materials.append(m)
        me.color_attributes.active_color = me.color_attributes['Color']
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        if parent:
            ob.parent = parent
            ob.location = o - parent.matrix_world.translation
        else:
            ob.location = o
        bpy.context.view_layer.update()
        if weighted:
            mod = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); mod.weight = 100
        return ob


def empty(name, pos=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = Vector(pos) - (parent.matrix_world.translation if parent else Vector())
    ob.parent = parent
    bpy.context.view_layer.update()
    return ob


def tree(ob):
    yield ob
    for c in ob.children:
        yield from tree(c)


def bake_ao(root, dist, rays=40, low=.38, ground=False):
    """Occlusion par lancer de rayons, multipliée dans les couleurs de sommets."""
    obs = [o for o in tree(root) if o.type == 'MESH']
    verts, polys = [], []
    for o in obs:
        base = len(verts)
        verts += [o.matrix_world @ v.co for v in o.data.vertices]
        polys += [[base + i for i in p.vertices] for p in o.data.polygons]
    if ground:
        b = len(verts); s = 9
        verts += [Vector((-s, -s, 0)), Vector((s, -s, 0)), Vector((s, s, 0)), Vector((-s, s, 0))]
        polys.append([b, b + 1, b + 2, b + 3])
    bvh = BVHTree.FromPolygons(verts, polys)
    dirs = []
    for i in range(rays):
        z = 1 - (i + .5) / rays; a = i * 2.39996; r = math.sqrt(1 - z * z)
        dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    for o in obs:
        me = o.data; rot = o.matrix_world.to_3x3()
        ao = []
        for v in me.vertices:
            n = (rot @ v.normal).normalized(); q = n.to_track_quat('Z', 'Y'); p = o.matrix_world @ v.co + n * dist * .02
            hit = 0
            for d in dirs:
                h = bvh.ray_cast(p, q @ d, dist)
                if h[0] is not None:
                    hit += (1 - h[3] / dist) * d.z * 2
            ao.append(max(0, 1 - hit / rays))
        col = me.color_attributes['Color'].data
        for poly in me.polygons:
            if poly.material_index == GLOW:
                continue
            for li in poly.loop_indices:
                k = low + (1 - low) * ao[me.loops[li].vertex_index]
                c = col[li].color
                col[li].color = (c[0] * k, c[1] * k, c[2] * k, 1)


def export(path, roots, uv=False, normals=True):
    bpy.ops.object.select_all(action='DESELECT')
    for r in roots:
        for o in tree(r):
            o.select_set(True)
    path = os.path.join(ROOT, path)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_vertex_color='MATERIAL', export_all_vertex_colors=True, export_texcoords=uv, export_normals=normals,
                              export_materials='EXPORT', export_animations=False, export_image_format='NONE')
    from slim import slim; slim(path)
    print('EXPORT', path, os.path.getsize(path) // 1024, 'Ko')


def tris(root):
    return sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in tree(root) if o.type == 'MESH')


def gpu():
    """Active le GPU pour Cycles s'il existe, sinon reste sur le processeur."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    try:
        p = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA'):
            p.compute_device_type = kind
            p.get_devices()
            use = [d for d in p.devices if d.type == kind]
            if use:
                for d in p.devices:
                    d.use = d.type == kind
                sc.cycles.device = 'GPU'
                print('GPU', kind, use[0].name)
                return
    except Exception as e:
        print('CPU', e)
