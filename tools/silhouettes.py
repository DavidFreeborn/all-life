"""Collect public-domain silhouettes by exact binomial from cached PhyloPic pages."""
from pathlib import Path
import re,json
root=Path(__file__).resolve().parents[1]
folder=root/'.work'/'phylo'
items={}
for page in range(163):
    for record in json.loads((folder/str(page)).read_text('utf8')):
        links=record['_links']
        name=links['specificNode']['title']
        if not re.fullmatch(r'[A-Z][a-z-]+ [a-z-]+',name):continue
        mark=links['license']['href']
        if mark not in ('https://creativecommons.org/publicdomain/zero/1.0/','https://creativecommons.org/publicdomain/mark/1.0/'):continue
        thumb=links['thumbnailFiles'][0]
        if thumb['sizes']!='192x192':continue
        ident=thumb['href'].split('/')[4]
        assert re.fullmatch('[a-f0-9-]{36}',ident)
        items.setdefault(name,[ident,links['contributor']['title'],int('/mark/' in mark)])
# Keep only exact matches present in the catalogue. For names whose source
# image changes, the permanent PhyloPic image UUID remains part of the credit.
import gzip,base64
matched={}
for f in (root/'catalog').glob('s*.js'):
    for name,_ in json.loads(gzip.decompress(base64.b64decode(f.read_bytes().split(b'"')[3]))):
        if name in items:matched[name]=items[name]
print(len(items),'individual species silhouettes;',len(matched),'exact matches')
(root/'silhouettes.js').write_text('window.silhouettes='+json.dumps(matched,ensure_ascii=False,separators=(',',':'),sort_keys=True)+';\n','utf8')
