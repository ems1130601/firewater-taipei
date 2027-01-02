import { load, read, save, current } from "./offline";
import { hose } from "./hose";
import leaf from "leaflet";
import { Marker, Polyline, Tooltip } from "react-leaflet";
import { parse, lookup, Result } from "./search";
import { useGps } from "./gps";
import {
  useState as state,
  useMemo,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import {
  Flame,
  MapPinned,
  Settings,
  Ruler,
  Download,
  LocateFixed,
  Layers,
  Plus,
  Minus,
  X,
  Navigation,
  SlidersHorizontal,
  Search,
  ChevronUp,
  Share2,
  Copy,
  ChevronDown,
  MapPin,
} from "lucide-react";
import type L from "leaflet";
import meta from "../public/data/metadata.json";
import {
  H,
  P,
  index,
  decode,
  near,
  dir,
  fmt,
  kind,
  label,
  home,
  meters,
  filter,
} from "./core";
import MapView from "./Map";
declare const __BUILD__: string;
const types = ["", "地上式", "地下式", "型式未知", "官方不可使用"];
const modes = ["水源地圖", "火場模式", "距離測量", "離線資料", "系統設定"];
const defaults = {
  r: 300,
  zoom: 17,
  t: "",
  theme: "跟隨系統",
  dark: false,
  border: false,
  ids: false,
  dist: false,
  rings: false,
  range: true,
  show: true,
  track: false,
  length: 20,
  ratio: 0,
  extra: 0,
};
function Modal({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="flex justify-between items-center">
        <h2>{title}</h2>
        <button aria-label="關閉" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
const sourceName = (h: H) =>
  h.id.startsWith("TWC-") ? "台灣自來水公司" : "臺北自來水事業處";
export default function App() {
  const [s, S] = state<typeof defaults>(() => ({
      ...defaults,
      ...JSON.parse(localStorage.fw || "{}"),
    })),
    [rows, Rows] = state<H[]>([]),
    [map, Map] = state<L.Map>(),
    [modal, M] = state(""),
    [sel, Sel] = state<H>(),
    [open, O] = state(false),
    [max, N] = state(10),
    [district, D] = state(""),
    [source, Source] = state(""),
    [online, Online] = state(navigator.onLine),
    [tile, Tile] = state(false),
    [msg, Msg] = state(""),
    [fire, F] = state<P>(),
    [gps, G] = state<P>(),
    [acc, A] = state(0),
    [q, Q] = state(""),
    [placing, Place] = state(false),
    [measure, Measure] = state(false);
  const set = (patch: Partial<typeof defaults>) => S({ ...s, ...patch });
  const center = fire || gps || home;
  const db = useMemo(
    () =>
      index(
        filter(rows, s.t, district).filter(
          (h) => !source || sourceName(h) === source,
        ),
      ),
    [rows, s.t, district, source],
  );
  const list = useMemo(() => near(db, center, s.r), [db, center, s.r]);
  useEffect(() => {
    localStorage.fw = JSON.stringify(s);
    document.body.className = s.theme;
  }, [s]);
  const [fallback, Fallback] = state(false);
  const [packs, Packs] = state<Awaited<ReturnType<typeof read>>>([]),
    [scope, Scope] = state(""),
    [space, Space] = state("未知"),
    [saving, Saving] = state(false),
    [status, Status] = state("");
  const names = packs.map((a) => a.name);
  const countScope = Object.entries(meta.coverage)
    .filter(([d]) => d.startsWith(scope))
    .reduce((sum, [, v]) => sum + v, 0);
  const stale =
    packs.some((a) => !current(a.version)) ||
    Date.now() - Date.parse(meta.importedAt) > 100 * 86400000;
  useEffect(() => {
    let live = true;
    const change = () => Online(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    async function sync() {
      const saved = await read().catch(() => []);
      if (!live) return;
      Packs(saved);
      if (online) {
        try {
          const all = await load();
          if (live) {
            Rows(all);
            Fallback(false);
            Msg("");
          }
          return;
        } catch {
          if (live) Msg("下載失敗，僅顯示已儲存資料");
        }
      }
      if (live) {
        Fallback(true);
        Rows(saved.flatMap((a) => a.rows));
      }
    }
    sync();
    return () => {
      live = false;
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, [online]);
  useEffect(() => {
    if (modal === modes[3])
      navigator.storage
        ?.estimate?.()
        .then((d) =>
          Space(
            Math.round((d.usage || 0) / 1e6) +
              " / " +
              Math.round((d.quota || 0) / 1e6) +
              " MB",
          ),
        )
        .catch(() => {});
  }, [modal, saving]);
  async function update(remove = false) {
    if (remove && !confirm("確定清除" + (scope || "全部") + "離線點位？"))
      return;
    Saving(true);
    Status("");
    try {
      await save(scope, remove);
      const next = await read();
      Packs(next);
      if (fallback) Rows(next.flatMap((a) => a.rows));
      Status("已完成");
    } catch {
      Status("更新失敗，請檢查連線及裝置空間");
    } finally {
      Saving(false);
    }
  }
  const select = (
    name: string,
    arr: string[],
    v: string,
    on: (x: string) => void,
  ) => (
    <label>
      {name}
      <select value={v} onChange={(e) => on(e.target.value)}>
        {arr.map((x) => (
          <option key={x} value={x}>
            {x || "全部"}
          </option>
        ))}
      </select>
    </label>
  );
  const offlineDialogs = modal === modes[3] && (
    <>
      <p>消防栓離線保存 • 道路底圖需連線</p>
      {select(
        "範圍",
        ["", "臺北市", "新北市", ...Object.keys(meta.coverage).sort()],
        scope,
        Scope,
      )}
      <p>
        {countScope} 筆 · 約 {(countScope * 0.0003).toFixed(2)} MB 儲存
      </p>
      <p>
        下載全區欄位檔約 {(meta.compactBytes / 1e6).toFixed(2)} MB，裝置用量{" "}
        {space}
      </p>
      <p>
        版本 {meta.version} · 官方更新日未提供 · 匯入 {meta.importedAt}
      </p>
      <button
        className="active"
        disabled={saving || !online || !countScope}
        onClick={() => update()}
      >
        下載／更新
      </button>
      <button disabled={saving} onClick={() => update(true)}>
        刪除{scope || "全部"}
      </button>
      <p>{saving ? "更新中" : status}</p>
      <h3>已保存 {names.length} 區</h3>
      {packs.map((a) => (
        <p key={a.name}>
          {a.name} {a.rows.length} 筆 · {a.version}
        </p>
      ))}
      <button onClick={() => M("資料來源與系統資訊")}>涵蓋與缺漏</button>
    </>
  );

  function pick(h: H) {
    Sel(h);
    map?.setView(h.p, 18);
    M("消防栓詳細資訊");
  }
  const check = (k: keyof typeof defaults, name: string) => (
    <label key={k}>
      {name}
      <input
        type="checkbox"
        checked={!!s[k]}
        onChange={(e) => set({ [k]: e.target.checked })}
      />
    </label>
  );
  const num = (
    k: keyof typeof defaults,
    name: string,
    min = 0,
    max = 10000,
  ) => (
    <label>
      {name}
      <input
        type="number"
        value={Number(s[k])}
        min={min}
        max={max}
        onChange={(e) =>
          set({ [k]: Math.max(min, Math.min(max, +e.target.value)) })
        }
      />
    </label>
  );

  const layers = (
    <>
      {check("show", "消防栓")}
      {check("range", "搜尋範圍")}
      {check("rings", "同心圓 100／200／300／500 m")}
      {check("border", "行政區邊界")}
      {check("dark", "深色道路底圖")}
      {check("ids", "消防栓編號")}
      {check("dist", "直線距離標籤")}
      <p>衛星影像尚未設定</p>
    </>
  );
  const filters = (
    <>
      {select("消防栓型式", types, s.t, (t) => set({ t }))}
      {select(
        "行政區",
        ["", ...Object.keys(meta.coverage).sort()],
        district,
        D,
      )}
      {select(
        "資料來源",
        ["", "臺北自來水事業處", "台灣自來水公司"],
        source,
        Source,
      )}
      {num("r", "自訂半徑（公尺）", 1)}
    </>
  );
  const tools = (
    <div className="float tools">
      {[Layers, Plus, Minus, MapPin].map((Icon, i) => (
        <button
          key={i}
          aria-label={["圖層", "放大", "縮小", "回搜尋中心"][i]}
          onClick={() =>
            [
              () => M("圖層"),
              () => map?.zoomIn(),
              () => map?.zoomOut(),
              () => map?.setView(center, s.zoom),
            ][i]()
          }
        >
          <Icon />
        </button>
      ))}
    </div>
  );
  const mode = measure ? 2 : fire || placing ? 1 : 0;
  const [time, Time] = state(""),
    [results, Results] = state<Result[]>([]),
    [matches, Matches] = state<H[]>([]),
    [address, Address] = state(""),
    [query, Query] = state("");
  const focus = useRef(false);
  const [gpsError, setGpsError] = state("");
  const watch = useGps(
    s.track,
    (p) => {
      const loc: P = [p.coords.latitude, p.coords.longitude];
      G(loc);
      A(p.coords.accuracy);
      Time(
        new Date(p.timestamp).toLocaleTimeString("zh-TW", { hour12: false }),
      );
      setGpsError("");
      if (focus.current && !fire && !placing && !measure && !sel)
        map?.setView(loc, s.zoom);
      focus.current = false;
    },
    (e) => {
      focus.current = false;
      setGpsError(
        e.code === 1
          ? "定位被拒，請在網站權限允許位置後重試"
          : e.code === 3
            ? "定位逾時，請重試或手動選點"
            : "定位失敗，請確認裝置定位已開啟",
      );
    },
  );
  useEffect(() => {
    if (map) locate(true);
  }, [map]);
  function locate(auto = false) {
    setGpsError("");
    if (!auto && !fire && !measure && !placing) Sel(undefined);
    focus.current = true;
    watch.locate();
  }
  function incident(p: P, name = "") {
    focus.current = false;
    End(false);
    Path([]);
    F(p);
    Address(name);
    Place(false);
    Measure(false);
    Sel(undefined);
    M("");
    Msg("");
    map?.setView(p, s.zoom);
  }
  function long(p: P) {
    if (!measure) incident(p);
  }
  function tap(p: P) {
    if (placing) incident(p);
    else if (measure) addPoint(p);
  }
  function search() {
    const text = q.trim();
    if (!text) return;
    const p = parse(text);
    Query(text);
    Results(p ? [{ p, name: "座標（可能為分享地圖中心）" }] : []);
    Matches(
      p
        ? []
        : rows
            .filter((h) =>
              [label(h), h.num, h.id.split("-")[0], h.area].some((v) =>
                v?.toUpperCase().includes(text.toUpperCase()),
              ),
            )
            .slice(0, 40),
    );
    M("搜尋結果");
  }
  const [busy, Busy] = state(false),
    [failed, Failed] = state("");
  async function remote() {
    Busy(true);
    Failed("");
    try {
      const data = await lookup(query);
      Results(data);
      if (!data.length) Failed("查無結果，請手動選點");
    } catch {
      Failed("定位服務無法使用或查詢過快，請稍後再試或手動選點");
    } finally {
      Busy(false);
    }
  }
  const manual = () => {
    M("");
    O(false);
    Place(true);
    Measure(false);
  };
  const notice = (
    <>
      {watch.pending && <div role="status">定位中，請允許位置存取</div>}
      {gpsError && !fire && !placing && !measure && (
        <div role="alert" className="red">
          {gpsError}
        </div>
      )}
      {gps && (
        <div className={acc > 50 ? "red" : "sub"}>
          GPS ±{Math.ceil(acc)} m · {time} {acc > 50 && "誤差偏大"}
          {watch.running && <button onClick={watch.stop}>停止追蹤</button>}
        </div>
      )}
      {placing && <button onClick={() => Place(false)}>取消</button>}
    </>
  );
  const searchBox = (
    <form
      className="flex gap-1 my-2"
      onSubmit={(e) => {
        e.preventDefault();
        Failed("");
        search();
      }}
    >
      <input
        className="grow"
        value={q}
        onChange={(e) => Q(e.target.value)}
        placeholder="搜尋地址、消防栓編號或經緯度"
      />
      <button aria-label="搜尋">
        <Search />
      </button>
    </form>
  );
  const fireDialogs = (
    <>
      {modal === modes[1] && (
        <>
          {searchBox}
          <p>
            {fire
              ? address + " " + fmt(fire)
              : "搜尋後核對位置，或長按地圖。橘色火焰可拖曳。"}
          </p>
          <div className="flex flex-wrap gap-2">
            <button className="active" onClick={manual}>
              地圖選點
            </button>
            <button
              onClick={() => {
                if (gps) incident(gps);
                else {
                  M("");
                  locate();
                }
              }}
            >
              {gps ? "使用 GPS ±" + Math.ceil(acc) + "m" : "取得 GPS"}
            </button>
            {fire && (
              <>
                <button
                  onClick={() => {
                    Path([]);
                    End(false);
                    F(undefined);
                    Address("");
                    Place(false);
                    M("");
                    map?.setView(gps || home, s.zoom);
                  }}
                >
                  解除火場
                </button>
                <button onClick={() => M("分享預覽")}>分享火場</button>
              </>
            )}
          </div>
        </>
      )}
      {modal === "搜尋結果" && (
        <>
          <p>{query} · 結果可能偏離門牌，請核對後設定</p>
          {matches.map((h) => (
            <button key={h.id} onClick={() => pick(h)}>
              {label(h)} {h.area}
            </button>
          ))}
          {results.map(({ name, p }, i) => (
            <article key={i}>
              {name}
              <p>{fmt(p)}</p>
              <button
                onClick={() => {
                  map?.setView(p, 18);
                  M("");
                  O(false);
                  Place(true);
                }}
              >
                移至地圖核對
              </button>
              <button
                className="active"
                onClick={() => incident(p, parse(query) ? "" : name)}
              >
                確認設為火場
              </button>
            </article>
          ))}
          {!parse(query) &&
            (!online ? (
              <p>離線僅可搜尋已下載編號與里別</p>
            ) : /^https?:/.test(query) ? (
              <p>無座標短網址無法解析，請貼上經緯度</p>
            ) : (
              <>
                <p>
                  本機僅有編號和里別。外部查詢將送出搜尋文字至
                  Nominatim，請勿輸入敏感或個人資料。© OpenStreetMap
                  contributors
                </p>
                <button disabled={busy} onClick={remote}>
                  {busy ? "查詢中" : "同意並查詢公開地址"}
                </button>
                <p>{failed}</p>
              </>
            ))}
          <button onClick={manual}>地圖選點</button>
        </>
      )}
    </>
  );
  const fireLayer = fire && (
    <>
      <Marker
        position={fire}
        draggable
        zIndexOffset={900}
        icon={leaf.divIcon({
          className: "pin fire",
          html: '<svg width="24" height="26" viewBox="0 0 24 24" fill="white"><path d="M12 1C16 9 22 10 20 17A8.5 8.5 0 0 1 4 15Q4 11 8 7L9 12Q13 8 12 1"/></svg>',
          iconSize: [38, 38],
        })}
        eventHandlers={{
          dragend: (e) => {
            const p = e.target.getLatLng();
            if (measure) {
              F([p.lat, p.lng]);
              Address("");
            } else incident([p.lat, p.lng]);
          },
        }}
      />
      {list[0] && (
        <Polyline
          interactive={false}
          positions={[fire, list[0].h.p]}
          color="#ea580c"
          dashArray="4 5"
        >
          <Tooltip permanent>{list[0].d.toFixed(0)} m 直線</Tooltip>
        </Polyline>
      )}
    </>
  );

  const [path, Path] = state<P[]>([]),
    [end, End] = state(false),
    [feedback, Feedback] = state("");
  const points = end && fire ? [...path, fire] : path;
  const { parts, total, count, estimate } = hose(points, s);
  const summary = total.toFixed(1) + " m · " + count + " 條";
  function start(h: H) {
    Sel(h);
    Measure(true);
    Place(false);
    Path([h.p]);
    End(!!fire);
    M("");
    O(true);
    if (fire) map?.fitBounds([h.p, fire], { padding: [55, 55], maxZoom: 18 });
    else map?.setView(h.p, 18);
  }
  function addPoint(p: P) {
    Path([...path, p]);
  }
  const overlay = (
    <>
      {fireLayer}
      {measure && (
        <>
          <Polyline
            positions={points}
            interactive={false}
            color="#7c3aed"
            weight={5}
          />
          {path.map((p, i) => (
            <Marker
              draggable
              key={i}
              position={p}
              zIndexOffset={1000}
              icon={leaf.divIcon({
                className: "pin node",
                html: String(i + 1),
                iconSize: [26, 26],
              })}
              eventHandlers={{
                dragend: (e) => {
                  const pos = e.target.getLatLng();
                  Path(path.map((x, j) => (j === i ? [pos.lat, pos.lng] : x)));
                },
              }}
            />
          ))}
        </>
      )}
    </>
  );
  const settings = (
    <>
      <h3>水帶設定</h3>
      <div className="flex gap-1">
        {[10, 15, 20, 25, 30].map((length) => (
          <button
            key={length}
            className={s.length === length ? "active" : ""}
            onClick={() => set({ length })}
          >
            {length}m
          </button>
        ))}
      </div>
      {num("length", "每條長度（公尺）", 1)}
      {num("ratio", "預留 %")}
      {num("extra", "額外公尺")}
    </>
  );
  const panel = (
    <>
      <h2>{summary}</h2>
      <p>
        選栓作起點或點圖開始，拖曳節點調整。
        {end && fire ? "點圖新增中繼點。" : ""}
      </p>
      <div className="flex gap-1 flex-wrap">
        <button onClick={() => Path(path.slice(0, -1))}>撤銷</button>
        <button
          onClick={() => {
            Path([]);
            End(false);
          }}
        >
          清除
        </button>
        {fire && (
          <button className={end ? "active" : ""} onClick={() => End(!end)}>
            終點接火場
          </button>
        )}
        <button onClick={() => M("分享預覽")}>分享</button>
        <button onClick={() => Measure(false)}>結束</button>
      </div>
      <p>
        {parts.map((v, i) => "第" + (i + 1) + "段 " + v.toFixed(1) + " m　")}
      </p>
      <p>
        直線{" "}
        {parts.length
          ? meters(points[0], points[points.length - 1]).toFixed(1)
          : 0}{" "}
        m · 含預留 {estimate.toFixed(1)} m
      </p>
      <article>{settings}</article>
      僅平面估算，未計高低差、樓層、彎曲、障礙、摩擦損失、水壓及出水量，無法判定供水能力。依現場及勤務規範判斷。
    </>
  );
  useEffect(() => {
    document.querySelector("section")?.scrollTo(0, 0);
    document.getElementById("sheet-content")?.scrollTo(0, 0);
  }, [measure, fire, s.r, s.t, district]);
  const version = fallback
    ? Array.from(new Set(packs.map((p) => p.version))).join("、") || "未下載"
    : meta.version;
  const info = sel
    ? [
        label(sel),
        kind(sel),
        sel.area,
        fmt(sel.p),
        "未確認堪用狀態",
        sourceName(sel),
      ].join(" ")
    : "";
  const share = [
    fire && "火場 " + address + " " + fmt(fire),
    s.r + " m 半徑",
    info,
    fire && sel && "直線 " + meters(fire, sel.p).toFixed(1) + " m",
    parts.length > 0 && "手動路徑 " + total.toFixed(1) + " m",
    "資料 " + version,
  ]
    .filter(Boolean)
    .join("\n");
  const link =
    location.origin + location.pathname + "#" + encodeURIComponent(share);
  async function copy(t: string) {
    try {
      await navigator.clipboard.writeText(t);
      Feedback("已複製");
      setTimeout(() => Feedback(""), 1800);
    } catch {
      Feedback("複製失敗，請手動選取");
    }
  }
  const dialogs = (
    <>
      {fireDialogs}
      {offlineDialogs}
      {feedback && <p>{feedback}</p>}
      {modal === "分享預覽" && (
        <>
          <p style={{ whiteSpace: "pre-line" }}>{share}</p>
          <p>確認內容可公開再分享。連結開啟文字摘要。</p>
          <button onClick={() => copy(share)}>複製文字</button>
          <button onClick={() => copy(link)}>複製連結</button>
          {"share" in navigator && (
            <button
              onClick={() => navigator.share({ text: share }).catch(() => {})}
            >
              確認分享
            </button>
          )}
        </>
      )}
      {modal === "收到的分享（未核實）" && (
        <p style={{ whiteSpace: "pre-line" }}>
          {decodeURIComponent(location.hash.slice(1))}
        </p>
      )}
    </>
  );
  useEffect(() => {
    if (location.hash) {
      try {
        decodeURIComponent(location.hash);
        M("收到的分享（未核實）");
      } catch {
        Msg("無效連結");
      }
    }
  }, []);
  return (
    <main>
      <header>
        <div className="flex gap-2 items-center">
          <div className="logo">
            <Flame size={27} fill="white" strokeWidth={1} />
          </div>
          <div className="grow">
            <div className="brand">
              Fire<span className="red">Water</span>{" "}
              <span className="text-sm tracking-normal">雙北消防水源通</span>
            </div>
            <small>救災輔助，不能取代官方系統及現場確認</small>
          </div>
          <button
            className="border-0 flex-col gap-0 p-0"
            onClick={() => M(modes[3])}
          >
            <span className={online ? "online" : "online disconnected"}>
              {online ? "● 線上" : "○ 離線"}
            </span>
            <small>
              {saving
                ? "更新中"
                : !packs.length
                  ? "未下載"
                  : stale
                    ? "可能過期"
                    : "已存" + packs.length + "區"}
            </small>
          </button>
        </div>
        <form
          className="flex gap-1 my-2"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <input
            className="grow"
            value={q}
            onChange={(e) => Q(e.target.value)}
            placeholder="搜尋地址、消防栓編號或經緯度"
          />
          <button aria-label="搜尋">
            <Search />
          </button>
        </form>
        <div className="flex gap-2">
          <button
            className="flex-1"
            aria-label="目前位置"
            onClick={() => locate()}
          >
            <LocateFixed color="#2563eb" />
            {watch.pending ? "定位中…" : gpsError ? "重新定位" : "目前位置"}
          </button>
          <button className="active flex-1" onClick={() => M(modes[1])}>
            <Flame />
            {fire ? "管理火場" : "設定火場"}
          </button>
        </div>
      </header>
      <div className="map">
        <MapView
          a={{
            ...s,
            db,
            center,
            noTiles: tile,
            online,
            fire,
            gps,
            acc,
            sel,
            pick,
            ready: Map,
            error: Msg,
            tile: Tile,
            tap,
            long,
            extra: overlay,
          }}
        />
        {tools}
        <div className="float banner">
          <b>
            {placing
              ? "點選地圖設定火場"
              : measure
                ? "水帶測量"
                : fire
                  ? "火場中心"
                  : gps
                    ? "目前位置"
                    : "預設中心 · 臺北市政府"}
            　{measure ? summary : s.r + " m"}
          </b>
          <div className="sub">
            {fmt(center)}
            {(!online || tile) && " · 無道路底圖"}
          </div>
          {!online && !list.length && <div>目前區域可能未下載</div>}
          {notice}
          {msg && <button onClick={() => Msg("")}>{msg} ×</button>}
        </div>
        <div className="float legend" hidden={measure}>
          <b className="text-blue-600">●</b> 地下式　
          <b className="text-red-700">■</b> 地上式　⚠ 待核對
        </div>
      </div>
      <section className={open ? "open" : ""}>
        <div className="sheet-head">
          <button
            className="sheet-toggle"
            aria-expanded={open}
            aria-controls="sheet-content"
            onClick={() => O(!open)}
          >
            <strong>
              {measure ? "水帶佈線" : "附近消防栓"}{" "}
              {!measure && <span className="red">{list.length}</span>}
            </strong>
            <small>
              {measure
                ? summary
                : (fire ? "火場 · " : gps ? "" : "預設 · ") + s.r + " m"}
            </small>
            {open ? <ChevronDown /> : <ChevronUp />}
          </button>
          {placing && <button onClick={() => Place(false)}>取消選點</button>}
        </div>
        <div className="sheet-alert">
          {placing ? (
            "點選地圖設定火場"
          ) : !fire && !measure && gpsError ? (
            <span role="alert">{gpsError}</span>
          ) : gps && acc > 50 ? (
            "GPS 誤差偏大 ±" + Math.ceil(acc) + " m"
          ) : null}
          {msg && <button onClick={() => Msg("")}>{msg} ×</button>}
        </div>
        <div id="sheet-content">
          <div className="mobile-info">
            <small>
              {placing
                ? "選點中"
                : fire
                  ? "火場中心"
                  : gps
                    ? "目前位置"
                    : "預設中心 · 臺北市政府"}
              　{fmt(center)}
              {(!online || tile) && " · 無道路底圖"}
              {gps && (
                <>
                  <br />
                  GPS ±{Math.ceil(acc)} m · {time}
                </>
              )}
              {!online && !list.length && " · 目前區域可能未下載"}
            </small>
            {watch.running && <button onClick={watch.stop}>停止追蹤</button>}
          </div>
          <div className="flex items-center gap-2">
            <h2 className="grow">
              {measure ? "水帶佈線" : "附近消防栓"}{" "}
              <span className="red">{!measure && list.length}</span>
            </h2>
            <small>{measure ? "平面估算" : "直線距離"}</small>
            <button onClick={() => M("篩選")}>
              <SlidersHorizontal />
              {s.t || "篩選"}
            </button>
          </div>
          {measure ? (
            panel
          ) : (
            <>
              <div className="flex gap-1 radii my-2">
                {[50, 100, 200, 300, 500, 1000].map((r) => (
                  <button
                    key={r}
                    className={r === s.r ? "active" : ""}
                    onClick={() => set({ r })}
                  >
                    {r === 1000 ? "1 km" : r + "m"}
                  </button>
                ))}
              </div>
              <small>雙北 41 區有紀錄，不保證完整 · 未確認堪用狀態</small>
              {!list.length && (
                <p>
                  {rows.length
                    ? "請擴大半徑或調整篩選。資料可能缺漏，查無紀錄不代表現場沒有水源。"
                    : "尚未取得資料"}
                </p>
              )}
              {list.slice(0, max).map(({ h, d }, i) => (
                <article
                  key={h.id}
                  style={sel === h ? { borderColor: "#b91c1c" } : {}}
                >
                  <button
                    className="w-full border-0 justify-start p-0"
                    onClick={() => pick(h)}
                  >
                    <span className="sub">#{i + 1}</span>
                    <span className="text-xl">{d.toFixed(0)} m</span>
                    <small>{dir(center, h.p)}</small>
                    <span
                      className="grow text-right"
                      style={{ overflowWrap: "anywhere", minWidth: 0 }}
                    >
                      {h.warn ? "⚠ " : ""}
                      {h.sheet ? label(h) : "…" + label(h).slice(-8)}
                    </span>
                    <span
                      className={
                        h.type === "underground"
                          ? "text-blue-600"
                          : h.type === "unknown"
                            ? "sub"
                            : "red"
                      }
                    >
                      {kind(h)}
                    </span>
                  </button>
                  <div>{h.area} · 門牌未提供</div>
                  <small>{sourceName(h)} · 更新日未提供 · 堪用未確認</small>
                  <div className="flex gap-2 mt-2">
                    <button className="flex-1" onClick={() => pick(h)}>
                      <MapPin />
                      定位
                    </button>
                    <button
                      className="flex-1"
                      onClick={() => {
                        Sel(h);
                        M("導航");
                      }}
                    >
                      <Navigation />
                      導航
                    </button>
                    <button className="flex-1" onClick={() => start(h)}>
                      <Ruler />
                      水帶
                    </button>
                  </div>
                </article>
              ))}
              {max < list.length && (
                <button onClick={() => N(max + 20)}>查看更多</button>
              )}
            </>
          )}
        </div>
      </section>
      <nav>
        {[MapPinned, Flame, Ruler, Download, Settings].map((Icon, i) => (
          <button
            key={i}
            className={mode === i ? "red" : ""}
            onClick={() => {
              if (!i) {
                Measure(false);
                Place(false);
                map?.panTo(center);
              } else if (i === 2) {
                Measure(true);
                Place(false);
                O(true);
              } else M(modes[i]);
            }}
          >
            <Icon />
            {modes[i]}
          </button>
        ))}
      </nav>
      {modal && (
        <Modal key={modal} title={modal} close={() => M("")}>
          {modal === "圖層" && (
            <>
              <p className="mobile-key">下　地下式　　上　地上式　　⚠ 待核對</p>
              {layers}
            </>
          )}
          {modal === "篩選" && filters}
          {modal === modes[4] && (
            <>
              {select(
                "外觀",
                ["跟隨系統", "淺色", "深色", "高對比"],
                s.theme,
                (theme) => set({ theme }),
              )}
              {num("zoom", "預設縮放", 9, 19)}
              {filters}
              {layers}
              <button onClick={() => M(modes[3])}>離線資料管理</button>
              {check("track", "下次定位持續追蹤")}
              {settings}
              <button
                onClick={() => {
                  S(defaults);
                  D("");
                  Source("");
                  localStorage.removeItem("fw");
                }}
              >
                清除設定並恢復預設
              </button>
              <button onClick={() => M("資料來源與系統資訊")}>
                資料來源與系統資訊
              </button>
            </>
          )}
          {modal === "資料來源與系統資訊" && (
            <>
              <p>v1.1 · 建置 {__BUILD__}</p>
              <a href={meta.url}>
                臺北自來水事業處 · 官方 CSV（{meta.north} 筆）
              </a>
              <p>
                <a href={meta.twurl}>
                  台灣自來水公司 · 新北市 ZIP（{meta.twcount} 筆）
                </a>
              </p>
              <p>官方更新日期未提供 · 匯入 {meta.importedAt}</p>
              <p>
                政府資料開放授權條款第1版 · 北水處 WGS84、台水 TWD97 二度分帶轉
                WGS84 · 國土測繪中心界線 · OSM © contributors
              </p>
              <p>
                火場與路徑為自訂，距離為系統估算。型式源自官方，無堪用資訊。
              </p>
              <a href="reports/data-quality.md">資料品質報告</a>
              <h3>{meta.count} 筆 · 有紀錄不代表完整</h3>
              {Object.entries(meta.coverage).map(([d, v]) => (
                <p key={d}>
                  {d}
                  <b>{v || "缺漏"}</b>
                </p>
              ))}
            </>
          )}
          {sel && ["消防栓詳細資訊", "導航"].includes(modal) && (
            <>
              <h2>
                {label(sel)} · {kind(sel)}
              </h2>
              {modal !== "導航" && (
                <>
                  <p>{sel.area} · 門牌未提供</p>
                  <p>
                    {sel.sheet ? sel.id.split("-")[0] : ""}　{fmt(sel.p)}
                  </p>
                  <p>
                    火場直線{" "}
                    {fire ? meters(sel.p, fire).toFixed(1) + " m" : "—"}　GPS
                    直線 {gps ? meters(sel.p, gps).toFixed(1) + " m" : "—"}
                  </p>
                  <p>未確認堪用狀態 · 管身、出水口口徑及查察日期未提供</p>
                  <p>
                    {sourceName(sel)} · 更新日未提供 · 匯入{" "}
                    {fallback
                      ? packs.find((a) => sel.area.startsWith(a.name))
                          ?.importedAt || "未提供"
                      : meta.importedAt}
                  </p>
                  <p>備註　{sel.warn || "未提供"}</p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => copy(fmt(sel.p))}>
                      <Copy />
                      座標
                    </button>
                    <button onClick={() => copy(info)}>複製資訊</button>
                    <button onClick={() => M("分享預覽")}>
                      <Share2 />
                      分享
                    </button>
                    <button onClick={() => start(sel)}>水帶起點</button>
                  </div>
                </>
              )}
              <p>外部導航僅供參考，未確認消防車可通行性。離線可能無法使用。</p>
              {[
                [
                  "Google 地圖",
                  "https://www.google.com/maps/dir/?api=1&destination=",
                ],
                ["Apple 地圖", "https://maps.apple.com/?daddr="],
                [
                  "街景",
                  "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=",
                ],
              ].map(([t, url]) => (
                <a
                  key={t}
                  className="btn"
                  target="_blank"
                  rel="noreferrer"
                  href={url + sel.p}
                >
                  {t}
                </a>
              ))}
            </>
          )}
          {dialogs}
        </Modal>
      )}
    </main>
  );
}

