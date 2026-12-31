import sys,os,json,csv,datetime,hashlib,collections,subprocess,pathlib
sys.path.insert(0,'lib')
import shapefile,shapely as g
P=pathlib.Path
url='https://data.taipei/api/dataset/c106a00b-5a21-4393-b213-475a0ece9f2b/resource/b9f8154d-c627-48a8-b3ef-512ed9cde9e7/download'
boundary='https://maps.nlsc.gov.tw/download/%E9%84%89%E9%8E%AE%E5%B8%82%E5%8D%80%E7%95%8C%E7%B7%9A(TWD97%E7%B6%93%E7%B7%AF%E5%BA%A6).zip'
license='政府資料開放授權條款'
if '--fetch' in sys.argv:
 for path,link in [('raw.tmp',url),('page.tmp','https://data.gov.tw/dataset/128639'),('town.zip',boundary),('town.tmp','https://data.gov.tw/dataset/7441')]:
  subprocess.run(['curl','--retry','2','-fsSL',link,'-o',path],check=True)
 assert license+'第1版' in P('town.tmp').read_text('utf8').replace('-','').replace(' ','')
page=P('page.tmp').read_text('utf8')
assert url in page and license+'第1版' in page.replace('-','').replace(' ','')
src='臺北自來水事業處'
now=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
version=hashlib.sha256(P('raw.tmp').read_bytes()+P('town.zip').read_bytes()).hexdigest()[:12]
areas={r.record[2]+r.record[3]:g.geometry.shape(r.shape.__geo_interface__) for r in shapefile.Reader('town.zip/TOWN_MOI_1120317.shp').iterShapeRecords() if r.record[2] in ('臺北市','新北市')}
assert len(areas)==41
for shape in areas.values():g.prepare(shape)
rows=list(csv.reader(open('raw.tmp',encoding='utf-8-sig')))
assert rows.pop(0)== '序號,圖號,編號,WPID,97X座標,97Y座標,WGS84經度,WGS84緯度,型式,所在地區'.split(',')
counts=lambda i:collections.Counter(r[i] for r in rows)
ids=counts(3)
coords=collections.Counter(tuple(r[6:8]) for r in rows)
serials=collections.Counter(tuple(r[1:3]) for r in rows)
out=[];issues=[];coverage=dict.fromkeys(areas,0)
for n,r in enumerate(rows):
 s,m,num,wp,_,_,x,y,t,a=r
 d=a[:6]; flags=[]
 try: lon,lat=float(x),float(y)
 except ValueError:lon=lat=0
 if not (120<lon<123 and 24<lat<26):reason='顛倒' if 120<lat<123 else '缺漏或座標異常'
 elif d not in areas or not g.contains_xy(areas[d],lon,lat):
  reason='行政區不符' if any(g.contains_xy(z,lon,lat) for z in areas.values()) else '界外或離岸'
 else:reason=None
 if not wp or ids[wp]>1:flags.append('WPID 重複或缺漏')
 if serials[m,num]>1:flags.append('圖號編號重複')
 if coords[x,y]>1:flags.append('同座標')
 if flags or reason:issues.append(dict(row=r,flags=flags,excluded=reason))
 if reason:continue
 coverage[d]+=1
 h=dict(id=f'{wp}-{n}',originalId=num or None,wpid=wp,sheet=m,area=a,latitude=lat,longitude=lon,city=d[:3],district=d[3:],address=None,type={'地下式消防栓':'underground','地上式消防栓':'above_ground'}.get(t,'unknown'),pipeDiameterMm=None,outletDiameterMm=None,status='unknown',lastInspectionDate=None,source=src,sourceUrl=url,sourceUpdatedAt=None,importedAt=now,remarks='、'.join(flags) or None)
 out.append(dict(type='Feature',geometry=dict(type='Point',coordinates=[lon,lat]),properties=h))
previous=P('public/data/metadata.json')
limit=float(os.getenv('DROP_LIMIT','.1'))
assert len(out)>=len(rows)*(1-limit) and len(out)>0
if previous.exists():
 old=json.loads(previous.read_text('utf8'))
 assert len(out)>=old['count']*(1-limit)
 for d,v in old['coverage'].items():assert coverage[d]>=v*(1-limit),d
assert all(f['properties']['type']!='unknown' for f in out)
def write(path,obj):
 P(path).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),'utf8')
write('public/data/hydrants.geojson',dict(type='FeatureCollection',features=out))
write('public/data/sources.json',[dict(name=src,url=url,license=license+'第1版',sourceUpdatedAt=None),dict(name='國土測繪中心',url=boundary,license=license+'第1版')])
write('public/data/bounds.json',dict(type='FeatureCollection',features=[dict(type='Feature',properties={'name':d},geometry=g.geometry.mapping(z.simplify(.00005))) for d,z in areas.items()]))
meta=dict(count=len(out),raw=len(rows),coverage=coverage,version=version,importedAt=now,url=url,bytes=P('public/data/hydrants.geojson').stat().st_size)
write(previous,meta)
write('reports/data-validation.json',dict(**meta,issues=issues))
stats=collections.Counter(i['excluded'] or '保留警示' for i in issues)
dups=collections.Counter(f for i in issues for f in i['flags'])
with open('reports/district-coverage.csv','w',encoding='utf-8-sig',newline='') as file:
 csv.writer(file).writerows([['行政區','通過','涵蓋'],*[[d,v,'有紀錄，不保證完整' if v else '缺漏'] for d,v in sorted(coverage.items())]])
missing={k:sum(f['properties'][k] in (None,'','unknown') for f in out)/len(out) for k in out[0]['properties']}
P('reports/data-quality.md').write_text(f"""# 北水處點位品質
[{src}]({url}) · 政府資料開放授權條款第1版。官方更新日未提供，匯入 {now}，版本 {version}。
原始 {len(rows)}，通過 {len(out)}，排除 {len(rows)-len(out)}。{dict(stats)}。疑似重複按列計 {dict(dups)}。單一點位來源，跨來源比對不適用。
原始空座標 {sum(not r[6] or not r[7] for r in rows)/len(rows):.2%}。通過資料缺漏率（含未知） {missing}。
採官方 WGS84 欄，國土測繪中心 1120317 行政界線近似陸域，無獨立海岸線驗證。0 為資料缺漏。

行政區 | 筆數
---|---
"""+''.join(f'{d}|{v}\n' for d,v in sorted(coverage.items())),'utf8')
print(len(out),stats,dups)
