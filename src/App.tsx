import {useState as state,useMemo,useEffect,useRef,ReactNode} from 'react'
import {Flame,MapPinned,Settings,Ruler,Download,LocateFixed,Layers,Plus,Minus,X,Navigation,SlidersHorizontal,Search,ChevronUp,Share2,Copy,ChevronDown,MapPin} from 'lucide-react'
import type L from 'leaflet'
import meta from '../public/data/metadata.json'
import {H,P,index,decode,near,dir,fmt,kind,label,home,meters,filter} from './core'
import MapView from './Map'
declare const __BUILD__:string
const types=['','地上式','地下式','型式未知','官方不可使用']
const modes=['水源地圖','火場模式','距離測量','離線資料','系統設定']
const defaults={r:300,zoom:17,t:'',theme:'跟隨系統',dark:false,border:false,ids:false,dist:false,rings:false,range:true,show:true,track:false,length:20,ratio:0,extra:0}
function Modal({close,title,children}:{close:()=>void,title:string,children:ReactNode}){
const ref=useRef<HTMLDialogElement>(null)
useEffect(()=>{ref.current?.showModal()},[])
return <dialog ref={ref} onCancel={close}><div className="flex justify-between items-center"><h2>{title}</h2><button aria-label="關閉" onClick={close}><X/></button></div>{children}</dialog>}
export default function App(){
const [s,S]=state<typeof defaults>(()=>({...defaults,...JSON.parse(localStorage.fw||'{}')})),[rows,Rows]=state<H[]>([]),[map,Map]=state<L.Map>(),[modal,M]=state(''),[sel,Sel]=state<H>(),[open,O]=state(false),[max,N]=state(10),[district,D]=state(''),[online,Online]=state(navigator.onLine),[tile,Tile]=state(false),[msg,Msg]=state(''),[fire,F]=state<P>(),[gps,G]=state<P>(),[acc,A]=state(0),[q,Q]=state(''),[placing,Place]=state(false),[measure,Measure]=state(false)
const set=(patch:Partial<typeof defaults>)=>S({...s,...patch})
const center=fire||gps||home
const db=useMemo(()=>index(filter(rows,s.t,district)),[rows,s.t,district])
const list=useMemo(()=>near(db,center,s.r),[db,center,s.r])
useEffect(()=>{localStorage.fw=JSON.stringify(s);document.body.className=s.theme},[s])
useEffect(()=>{fetch('data/points.json').then(r=>r.json()).then(a=>Rows(a.map(decode))).catch(()=>Msg('資料尚未取得'))},[])
function pick(h:H){Sel(h);map?.setView(h.p,18);M('消防栓詳細資訊')}
const check=(k:keyof typeof defaults,name:string)=><label key={k}>{name}<input type="checkbox" checked={!!s[k]} onChange={e=>set({[k]:e.target.checked})}/></label>
const num=(k:keyof typeof defaults,name:string,min=0,max=10000)=><label>{name}<input type="number" value={Number(s[k])} min={min} max={max} onChange={e=>set({[k]:Math.max(min,Math.min(max,+e.target.value))})}/></label>
const select=(name:string,arr:string[],v:string,on:(x:string)=>void)=><label>{name}<select value={v} onChange={e=>on(e.target.value)}>{arr.map(x=><option key={x} value={x}>{x||'全部'}</option>)}</select></label>
const layers=<>{check('show','消防栓')}{check('range','搜尋範圍')}{check('rings','同心圓 100／200／300／500 m')}{check('border','行政區邊界')}{check('dark','深色道路底圖')}{check('ids','消防栓編號')}{check('dist','直線距離標籤')}<p>衛星影像尚未設定</p></>
const filters=<>{select('消防栓型式',types,s.t,t=>set({t}))}{select('行政區',['',...Object.keys(meta.coverage).sort()],district,D)}<p>唯一來源 • 臺北自來水事業處</p>{num('r','自訂半徑（公尺）',1)}</>
const tools=<div className="float tools">{[Layers,Plus,Minus,MapPin].map((Icon,i)=><button key={i} aria-label={['圖層','放大','縮小','回搜尋中心'][i]} onClick={()=>[()=>M('圖層'),()=>map?.zoomIn(),()=>map?.zoomOut(),()=>map?.setView(center,s.zoom)][i]()}><Icon/></button>)}</div>
const mode=measure?2:fire||placing?1:0
// logic
return <main>
<header><div className="flex gap-2 items-center"><div className="logo"><Flame size={27} fill="white" strokeWidth={1}/></div><div className="grow"><div className="brand">Fire<span className="red">Water</span> <span className="text-sm tracking-normal">雙北消防水源通</span></div><small>救災輔助，不能取代官方系統及現場確認</small></div><button className="border-0 flex-col gap-0 p-0" onClick={()=>M(modes[3])}><span className="online">{online?'● 線上':'○ 離線'}</span><small>未下載</small></button></div>
<form className="flex gap-1 my-2" onSubmit={e=>{e.preventDefault();search()}}><input className="grow" value={q} onChange={e=>Q(e.target.value)} placeholder="搜尋地址、消防栓編號或經緯度"/><button aria-label="搜尋"><Search/></button></form>
<div className="flex gap-2"><button className="flex-1" onClick={()=>locate()}><LocateFixed color="#2563eb"/>目前位置</button><button className="active flex-1" onClick={()=>M(modes[1])}><Flame/>{fire?'管理火場':'設定火場'}</button></div>
</header>
<div className="map"><MapView a={{...s,db,center,online,fire,gps,acc,sel,pick,ready:Map,error:Msg,tile:Tile,tap,long,extra:overlay}}/>{tools}
<div className="float banner"><b>{placing?'點選地圖設定火場':measure?'水帶測量':fire?'火場中心':gps?'目前位置':'預設中心 · 臺北市政府'}　{measure?summary:s.r+' m'}</b><div className="sub">{fmt(center)}{(!online||tile)&&' · 無道路底圖'}</div>{notice}{msg&&<button onClick={()=>Msg('')}>{msg} ×</button>}</div>
<div className="float legend"><b className="text-blue-600">●</b> 地下式　<b className="text-red-700">■</b> 地上式　⚠ 待核對</div></div>
<section className={open?'open':''}><div className="flex items-center gap-2"><h2 className="grow">{measure?'水帶佈線':'附近消防栓'} <span className="red">{!measure&&list.length}</span></h2><small>{measure?'平面估算':'直線距離'}</small><button onClick={()=>M('篩選')}><SlidersHorizontal/>{s.t||'篩選'}</button><button className="mobile" aria-label="展開收合" onClick={()=>O(!open)}>{open?<ChevronDown/>:<ChevronUp/>}</button></div>
{measure?panel:<><div className="flex gap-1 radii my-2">{[50,100,200,300,500,1000].map(r=><button key={r} className={r===s.r?'active':''} onClick={()=>set({r})}>{r===1000?'1 km':r+'m'}</button>)}</div>
<small>北水處供水區 • 新北僅部分涵蓋 · 未確認堪用狀態</small>
{!list.length&&<p>{rows.length?'請擴大半徑或調整篩選。資料可能缺漏，查無紀錄不代表現場沒有水源。':'尚未取得資料'}</p>}
{list.slice(0,max).map(({h,d},i)=><article key={h.id} style={sel===h?{borderColor:'#b91c1c'}:{}}>
<button className="w-full border-0 justify-start p-0" onClick={()=>pick(h)}><span className="sub">#{i+1}</span><span className="text-xl">{d.toFixed(0)} m</span><small>{dir(center,h.p)}</small><span className="grow text-right">{h.warn?'⚠ ':''}{label(h)}</span><span className={h.type==='underground'?'text-blue-600':'red'}>{kind(h)}</span></button>
<div>{h.area} · 門牌未提供</div><small>北水處 · 更新日未提供 · 堪用未確認</small>
<div className="flex gap-2 mt-2"><button className="flex-1" onClick={()=>pick(h)}><MapPin/>定位</button><button className="flex-1" onClick={()=>{Sel(h);M('導航')}}><Navigation/>導航</button><button className="flex-1" onClick={()=>start(h)}><Ruler/>水帶</button></div></article>)}
{max<list.length&&<button onClick={()=>N(max+20)}>查看更多</button>}</>}</section>
<nav>{[MapPinned,Flame,Ruler,Download,Settings].map((Icon,i)=><button key={i} className={mode===i?'red':''} onClick={()=>{if(!i){Measure(false);Place(false);map?.panTo(center)}else if(i===2){Measure(true);Place(false);O(true)}else M(modes[i])}}><Icon/>{modes[i]}</button>)}</nav>
{modal&&<Modal key={modal} title={modal} close={()=>M('')}>
{modal==='圖層'&&layers}{modal==='篩選'&&filters}
{modal===modes[4]&&<>{select('外觀',['跟隨系統','淺色','深色','高對比'],s.theme,theme=>set({theme}))}{num('zoom','預設縮放',9,19)}{filters}{layers}{settings}<button onClick={()=>{S(defaults);D('');localStorage.removeItem('fw')}}>清除設定並恢復預設</button><button onClick={()=>M('資料來源與系統資訊')}>資料來源與系統資訊</button></>}
{modal==='資料來源與系統資訊'&&<><p>v1.0 · 建置 {__BUILD__}</p><a href={meta.url}>臺北自來水事業處 · 官方 CSV</a><p>官方更新日期未提供 · 匯入 {meta.importedAt}</p><p>政府資料開放授權條款第1版 · WGS84 原欄位 · 國土測繪中心界線 · OSM © contributors</p><p>火場與路徑為自訂，距離為系統估算。型式源自官方，無堪用資訊。</p><a href="reports/data-quality.md">資料品質報告</a><h3>{meta.count} 筆 · 有紀錄不代表完整</h3>{Object.entries(meta.coverage).map(([d,v])=><p key={d}>{d}<b>{v||'缺漏'}</b></p>)}</>}
{sel&&['消防栓詳細資訊','導航'].includes(modal)&&<><h2>{label(sel)} · {kind(sel)}</h2>{modal!=='導航'&&<><p>{sel.area} · 門牌未提供</p><p>{sel.id.split('-')[0]}　{fmt(sel.p)}</p><p>火場直線 {fire?meters(sel.p,fire).toFixed(1)+' m':'—'}　GPS 直線 {gps?meters(sel.p,gps).toFixed(1)+' m':'—'}</p><p>未確認堪用狀態 · 管身、出水口口徑及查察日期未提供</p><p>北水處 · 更新日未提供 · 匯入 {meta.importedAt}</p><p>備註　{sel.warn||'未提供'}</p><div className="flex flex-wrap gap-2"><button onClick={()=>copy(fmt(sel.p))}><Copy/>座標</button><button onClick={()=>copy(info)}>複製資訊</button><button onClick={()=>M('分享預覽')}><Share2/>分享</button><button onClick={()=>start(sel)}>水帶起點</button></div></>}
<p>外部導航僅供參考，未確認消防車可通行性。離線可能無法使用。</p>
{[['Google 地圖','https://www.google.com/maps/dir/?api=1&destination='],['Apple 地圖','https://maps.apple.com/?daddr='],['街景','https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=']].map(([t,url])=><a key={t} className="btn" target="_blank" rel="noreferrer" href={url+sel.p}>{t}</a>)}</>}
{dialogs}
</Modal>}
</main>}
