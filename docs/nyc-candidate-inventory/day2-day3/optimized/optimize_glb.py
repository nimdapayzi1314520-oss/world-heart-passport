#!/usr/bin/env python3
"""Merge static meshes by material + optional x pre-mirror for Babylon left-handed runtime. CANDIDATE."""
import json, struct, pathlib, hashlib, copy, collections, sys

SRC = pathlib.Path.home()/"workspace/world-heart-passport/day2-day3-candidate/pkg/scenes"
OUT = pathlib.Path.home()/"workspace/world-heart-passport/day2-day3-optimized/pkg/scenes"

def read_glb(p):
    d=p.read_bytes(); assert d[:4]==b'glTF'
    clen=struct.unpack('<I',d[12:16])[0]; g=json.loads(d[20:20+clen])
    off=20+clen; blen=struct.unpack('<I',d[off:off+4])[0]; buf=d[off+8:off+8+blen]
    return g,buf

def acc_data(g,buf,idx):
    a=g['accessors'][idx]; bv=g['bufferViews'][a['bufferView']]
    start=bv.get('byteOffset',0)+a.get('byteOffset',0)
    comp={5126:('f',4),5125:('I',4),5123:('H',2)}[a['componentType']]
    ncomp={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    stride=bv.get('byteStride',comp[1]*ncomp)
    out=[]
    for i in range(a['count']):
        out.append(struct.unpack_from('<'+comp[0]*ncomp,buf,start+i*stride))
    return out

def build(name, mirror_x):
    g,buf=read_glb(SRC/f"{name}.glb")
    # group primitives by material, baking node translation
    groups=collections.OrderedDict()  # mat -> dict pos/norm/uv/idx
    for node in g['nodes']:
        if 'mesh' not in node: continue
        t=node.get('translation',[0,0,0])
        assert 'rotation' not in node and 'scale' not in node and 'matrix' not in node, node
        for prim in g['meshes'][node['mesh']]['primitives']:
            mat=prim.get('material')
            grp=groups.setdefault(mat,{'pos':[],'norm':[],'uv':[],'idx':[]})
            pos=acc_data(g,buf,prim['attributes']['POSITION'])
            norm=acc_data(g,buf,prim['attributes']['NORMAL'])
            uv=acc_data(g,buf,prim['attributes']['TEXCOORD_0'])
            idx=[i[0] for i in acc_data(g,buf,prim['indices'])]
            base=len(grp['pos'])
            for (x,y,z) in pos:
                X=x+t[0]
                grp['pos'].append((-X if mirror_x else X, y+t[1], z+t[2]))
            for (x,y,z) in norm:
                grp['norm'].append((-x if mirror_x else x, y, z))
            # LH runtime camera renders the same world mirrored on screen vs RH;
            # flipping u makes text/signage readable in LH while anchors stay greybox.
            grp['uv'].extend([(1-u,v) if mirror_x else (u,v) for (u,v) in uv])
            for i in range(0,len(idx),3):
                a,b,c=idx[i],idx[i+1],idx[i+2]
                if mirror_x: b,c=c,b
                grp['idx'].extend([base+a,base+b,base+c])
    # new binary buffer: merged geometry then original images
    newbuf=bytearray(); bufferViews=[]; accessors=[]
    def add_view(data,target=None):
        while len(newbuf)%4: newbuf.append(0)
        off=len(newbuf); newbuf.extend(data)
        bv={'buffer':0,'byteOffset':off,'byteLength':len(data)}
        if target: bv['target']=target
        bufferViews.append(bv); return len(bufferViews)-1
    def add_acc(view,ctype,typ,count,mn=None,mx=None):
        a={'bufferView':view,'componentType':ctype,'count':count,'type':typ}
        if mn is not None: a['min']=mn; a['max']=mx
        accessors.append(a); return len(accessors)-1
    meshes=[]; mesh_nodes=[]
    for mat,grp in groups.items():
        posb=b''.join(struct.pack('<fff',*p) for p in grp['pos'])
        normb=b''.join(struct.pack('<fff',*p) for p in grp['norm'])
        uvb=b''.join(struct.pack('<ff',*p) for p in grp['uv'])
        idxb=b''.join(struct.pack('<I',i) for i in grp['idx'])
        mn=[min(p[i] for p in grp['pos']) for i in range(3)]
        mx=[max(p[i] for p in grp['pos']) for i in range(3)]
        prim={'attributes':{
            'POSITION':add_acc(add_view(posb,34962),5126,'VEC3',len(grp['pos']),mn,mx),
            'NORMAL':add_acc(add_view(normb,34962),5126,'VEC3',len(grp['norm'])),
            'TEXCOORD_0':add_acc(add_view(uvb,34962),5126,'VEC2',len(grp['uv']))},
            'indices':add_acc(add_view(idxb,34963),5125,'SCALAR',len(grp['idx']))}
        if mat is not None: prim['material']=mat
        mname=g['materials'][mat]['name'] if mat is not None else 'no_material'
        meshes.append({'name':f'MERGED_{mname}','primitives':[prim]})
        mesh_nodes.append({'name':f'MERGED_{mname}','mesh':len(meshes)-1,
                           'extras':{'merged_static':True,'material':mname,'status':'CANDIDATE'}})
    # images: copy bytes, remap bufferViews
    images=[]
    for img in g.get('images',[]):
        bv=g['bufferViews'][img['bufferView']]
        data=buf[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]
        ni=dict(img); ni['bufferView']=add_view(data); images.append(ni)
    # semantic nodes preserved
    sem=[]
    for node in g['nodes']:
        if 'mesh' in node: continue
        n=copy.deepcopy(node); n.pop('children',None)
        if mirror_x:
            if 'translation' in n: n['translation']=[-n['translation'][0],n['translation'][1],n['translation'][2]]
            # extras are NOT transformed by the glTF loader: keep greybox/runtime
            # coordinates verbatim so runtime code reading minX/maxX is correct
            # in the left-handed world after import.
        sem.append(n)
    root=sem[0]
    if mirror_x:
        root['extras']={'coordinateSystem':'PRE-MIRRORED x for Babylon default LEFT-handed runtime (useRightHandedSystem=false): authored x = -greybox x; loader mirror restores greybox coordinates. z toward back wall, y up, metres.',
                        'status':'CANDIDATE','runtime':'babylon_left_handed_default'}
    else:
        root['extras']={'coordinateSystem':'x right, z toward back wall, y up, metres; identical to greybox. Requires Babylon useRightHandedSystem=true.',
                        'status':'CANDIDATE','runtime':'babylon_right_handed'}
    nodes=sem+mesh_nodes
    root['children']=list(range(1,len(nodes)))
    ng={'asset':{'version':'2.0','generator':'Muse optimize_glb.py (static merge by material'+(', x pre-mirror for LH runtime' if mirror_x else '')+') CANDIDATE'},
        'scene':0,'scenes':[{'name':g['scenes'][0].get('name','scene'),'nodes':[0]}],
        'nodes':nodes,'meshes':meshes,'materials':g['materials'],
        'textures':g.get('textures',[]),'images':images,
        'samplers':g.get('samplers',[]),
        'accessors':accessors,'bufferViews':bufferViews,
        'buffers':[{'byteLength':len(newbuf)}]}
    if not ng['samplers']: del ng['samplers']
    js=json.dumps(ng,ensure_ascii=False,separators=(',',':')).encode()
    while len(js)%4: js+=b' '
    while len(newbuf)%4: newbuf.append(0)
    ng['buffers'][0]['byteLength']=len(newbuf)
    js=json.dumps(ng,ensure_ascii=False,separators=(',',':')).encode()
    while len(js)%4: js+=b' '
    total=12+8+len(js)+8+len(newbuf)
    out=struct.pack('<III',0x46546C67,2,total)+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(newbuf),0x004E4942)+bytes(newbuf)
    suffix='_lh' if mirror_x else '_rh'
    path=OUT/f"{name}{suffix}.glb"; path.write_bytes(out)
    tris=sum(len(gr['idx'])//3 for gr in groups.values())
    stats={'file':path.name,'bytes':len(out),'sha256':hashlib.sha256(out).hexdigest(),
           'meshes':len(meshes),'materials':len(g['materials']),'nodes':len(nodes),
           'semantic_nodes':len(sem),'triangles':tris,'draw_calls_estimate':len(meshes)}
    print(json.dumps(stats)); return stats

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    all_stats=[]
    for name in ['nyc_day2_brooklyn_studio','nyc_day3_screening_room']:
        g,buf=read_glb(SRC/f"{name}.glb")
        orig={'file':f'{name}.glb (original)','bytes':(SRC/f"{name}.glb").stat().st_size,
              'sha256':hashlib.sha256((SRC/f"{name}.glb").read_bytes()).hexdigest(),
              'meshes':len(g['meshes']),'materials':len(g['materials']),'nodes':len(g['nodes']),
              'triangles':sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes'] for p in m['primitives']),
              'draw_calls_estimate':len(g['meshes'])}
        print(json.dumps(orig)); all_stats.append(orig)
        all_stats.append(build(name,False)); all_stats.append(build(name,True))
    (OUT.parent/'optimization-stats.json').write_text(json.dumps(all_stats,indent=2,ensure_ascii=False))
