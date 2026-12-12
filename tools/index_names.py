"""Make a temporary exact-name index of the companion Open Tree catalogue."""
from pathlib import Path
import gzip,base64,json,sqlite3
db=sqlite3.connect('.work/names.db')
db.execute('CREATE TABLE IF NOT EXISTS species (name TEXT PRIMARY KEY, common, anchor, trail, ott)')
spine=json.loads(Path('catalog.js').read_text('utf8').split('=',1)[1].strip(';\n'))['spine']
for p in Path('catalog').glob('b*.js'):
    rows=json.loads(gzip.decompress(base64.b64decode(p.read_bytes().split(b'"')[3])))
    db.executemany('insert or replace into species values (?,?,?,?,?)',((s,c,spine[a],t,o) for r in rows if isinstance(r,list) for s,c,a,t,o,_ in [r]))
db.commit()
print(db.execute('select count(*) from species').fetchone())
