"""Allège un .glb : garde les vraies couleurs et compacte les données. python slim.py fichier.glb…"""
import json, struct, sys


def slim(path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); blob = d[28 + n:]
    for m in j['meshes']:
        for p in m['primitives']:
            # Blender écrit un COLOR_0 blanc factice, les vraies couleurs sont dans COLOR_1
            a = p['attributes']
            if 'COLOR_1' in a:
                a['COLOR_0'] = a.pop('COLOR_1')
    used = sorted({i for m in j['meshes'] for p in m['primitives'] for i in [*p['attributes'].values(), p['indices']]})
    remap = {a: k for k, a in enumerate(used)}
    for m in j['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: remap[v] for k, v in p['attributes'].items()}; p['indices'] = remap[p['indices']]
    j['accessors'] = [j['accessors'][a] for a in used]
    views, out = [], b''
    for a in j['accessors']:
        v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)
        a['bufferView'] = len(views); views.append({**v, 'byteOffset': len(out)}); out += blob[o:o + v['byteLength']]; out += b'\0' * (-len(out) % 4)
    j['bufferViews'] = views; j['buffers'] = [{'byteLength': len(out)}]
    s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(out)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(out), b'BIN\0') + out)


if __name__ == '__main__':
    for f in sys.argv[1:]:
        slim(f)
