"""Verify the distributed static catalogue, including every search pointer."""
from pathlib import Path
import base64, gzip, json, re, math

here=Path(__file__).resolve().parents[1]


def read(file):
    return json.loads((here/file).read_text(encoding='utf-8').split('=',1)[1].strip(' ;\r\n'))


m=read('catalog.js')
tree=read('data.js')
silhouettes=read('silhouettes.js')
block=m['block']
inventory=set()


def page(key):
    inventory.add(key+'.js')
    code=(here/'catalog'/(key+'.js')).read_text('ascii')
    match=re.fullmatch(r'catalogPack\("([a-z]\d+)","([A-Za-z0-9+/=]+)"\);\s*',code)
    assert match and match[1]==key
    return json.loads(gzip.decompress(base64.b64decode(match[2],validate=True)))


anchors=m['spine']
assert anchors==[k for k in tree if 'source' not in tree[k]]
paths={}
for key,n in tree.items():
    paths[key]=[*paths.get(n['parent'],[]),key]
available={}
labels={}
illustrated=set()
for kind in 'bx':
    last=None
    count=m[kind]['life'][1]
    prefix=m[kind+'start']
    assert len(prefix)==math.ceil(count/block)
    entries=[]
    stats=[0]*len(anchors)
    for i,first in enumerate(prefix):
        rows=page(kind+str(i))
        assert len(rows)==min(block,count-block*i)
        for j,row in enumerate(rows):
            idx=len(entries)
            if isinstance(row,str):
                k=tree[row]
                assert bool(k['source'].get('period'))==(kind=='x')
                assert row not in illustrated
                illustrated.add(row)
                a=anchors.index(k['parent'])
                path=m['links'].get(row)
                trail=path[1] if path and path[0]==a else ''
                sci=k['sci']
                entries.append(None)
            else:
                sci,common,a,trail,ref,age=row
                assert ref and (ref<0)==(kind=='x')
                assert re.fullmatch('[A-Z][a-z-]+ [a-z-]+',sci)
                assert not trail or re.fullmatch('[A-Za-z/-]+',trail)
                entries.append(sci)
                if common:labels[idx+1]=common
            stats[a]+=1
            assert j or first==[a,trail]
            item=(a,trail,sci)
            assert last is None or last<item,(last,item)
            last=item
    assert len(entries)==count
    available[kind]=entries
    for key in anchors:
        start,end=m[kind][key]
        assert start==sum(stats[:anchors.index(key)])
        assert end-start==sum(stats[i] for i,k in enumerate(anchors) if key in paths[k])
print('Verified branch ranges and',len(illustrated),'illustrated entries.')
assert len(illustrated)==sum('source' in v for v in tree.values())
for code in 'cs':
    last=''
    count=0
    for i,first in enumerate(m[code]):
        data=page(code+str(i))
        assert first==data[0][0].lower()
        for row in data:
            name,slot=row[-2:]
            assert last<=row[0].lower()
            if code=='s': assert last!=row[0].lower()
            last=row[0].lower()
            entries=available['b' if slot>0 else 'x']
            assert entries[abs(slot)-1]==name
            if code=='c':
                assert labels.pop(slot)==row[1]
            else:
                silhouettes.pop(name,None)
                entries[abs(slot)-1]=None
            count+=1
    print(code,count,'index records')
assert not labels and not silhouettes
assert not any(any(t) for t in available.values())
assert inventory=={p.name for p in (here/'catalog').glob('*.js')}
print('All',len(inventory),'catalogue files matched.')
