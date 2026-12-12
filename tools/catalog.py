"""Package a name-searchable, paged extension to the illustrated phylogeny.

Supply the four source files described in README.md in .work/. This is an
offline transform. It does not contact external APIs or schedule any work.
"""
from pathlib import Path
from functools import lru_cache
from collections import defaultdict
from bisect import bisect_left
from zipfile import ZipFile
import tarfile, base64, csv, gzip, io, json, re, unicodedata

HERE = Path(__file__).resolve().parents[1]
src = HERE / '.work'
out = HERE / 'catalog'
out.mkdir(exist_ok=True)
BLOCK = 6144
version = '2'
def compact(rows):
    return json.dumps(rows, separators=(',', ':'), ensure_ascii=False)

def save(key, rows):
    payload = base64.b64encode(gzip.compress(compact(rows).encode(), compresslevel=6, mtime=0))
    (out / (key + '.js')).write_bytes(b'catalogPack("' + key.encode() + b'","' + payload + b'");\n')

def fold(s):
    return ''.join(ch for ch in unicodedata.normalize('NFD',s.lower())
                   if ch not in "’'.-" and not unicodedata.combining(ch)).strip()

species = re.compile(r'[A-Z][a-z]+(?:-[a-z]+)? [a-z][a-z-]+$')
group = re.compile(r'[A-Z][a-zA-Z-]+$')
atlas = json.loads((HERE/'data.js').read_text('utf8').split('window.atlas = ')[1].strip(';\n'))
taxa = {v['sci']: k for k,v in atlas.items() if 'source' in v}
spine = [k for k in atlas if 'source' not in atlas[k]]
roots = {k: i for i,k in enumerate(spine)}
parents = {}
for key, entry in atlas.items():
    parents[key] = [*parents.get(entry['parent'], []), key]

# Only match named groups on the same major branch. Similar spellings and
# bare genus names do not identify a common ancestor across kingdoms.
matches = {atlas[k]['sci'].lower():k for k in spine}
matches.update(dict(metazoa='animals', eucarya='eukaryotes', chloroplastida='green',
    proteobacteria='proteo', actinobacteria='actino', firmicutes='bacillota',
    cyanobacteria='cyano', magnoliopsida='flowers', liliopsida='monocots',
    euteleostomi='bony', dipnotetrapodomorpha='lungs', haplorrhini='haplo',
    crocodylia='crocs', anthropoidea='simians', cetartiodactyla='even',
    aves='birds', neornithes='birds', angiosperms='flowers', reptilia='reptiles',
    pelecypoda='bivalves', insecta='insects', hominoidea='apes', lycopodiopsida='lycophytes',selachii='sharks',batoidea='rays',
    ornithurae='paraves',avialae='paraves',maniraptora='coelurosaurs',
    percomorphaceae='perch',percomorpharia='perch',tyrannoraptora='coelurosaurs',
    supraprimates='euarch',eutheria='placentals', sauropsida='reptiles'))

accepted_ranks = set('kingdom subkingdom phylum subphylum class subclass infraclass order suborder superfamily family subfamily genus'.split())
def route(chain, fossil):
    # Input order runs towards the root. Stop at the most specific accepted
    # editorial anchor. Keep intermediate ranked names, including the genus.
    trail = []
    anchor = 'life'
    for name, rank in reversed(chain):
        before = anchor
        candidate = matches.get(name.lower())
        if fossil and name == 'Eutheria': candidate = 'theria'
        if fossil and name == 'Cetacea': candidate = 'whaleline'
        if fossil and name == 'Aves': candidate = 'paraves'
        if candidate and anchor in parents[candidate]:
            if rank != 'genus' or anchor in parents[candidate][1:] or candidate == anchor:
                anchor = candidate
                trail = []
        if anchor == before and name != atlas[anchor]['sci'] and rank in accepted_ranks and group.fullmatch(name):
            if name not in trail: trail.append(name)
    return roots[anchor], '/'.join(trail)

def english_names():
    names = {}
    with ZipFile(src/'inat.zip') as z:
        def lines(file):
            return csv.reader(io.TextIOWrapper(z.open(file+'.csv'),encoding='utf8',newline=''))
        for r in lines('VernacularNames-english'):
            if len(r)>2 and r[2]=='en' and r[1] and len(r[1])<65 and not r[3] and not r[4]:
                names.setdefault(r[0], ' '.join(r[1].split()))
        return {r[13]:names[r[0]] for r in lines('taxa') if r[0] in names and r[14].lower()=='species'}

