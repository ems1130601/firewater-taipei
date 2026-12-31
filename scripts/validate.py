import json,pathlib
p=pathlib.Path('public/data')
m=json.loads((p/'metadata.json').read_text('utf8'))
a=json.loads((p/'hydrants.geojson').read_text('utf8'))['features']
assert len(a)==sum(m['coverage'].values())==m['count']==len(set(f['properties']['id'] for f in a))
compact=[]
for f in a:
 h=f['properties']
 assert [h['longitude'],h['latitude']]==f['geometry']['coordinates']
 assert 120<h['longitude']<123 and 24<h['latitude']<26 and h['sourceUrl']==(m['twurl'] if h['id'].startswith('TWC-') else m['url'])
 compact.append([h[k] for k in 'id originalId sheet area latitude longitude type remarks'.split()])
(p/'points.json').write_text(json.dumps(compact,ensure_ascii=False,separators=(',',':')),'utf8')
import hashlib
content=(p/'points.json').read_bytes()
m['digest']=hashlib.sha256(content).hexdigest()
m['compactBytes']=len(content)
(p/'metadata.json').write_text(json.dumps(m,ensure_ascii=False,separators=(',',':')),'utf8')
print(len(a),'OK')
