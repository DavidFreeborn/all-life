"""Join the verified local thumbnails to exact names and pack by branch.
The public index and the packets themselves serve as the dated selection manifest.
"""
from pathlib import Path
import sqlite3,json,hashlib,base64,sys,re,collections
HERE=Path(__file__).resolve().parent.parent
src=HERE/'.work'
folder=HERE/('plates' if '--publish' in sys.argv else '.work/test-plates')
folder.mkdir(exist_ok=True)
def compact(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def load(k):
    return json.loads((src/k).read_text(encoding='utf8'))
names=sqlite3.connect(src/'names.db')
names.execute('pragma mmap_size=536870912')
names.execute('BEGIN')
excluded=set(load('conflicts.json'))
available={int(s.stem):s for s in (src/'thumbs').glob('*.webp')}
archive=load('bulk/photos.json')
featured=load('photos.json')
counts=load('counts.json')
atlas=json.loads((HERE/'data.js').read_text('utf8').split('window.atlas = ')[1].strip(';\n'))
spine=[k for k,n in atlas.items() if 'source' not in n]
branches={k:[] for k in spine}
for k in spine: branches[k]=branches.get(atlas[k]['parent'],[])+[k]
# Do not attach cross-kingdom homonyms. Require a compatible anchor where
# there is a clear equivalent to the iNaturalist class in our hierarchy.
check={'Aves':'birds','Insecta':'insects','Mammalia':'mammals','Fungi':'fungi','Actinopterygii':'rayfins','Reptilia':'reptiles','Amphibia':'amphibians','Arachnida':'arthropods','Magnoliopsida':'flowers','Liliopsida':'flowers','Plantae':'plastids','Gastropoda':'molluscs','Mollusca':'molluscs','Agaricomycetes':'fungi','Malacostraca':'arthropods','Chondrichthyes':'cartilage','Bivalvia':'molluscs','Animalia':'animals'}
def read():
    used=set()
    seen=set(atlas)
    images=set()
    for dataset in (featured,archive):
        for sci,p in dataset.items():
            key=sci.lower().replace(' ','-')
            im=p['photo']
            if key in seen or im in used or im not in available or sci in excluded:continue
            r=names.execute('select common,anchor,trail,ott from species where name=?',(sci,)).fetchone()
            if not r:continue
            label,k,trail,ott=r
            for family,target in [('Hesperiidae','butterflies'),('Hedylidae','butterflies'),('Phocidae','seals'),('Otariidae','seals'),('Odobenidae','seals')]:
                if family in trail.split('/') and k in branches[target]:
                    k,trail=target,trail[trail.index(family):]
            if check.get(p['group'],k) not in branches[k]:continue
            h=hashlib.sha256(available[im].read_bytes()).digest()
            if h in images:continue
            used.add(im)
            images.add(h)
            seen.add(key)
            if not p['common'] and len(label)>4 and not label.isupper(): p['common']=label
            if len(p['common'])<3 or len(p['common'])>60 or p['common']==sci: p['common']=''
            assert p['credit'] and p['license'] in ('cc0','cc-by','cc-by-sa')
            yield [k,trail,sci,p['common'],ott,p['taxon'],im,counts.get(sci,0),p['license'],p['credit'],p['url'].rsplit('.',1)[1]]
data=sorted(read())
print(len(data),'matches',collections.Counter(r[0] for r in data).most_common(18),flush=True)
stride=16
index=[]
for i in range(0,len(data),stride):
    key=i//stride
    pack=[]
    for k,trail,sci,label,ott,inat,im,pop,license,credit,ext in data[i:i+stride]:
        index.append([k,trail,sci,label,ott,inat,im,pop])
        pack.append([im,license,credit,ext,base64.b64encode(available[im].read_bytes()).decode('ascii')])
    file=folder/f'{key}.js'
    file.write_text('addPlate('+str(key)+','+compact(pack)+');\n',encoding='utf8')
payload='window.field='+compact(index)+';\n'
if '--publish' in sys.argv:
    (HERE/'field.js').write_text(payload,encoding='utf8')
else:
    (src/'test-field.js').write_text(payload,encoding='utf8')