def fossil_rows():
    higher, fossils = {}, []
    with (src/'paleo.csv').open(encoding='utf8',newline='') as f:
        for r in csv.reader(f):
            if not r or not r[0].isdigit() or any(c in r[3] for c in 'VIF'):continue
            if r[4]=='species':
                name = re.sub(r' \([A-Z][a-z]+\) ', ' ', r[5])
                if r[8]=='extinct' and species.fullmatch(name):
                    fossils.append((name,r[6],int(r[0]),r[14],r[15]))
            else:
                higher[r[0]] = r[6],r[5],r[4]
    for name,k,uid,early,late in fossils:
        path=[]
        while k in higher and len(path)<125:
            k,g,rank = higher[k]
            path.append((g,rank))
        if not path or path[-1][0]!='Life':continue
        anchor, trail = route(path,True)
        if anchor==0:continue
        yield name, (anchor,trail,-uid,' – '.join(dict.fromkeys(t for t in (early,late) if t)))

def ott_rows():
    # Synthesis membership screens out many duplicate, hidden and conflicting
    # records. Read group names from OTT since synthesis also has unnamed forks.
    with tarfile.open(src/'opentree16.1_tree.tgz') as t:
        tree = t.extractfile('opentree16.1_tree/labelled_supertree/labelled_supertree.tre').read()
    members = bytearray(10_000_000)
    for m in re.finditer(rb'[(,]ott([0-9]+)(?=[,);])|\)ott([0-9]+)(?=[,);])',tree):
        members[int(m[1] or m[2])] = 1
    higher = {}
    def rows():
        with tarfile.open(src/'ott3.7.3.tgz') as t:
            f = t.extractfile('ott3.7.3/taxonomy.tsv')
            next(f)
            for line in f:
                uid,up,name,rank,_,_,flags,_=line.decode().split('\t|\t')
                yield int(uid),int(up or 0),name,rank,flags
    for uid,up,name,rank,flags in rows():
        if rank not in ('species','subspecies','no rank - terminal','varietas','variety','form','strain'):
            higher[uid]=up,name,rank
    @lru_cache(maxsize=None)
    def locate(k):
        path=[]
        while k in higher and len(path)<140:
            k,g,rank=higher[k]
            path.append((g,rank))
        return route(path,False)
    for uid,up,name,rank,flags in rows():
        if rank=='species' and members[uid] and species.fullmatch(name) and name.split()[1] not in ('sp','cf','aff','spp'):
            anchor, trail = locate(up)
            if anchor!=0:yield name,(anchor,trail,uid,'')

def assemble():
    common = english_names()
    print(len(common),'vernacular candidates',flush=True)
    fossils = dict(fossil_rows())
    print(len(fossils),'extinct records',flush=True)
    data = dict(ott_rows())
    print(len(data),'Open Tree binomials',flush=True)
    data.update(fossils)
    for alias in ['Canis dirus','Elephas primigenius','Tyrannosaurus bataar','Carcharodon megalodon',
                  'Megaselachus megalodon','Carcharocles megalodon','Homo neanderthalensis neanderthalensis']:
        data.pop(alias,None)
    linked = {}
    # Retain explicit editorial placements and statuses for pictured specimens.
    for sci,key in taxa.items():
        k = atlas[key]['parent']
        srcrow=data.get(sci)
        if srcrow: linked[key]=srcrow
        trail=srcrow[1] if srcrow and srcrow[0]==roots[k] else ''
        data[sci]=(roots[k],trail,-1 if atlas[key]['source'].get('period') else 1,'')
    words = []
    scientific = []
    manifest = dict(block=BLOCK,version=version,spine=spine,links=linked)
    for prefix in ['b','x']:
        rows=sorted((a,trail,sci,uid,age) for sci,(a,trail,uid,age) in data.items() if (uid<0)==(prefix=='x'))
        limits=[bisect_left(rows,(i,)) for i in range(len(spine)+1)]
        manifest[prefix] = {k:[limits[i],limits[i+sum(k in parents[j] for j in spine)]] for i,k in enumerate(spine)}
        print(prefix,len(rows),flush=True)
        manifest[prefix+'start']=[[row[0],row[1]] for row in rows[::BLOCK]]
        for start in range(0,len(rows),BLOCK):
            packet=[]
            for i,(a,trail,sci,uid,age) in enumerate(rows[start:start+BLOCK],start+1):
                slot = i if prefix=='b' else -i
                if sci in taxa:
                    packet.append(taxa[sci])
                    continue
                label = common.get(sci,'') if uid>0 else ''
                if label: words.append((fold(label), label, sci,slot))
                scientific.append((sci,slot))
                packet.append([sci,label,a,trail,uid,age])
            save(prefix+str(start//BLOCK), packet)
        del rows
    def write_index(code,rows):
        rows.sort()
        manifest[code] = [row[0].lower() for row in rows[::BLOCK]]
        for i in range(0,len(rows),BLOCK):
            save(code+str(i//BLOCK),rows[i:i+BLOCK])
    write_index('s',scientific)
    write_index('c',words)
    manifest['vernacular']=len(words)
    print(len(scientific),'indexed names and',len(words),'additional English names',flush=True)
    (HERE/'catalog.js').write_text('window.register='+compact(manifest)+';\n','utf8')

if __name__=='__main__':
    assemble()
