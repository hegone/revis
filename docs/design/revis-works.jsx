import { useState, useEffect, useCallback } from "react";

/* ══════════ TOKENS ══════════ */
const C = {
  bg: "#FAFAF7", bgAlt: "#F3F2EE", surface: "#FFFFFF",
  ink: "#1E293B", inkLight: "#475569", inkMuted: "#94A3B8",
  coral: "#F0625E", coralLight: "#FEF1F0", coralDark: "#D94A47",
  border: "#E8E6E1", borderLight: "#F0EEEA",
  error: "#DC2626", warn: "#F59E0B", success: "#10B981", info: "#3B82F6", purple: "#8B5CF6",
};

const GENRES = [
  { id: "fantasy", label: "판타지", color: C.purple },
  { id: "hunter", label: "헌터물", color: C.coral },
  { id: "regression", label: "회귀물", color: C.info },
  { id: "romance", label: "로맨스", color: "#EC4899" },
  { id: "academy", label: "아카데미", color: C.warn },
  { id: "possession", label: "빙의/환생", color: C.success },
  { id: "martial", label: "무협", color: "#B45309" },
  { id: "modern", label: "현대물", color: C.inkLight },
];

const PLATFORMS = [
  { id: "kakao", label: "카카오페이지", color: "#FEE500", text: "#3C1E1E" },
  { id: "munpia", label: "문피아", color: "#2563EB", text: "#fff" },
  { id: "novelpia", label: "노벨피아", color: "#10B981", text: "#fff" },
  { id: "series", label: "네이버 시리즈", color: "#1EC800", text: "#fff" },
  { id: "ridi", label: "리디", color: "#7C3AED", text: "#fff" },
  { id: "none", label: "미정", color: C.bgAlt, text: C.inkMuted },
];

const STATUSES = {
  serializing: { label: "연재 중", color: C.success },
  preparing: { label: "준비 중", color: C.info },
  hiatus: { label: "휴재", color: C.warn },
  completed: { label: "완결", color: C.inkMuted },
};

const EP_STATUSES = {
  draft: { label: "초안", color: C.inkMuted },
  reviewing: { label: "퇴고 중", color: C.warn },
  ready: { label: "발행 준비", color: C.success },
  published: { label: "발행 완료", color: C.info },
};

/* ══════════ ICONS ══════════ */
const ic = (d, s = 20) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const I = {
  home: ic(<><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></>),
  edit: ic(<><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></>),
  layers: ic(<><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 12-8.58 3.91a2 2 0 0 1-1.66 0L2 12"/></>),
  alert: ic(<><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></>),
  bookmark: ic(<><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></>),
  network: ic(<><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M12 8v4"/><path d="m10 14-3.5 2.5"/><path d="m14 14 3.5 2.5"/></>),
  calendar: ic(<><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></>),
  chart: ic(<><line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/></>),
  settings: ic(<><circle cx="12" cy="12" r="3"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></>),
  search: ic(<><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></>, 16),
  bell: ic(<><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></>, 18),
  plus: ic(<><path d="M5 12h14"/><path d="M12 5v14"/></>),
  plusSm: ic(<><path d="M5 12h14"/><path d="M12 5v14"/></>, 16),
  chevR: ic(<><path d="m9 18 6-6-6-6"/></>, 16),
  chevL: ic(<><path d="m15 18-6-6 6-6"/></>, 16),
  chevD: ic(<><path d="m6 9 6 6 6-6"/></>, 14),
  x: ic(<><path d="M18 6 6 18"/><path d="m6 6 12 12"/></>, 18),
  book: ic(<><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></>),
  pen: ic(<><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></>, 16),
  trash: ic(<><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></>, 16),
  grip: ic(<><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></>, 14),
  upDown: ic(<><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></>, 14),
  up: ic(<><path d="m18 15-6-6-6 6"/></>, 14),
  down: ic(<><path d="m6 9 6 6 6-6"/></>, 14),
  clock: ic(<><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></>, 14),
  more: ic(<><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></>, 16),
  folder: ic(<><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></>),
  lock: ic(<><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></>, 14),
};

/* ══════════ MOCK DATA ══════════ */
const initWorks = [
  {
    id: "w1", title: "그림자 검의 전설", genre: "hunter", platform: "kakao",
    status: "serializing", episodes: 247, chars: 1482000, updatedAt: "2026-02-27",
  },
  {
    id: "w2", title: "회귀자의 서재", genre: "regression", platform: "munpia",
    status: "preparing", episodes: 12, chars: 72000, updatedAt: "2026-02-25",
  },
  {
    id: "w3", title: "아카데미의 열등생", genre: "academy", platform: "novelpia",
    status: "hiatus", episodes: 85, chars: 510000, updatedAt: "2026-01-15",
  },
];

const initEpisodes = [
  { id: "e1", n: 247, title: "그림자가 삼킨 달", chars: 5847, status: "ready", updatedAt: "2026-02-27 14:30" },
  { id: "e2", n: 246, title: "거짓된 동맹", chars: 6102, status: "published", updatedAt: "2026-02-26 18:00" },
  { id: "e3", n: 245, title: "피의 서약", chars: 5433, status: "published", updatedAt: "2026-02-25 18:00" },
  { id: "e4", n: 244, title: "균열의 시작", chars: 5901, status: "published", updatedAt: "2026-02-24 18:00" },
  { id: "e5", n: 243, title: "잊혀진 이름", chars: 5289, status: "published", updatedAt: "2026-02-23 18:00" },
  { id: "e6", n: 242, title: "두 개의 그림자", chars: 6340, status: "published", updatedAt: "2026-02-22 18:00" },
  { id: "e7", n: 241, title: "밤의 끝에서", chars: 5076, status: "published", updatedAt: "2026-02-21 18:00" },
  { id: "e8", n: 240, title: "불꽃의 기억", chars: 5521, status: "published", updatedAt: "2026-02-20 18:00" },
];

/* ══════════ COMPONENTS ══════════ */

/* -- Badge -- */
function Badge({ color, bg, children, style = {} }) {
  return (
    <span style={{
      padding: "3px 9px", borderRadius: 6, fontSize: 11, fontWeight: 600,
      background: bg || `${color}12`, color: color,
      display: "inline-flex", alignItems: "center", gap: 4,
      whiteSpace: "nowrap", ...style,
    }}>{children}</span>
  );
}

/* -- Floating Input -- */
function FloatInput({ label, value, onChange, placeholder = "", ...rest }) {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;
  return (
    <div style={{ position: "relative" }}>
      <label style={{
        position: "absolute", left: 14, top: active ? 7 : 16,
        fontSize: active ? 10 : 13, fontWeight: active ? 600 : 400,
        color: focused ? C.coral : C.inkMuted,
        transition: "all .2s cubic-bezier(.16,1,.3,1)",
        pointerEvents: "none",
      }}>{label}</label>
      <input
        value={value} onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        placeholder={focused ? placeholder : ""}
        style={{
          width: "100%", padding: active ? "22px 14px 8px" : "16px 14px",
          border: `1.5px solid ${focused ? C.coral : C.border}`,
          borderRadius: 10, fontSize: 14, fontWeight: 400,
          background: focused ? C.surface : C.bgAlt,
          color: C.ink, outline: "none", fontFamily: "'Noto Sans KR',sans-serif",
          boxShadow: focused ? `0 0 0 3px rgba(240,98,94,0.08)` : "none",
          transition: "all .2s cubic-bezier(.16,1,.3,1)",
        }}
        {...rest}
      />
    </div>
  );
}

/* -- Pill Select -- */
function PillSelect({ items, value, onChange, columns = 4 }) {
  return (
    <div style={{
      display: "grid", gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 8,
    }}>
      {items.map(item => {
        const sel = value === item.id;
        return (
          <button key={item.id} onClick={() => onChange(item.id)} style={{
            padding: "10px 8px", borderRadius: 10, border: `1.5px solid ${sel ? item.color || C.coral : C.border}`,
            background: sel ? `${item.color || C.coral}10` : C.surface,
            color: sel ? (item.color || C.coral) : C.inkLight,
            fontSize: 13, fontWeight: sel ? 600 : 400, cursor: "pointer",
            fontFamily: "'Noto Sans KR',sans-serif",
            transition: "all .2s cubic-bezier(.16,1,.3,1)",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
          }}>
            {item.dot && <div style={{ width: 6, height: 6, borderRadius: "50%", background: item.color }} />}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

/* ══════════ MAIN ══════════ */
export default function RevisWorksEpisodes() {
  // views: "works" | "episodes"
  const [view, setView] = useState("works");
  const [works, setWorks] = useState(initWorks);
  const [episodes, setEpisodes] = useState(initEpisodes);
  const [activeWork, setActiveWork] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showEpCreate, setShowEpCreate] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // episode id

  // Create work form
  const [fTitle, setFTitle] = useState("");
  const [fGenre, setFGenre] = useState("");
  const [fPlatform, setFPlatform] = useState("");

  // Create episode form
  const [epTitle, setEpTitle] = useState("");

  useEffect(() => { setTimeout(() => setLoaded(true), 80); }, []);

  const a = (d = 0) => ({
    opacity: loaded ? 1 : 0,
    transform: loaded ? "translateY(0)" : "translateY(12px)",
    transition: `all .5s cubic-bezier(.16,1,.3,1) ${d}s`,
  });

  const openWork = (w) => { setActiveWork(w); setView("episodes"); setLoaded(false); setTimeout(() => setLoaded(true), 80); };
  const backToWorks = () => { setView("works"); setActiveWork(null); setLoaded(false); setTimeout(() => setLoaded(true), 80); };

  const createWork = () => {
    if (!fTitle.trim() || !fGenre) return;
    const nw = {
      id: "w" + Date.now(), title: fTitle.trim(), genre: fGenre, platform: fPlatform || "none",
      status: "preparing", episodes: 0, chars: 0, updatedAt: new Date().toISOString().slice(0, 10),
    };
    setWorks(prev => [nw, ...prev]);
    setFTitle(""); setFGenre(""); setFPlatform(""); setShowCreate(false);
  };

  const createEpisode = () => {
    const n = episodes.length > 0 ? Math.max(...episodes.map(e => e.n)) + 1 : 1;
    const ne = {
      id: "e" + Date.now(), n, title: epTitle.trim() || `${n}화`, chars: 0,
      status: "draft", updatedAt: new Date().toLocaleString("ko-KR"),
    };
    setEpisodes(prev => [ne, ...prev]);
    setEpTitle(""); setShowEpCreate(false);
  };

  const deleteEpisode = (id) => {
    setEpisodes(prev => prev.filter(e => e.id !== id));
    setDeleteConfirm(null);
  };

  const moveEp = (idx, dir) => {
    const arr = [...episodes];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    setEpisodes(arr);
  };

  const plan = "free";
  const canCreate = plan === "free" ? works.length < 1 : true;

  return (
    <div style={{
      fontFamily: "'Noto Sans KR',sans-serif", background: C.bg, color: C.ink,
      minHeight: "100vh", display: "flex",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Libre+Bodoni:wght@400;600;700&family=Noto+Sans+KR:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
        *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
        ::selection{background:rgba(240,98,94,.15)}
        .mono{font-family:'JetBrains Mono',monospace}
        .en{font-family:'Libre Bodoni',serif}

        .nav-item{
          display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:10px;
          font-size:13px;font-weight:400;color:${C.inkMuted};cursor:pointer;
          transition:all .2s;text-decoration:none;border:none;background:none;width:100%;
          font-family:'Noto Sans KR',sans-serif;
        }
        .nav-item:hover{background:${C.bgAlt};color:${C.inkLight}}
        .nav-item.active{background:${C.coralLight};color:${C.coral};font-weight:600}
        .nav-item.active svg{stroke:${C.coral}}

        .work-card{
          background:${C.surface};border:1px solid ${C.borderLight};
          border-radius:14px;padding:22px;cursor:pointer;
          transition:all .3s cubic-bezier(.16,1,.3,1);
        }
        .work-card:hover{box-shadow:0 8px 28px rgba(30,41,59,.05);transform:translateY(-2px);border-color:${C.border}}

        .ep-row{
          display:flex;align-items:center;gap:10px;padding:12px 16px;
          border-bottom:1px solid ${C.borderLight};
          transition:background .12s;
        }
        .ep-row:hover{background:${C.bgAlt}}
        .ep-row:last-child{border-bottom:none}

        .icon-btn{
          width:30px;height:30px;border-radius:8px;border:none;background:none;
          display:flex;align-items:center;justify-content:center;cursor:pointer;
          color:${C.inkMuted};transition:all .15s;
        }
        .icon-btn:hover{background:${C.bgAlt};color:${C.inkLight}}
        .icon-btn.danger:hover{background:rgba(220,38,38,.06);color:${C.error}}

        .modal-overlay{
          position:fixed;inset:0;background:rgba(30,41,59,0.18);
          display:flex;align-items:center;justify-content:center;z-index:100;
          animation:fadeIn .2s ease;
        }
        .modal-card{
          background:${C.surface};border-radius:18px;width:100%;max-width:480px;
          box-shadow:0 24px 80px rgba(30,41,59,0.12),0 8px 24px rgba(30,41,59,0.06);
          animation:slideUp .3s cubic-bezier(.16,1,.3,1);
          max-height:90vh;overflow-y:auto;
        }
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes slideUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}

        @media(max-width:900px){
          .sidebar{display:none!important}
          .works-grid{grid-template-columns:1fr!important}
        }
        @media(max-width:640px){
          .main-area{padding:16px!important}
          .top-bar{padding:14px 16px!important}
          .works-grid{grid-template-columns:1fr!important}
          .modal-card{margin:16px;max-width:none}
        }
        @media(prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;transition-duration:.01ms!important}}
      `}</style>

      {/* ═══ Sidebar ═══ */}
      <aside className="sidebar" style={{
        width: 230, minWidth: 230, height: "100vh", position: "sticky", top: 0,
        borderRight: `1px solid ${C.borderLight}`, background: C.surface,
        display: "flex", flexDirection: "column", padding: "20px 14px",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "4px 14px", marginBottom: 28 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 7, background: C.ink,
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#fff", fontWeight: 700, fontSize: 14, fontFamily: "'Libre Bodoni',serif",
          }}>R</div>
          <span className="en" style={{ fontSize: 18, fontWeight: 600, color: C.ink }}>Revis</span>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {[
            { icon: I.home, label: "대시보드" },
            { icon: I.book, label: "내 작품", active: true },
            { icon: I.edit, label: "에디터" },
            { icon: I.layers, label: "코덱스" },
            { icon: I.alert, label: "모순 리포트" },
            { icon: I.bookmark, label: "복선 트래커" },
            { icon: I.network, label: "관계도" },
            { icon: I.calendar, label: "연재 캘린더" },
            { icon: I.chart, label: "집필 통계" },
          ].map((n, i) => (
            <button key={i} className={`nav-item ${n.active ? "active" : ""}`}>
              {n.icon}<span>{n.label}</span>
            </button>
          ))}
        </nav>

        <div style={{ flex: 1 }} />
        <button className="nav-item">{I.settings}<span>설정</span></button>
        <div style={{
          margin: "12px 6px 0", padding: "14px 12px", borderRadius: 10,
          background: C.coralLight, border: "1px solid rgba(240,98,94,0.08)",
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: C.coral, marginBottom: 4 }}>Free 플랜</div>
          <div style={{ fontSize: 11, color: C.inkMuted, lineHeight: 1.5 }}>1작품 제한 · Pro로 업그레이드</div>
        </div>
      </aside>

      {/* ═══ Main ═══ */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>

        {/* Top bar */}
        <header className="top-bar" style={{
          padding: "14px 32px", borderBottom: `1px solid ${C.borderLight}`,
          background: C.surface, display: "flex", alignItems: "center", justifyContent: "space-between",
          position: "sticky", top: 0, zIndex: 10,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {view === "episodes" && (
              <button onClick={backToWorks} style={{
                display: "flex", alignItems: "center", gap: 4, padding: "6px 10px",
                borderRadius: 8, border: "none", background: "none",
                color: C.inkMuted, fontSize: 13, cursor: "pointer", fontFamily: "'Noto Sans KR',sans-serif",
                transition: "color .15s",
              }}
                onMouseEnter={e => e.currentTarget.style.color = C.coral}
                onMouseLeave={e => e.currentTarget.style.color = C.inkMuted}
              >
                {I.chevL} 작품 목록
              </button>
            )}
            <div style={{
              display: "flex", alignItems: "center", gap: 8, padding: "7px 14px",
              background: C.bgAlt, borderRadius: 10, width: 260, color: C.inkMuted, fontSize: 13,
            }}>
              {I.search}<span>검색...</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ position: "relative", cursor: "pointer", color: C.inkMuted }}>
              {I.bell}
              <div style={{
                position: "absolute", top: -2, right: -2, width: 8, height: 8,
                borderRadius: "50%", background: C.coral, border: `2px solid ${C.surface}`,
              }} />
            </div>
            <div style={{
              width: 32, height: 32, borderRadius: 10, background: C.ink,
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer",
            }}>작</div>
          </div>
        </header>

        {/* ═══════════════════════════════ */}
        {/* VIEW: Works List                */}
        {/* ═══════════════════════════════ */}
        {view === "works" && (
          <main className="main-area" style={{ padding: "28px 32px", flex: 1 }}>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24, ...a(0) }}>
              <div>
                <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 3 }}>내 작품</h1>
                <p style={{ fontSize: 13, color: C.inkMuted, fontWeight: 300 }}>
                  {works.length}개의 작품 · Free 플랜 (최대 1작품)
                </p>
              </div>
              <button onClick={() => canCreate ? setShowCreate(true) : null} style={{
                display: "flex", alignItems: "center", gap: 7,
                padding: "10px 20px", borderRadius: 11, border: "none",
                background: canCreate ? C.coral : C.bgAlt,
                color: canCreate ? "#fff" : C.inkMuted,
                fontSize: 13, fontWeight: 600, cursor: canCreate ? "pointer" : "not-allowed",
                fontFamily: "'Noto Sans KR',sans-serif",
                transition: "all .25s cubic-bezier(.16,1,.3,1)",
                opacity: canCreate ? 1 : 0.7,
              }}
                onMouseEnter={e => canCreate && (e.currentTarget.style.transform = "translateY(-1px)")}
                onMouseLeave={e => canCreate && (e.currentTarget.style.transform = "translateY(0)")}
              >
                {canCreate ? I.plusSm : I.lock} 새 작품 만들기
              </button>
            </div>

            {/* Plan limit banner */}
            {!canCreate && (
              <div style={{
                padding: "14px 18px", borderRadius: 12, marginBottom: 18,
                background: "rgba(240,98,94,0.04)", border: `1px solid rgba(240,98,94,0.08)`,
                display: "flex", alignItems: "center", justifyContent: "space-between",
                ...a(0.02),
              }}>
                <div style={{ fontSize: 13, color: C.inkLight, lineHeight: 1.6 }}>
                  무료 플랜의 작품 한도(1개)에 도달했어요. <span style={{ color: C.coral, fontWeight: 600 }}>Pro 플랜</span>으로 업그레이드하면 3작품까지 관리할 수 있어요.
                </div>
                <button style={{
                  padding: "7px 16px", borderRadius: 8, border: "none",
                  background: C.coral, color: "#fff", fontSize: 12, fontWeight: 600,
                  cursor: "pointer", fontFamily: "'Noto Sans KR',sans-serif", whiteSpace: "nowrap", marginLeft: 16,
                }}>업그레이드</button>
              </div>
            )}

            {/* Works Grid */}
            <div className="works-grid" style={{
              display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
              gap: 14,
            }}>
              {works.map((w, i) => {
                const genre = GENRES.find(g => g.id === w.genre);
                const platform = PLATFORMS.find(p => p.id === w.platform);
                const status = STATUSES[w.status];
                return (
                  <div key={w.id} className="work-card" onClick={() => openWork(w)} style={a(0.04 + i * 0.04)}>
                    {/* Top row */}
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
                      <div style={{
                        width: 42, height: 42, borderRadius: 11,
                        background: `${genre?.color || C.inkMuted}10`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        color: genre?.color || C.inkMuted,
                      }}>{I.book}</div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <Badge color={status?.color}>{status?.label}</Badge>
                      </div>
                    </div>

                    {/* Title */}
                    <h3 style={{ fontSize: 16, fontWeight: 700, color: C.ink, marginBottom: 6, lineHeight: 1.4 }}>
                      {w.title}
                    </h3>

                    {/* Tags */}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
                      {genre && <Badge color={genre.color}>{genre.label}</Badge>}
                      {platform && platform.id !== "none" && (
                        <Badge color={C.inkMuted} bg={C.bgAlt}>{platform.label}</Badge>
                      )}
                    </div>

                    {/* Footer stats */}
                    <div style={{
                      display: "flex", alignItems: "center", gap: 16,
                      paddingTop: 14, borderTop: `1px solid ${C.borderLight}`,
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span className="mono" style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>{w.episodes}</span>
                        <span style={{ fontSize: 11, color: C.inkMuted }}>회차</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span className="mono" style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>
                          {(w.chars / 10000).toFixed(1)}
                        </span>
                        <span style={{ fontSize: 11, color: C.inkMuted }}>만 자</span>
                      </div>
                      <span style={{ marginLeft: "auto", fontSize: 11, color: C.inkMuted, display: "flex", alignItems: "center", gap: 3 }}>
                        {I.clock} {w.updatedAt}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Empty / Add card */}
              {works.length === 0 && (
                <div style={{
                  gridColumn: "1 / -1", textAlign: "center", padding: "60px 20px",
                  color: C.inkMuted, ...a(0.05),
                }}>
                  <div style={{ marginBottom: 12, opacity: 0.4 }}>{I.folder}</div>
                  <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 6, color: C.inkLight }}>아직 작품이 없어요</div>
                  <div style={{ fontSize: 13, fontWeight: 300, lineHeight: 1.6 }}>
                    새 작품을 만들어 첫 이야기를 시작해보세요.
                  </div>
                </div>
              )}
            </div>
          </main>
        )}

        {/* ═══════════════════════════════ */}
        {/* VIEW: Episodes List             */}
        {/* ═══════════════════════════════ */}
        {view === "episodes" && activeWork && (
          <main className="main-area" style={{ padding: "28px 32px", flex: 1 }}>
            {/* Work info header */}
            <div style={{ marginBottom: 24, ...a(0) }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                {(() => { const g = GENRES.find(x => x.id === activeWork.genre); return g ? <Badge color={g.color}>{g.label}</Badge> : null; })()}
                {(() => { const p = PLATFORMS.find(x => x.id === activeWork.platform); return p && p.id !== "none" ? <Badge color={C.inkMuted} bg={C.bgAlt}>{p.label}</Badge> : null; })()}
                {(() => { const s = STATUSES[activeWork.status]; return s ? <Badge color={s.color}>{s.label}</Badge> : null; })()}
              </div>
              <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>{activeWork.title}</h1>
              <p style={{ fontSize: 13, color: C.inkMuted, fontWeight: 300 }}>
                {episodes.length}개 회차 · 총 {(episodes.reduce((a, b) => a + b.chars, 0) / 10000).toFixed(1)}만 자
              </p>
            </div>

            {/* Actions bar */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              marginBottom: 16, ...a(0.04),
            }}>
              <div style={{ display: "flex", gap: 8 }}>
                {Object.entries(EP_STATUSES).map(([k, v]) => {
                  const count = episodes.filter(e => e.status === k).length;
                  return (
                    <span key={k} style={{
                      padding: "5px 12px", borderRadius: 8, fontSize: 12, cursor: "pointer",
                      background: C.bgAlt, color: C.inkMuted, fontWeight: 400,
                      transition: "all .15s",
                    }}>
                      {v.label} <span className="mono" style={{ fontSize: 11, fontWeight: 600, color: v.color }}>{count}</span>
                    </span>
                  );
                })}
              </div>
              <button onClick={() => setShowEpCreate(true)} style={{
                display: "flex", alignItems: "center", gap: 6,
                padding: "9px 16px", borderRadius: 10, border: "none",
                background: C.coral, color: "#fff",
                fontSize: 13, fontWeight: 600, cursor: "pointer",
                fontFamily: "'Noto Sans KR',sans-serif",
                transition: "all .25s cubic-bezier(.16,1,.3,1)",
              }}
                onMouseEnter={e => e.currentTarget.style.transform = "translateY(-1px)"}
                onMouseLeave={e => e.currentTarget.style.transform = "translateY(0)"}
              >
                {I.plusSm} 새 회차
              </button>
            </div>

            {/* Episode list */}
            <div style={{
              background: C.surface, border: `1px solid ${C.borderLight}`,
              borderRadius: 14, overflow: "hidden", ...a(0.06),
            }}>
              {/* Table header */}
              <div style={{
                display: "flex", alignItems: "center", gap: 10,
                padding: "10px 16px", borderBottom: `1px solid ${C.borderLight}`,
                background: C.bgAlt, fontSize: 11, fontWeight: 600, color: C.inkMuted,
              }}>
                <span style={{ width: 30 }} />
                <span className="mono" style={{ width: 50 }}>회차</span>
                <span style={{ flex: 1 }}>제목</span>
                <span className="mono" style={{ width: 70, textAlign: "right" }}>글자 수</span>
                <span style={{ width: 80, textAlign: "center" }}>상태</span>
                <span style={{ width: 130, textAlign: "right" }}>수정일</span>
                <span style={{ width: 70 }} />
              </div>

              {/* Rows */}
              {episodes.map((ep, idx) => {
                const st = EP_STATUSES[ep.status];
                return (
                  <div key={ep.id} className="ep-row">
                    {/* Grip / reorder */}
                    <span style={{ width: 30, display: "flex", justifyContent: "center", color: C.inkMuted, opacity: 0.4, cursor: "grab" }}>
                      {I.grip}
                    </span>

                    {/* Number */}
                    <span className="mono" style={{ width: 50, fontSize: 13, fontWeight: 600, color: C.ink }}>
                      {ep.n}화
                    </span>

                    {/* Title */}
                    <span style={{ flex: 1, fontSize: 13, color: C.inkLight, cursor: "pointer" }}
                      onMouseEnter={e => e.currentTarget.style.color = C.coral}
                      onMouseLeave={e => e.currentTarget.style.color = C.inkLight}
                    >
                      {ep.title}
                    </span>

                    {/* Chars */}
                    <span className="mono" style={{ width: 70, fontSize: 12, color: C.inkMuted, textAlign: "right" }}>
                      {ep.chars.toLocaleString()}
                    </span>

                    {/* Status */}
                    <span style={{ width: 80, textAlign: "center" }}>
                      <Badge color={st?.color}>{st?.label}</Badge>
                    </span>

                    {/* Updated */}
                    <span style={{ width: 130, fontSize: 11, color: C.inkMuted, textAlign: "right", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 3 }}>
                      {I.clock} {ep.updatedAt}
                    </span>

                    {/* Actions */}
                    <span style={{ width: 70, display: "flex", gap: 2, justifyContent: "flex-end" }}>
                      <button className="icon-btn" onClick={() => moveEp(idx, -1)} title="위로 이동"
                        style={{ opacity: idx === 0 ? 0.25 : 1 }}>{I.up}</button>
                      <button className="icon-btn" onClick={() => moveEp(idx, 1)} title="아래로 이동"
                        style={{ opacity: idx === episodes.length - 1 ? 0.25 : 1 }}>{I.down}</button>
                      <button className="icon-btn danger" onClick={() => setDeleteConfirm(ep.id)} title="삭제">
                        {I.trash}
                      </button>
                    </span>
                  </div>
                );
              })}

              {episodes.length === 0 && (
                <div style={{ textAlign: "center", padding: "48px 20px", color: C.inkMuted }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: C.inkLight, marginBottom: 6 }}>아직 회차가 없어요</div>
                  <div style={{ fontSize: 13, fontWeight: 300, lineHeight: 1.6 }}>
                    새 회차를 만들어 집필을 시작해보세요.
                  </div>
                </div>
              )}
            </div>
          </main>
        )}
      </div>

      {/* ═══════════════════════════════ */}
      {/* MODAL: Create Work              */}
      {/* ═══════════════════════════════ */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "20px 24px 0",
            }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>새 작품 만들기</h2>
              <button onClick={() => setShowCreate(false)} style={{
                background: "none", border: "none", cursor: "pointer", color: C.inkMuted,
                padding: 4, borderRadius: 6, display: "flex",
              }}>{I.x}</button>
            </div>

            <div style={{ padding: "24px" }}>
              {/* Title */}
              <div style={{ marginBottom: 20 }}>
                <FloatInput label="작품 제목" value={fTitle} onChange={setFTitle} placeholder="예: 그림자 검의 전설" />
              </div>

              {/* Genre */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: C.inkLight, display: "block", marginBottom: 8 }}>장르</label>
                <PillSelect
                  items={GENRES.map(g => ({ ...g, dot: true }))}
                  value={fGenre} onChange={setFGenre} columns={4}
                />
              </div>

              {/* Platform */}
              <div style={{ marginBottom: 24 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: C.inkLight, display: "block", marginBottom: 8 }}>연재 플랫폼 <span style={{ fontWeight: 300, color: C.inkMuted }}>(선택)</span></label>
                <PillSelect
                  items={PLATFORMS}
                  value={fPlatform} onChange={setFPlatform} columns={3}
                />
              </div>

              {/* CTA */}
              <button onClick={createWork} disabled={!fTitle.trim() || !fGenre} style={{
                width: "100%", padding: "13px", borderRadius: 11, border: "none",
                background: fTitle.trim() && fGenre ? C.coral : C.bgAlt,
                color: fTitle.trim() && fGenre ? "#fff" : C.inkMuted,
                fontSize: 14, fontWeight: 600, cursor: fTitle.trim() && fGenre ? "pointer" : "not-allowed",
                fontFamily: "'Noto Sans KR',sans-serif",
                transition: "all .25s cubic-bezier(.16,1,.3,1)",
              }}>
                작품 만들기
              </button>

              <p style={{ fontSize: 11, color: C.inkMuted, textAlign: "center", marginTop: 12, lineHeight: 1.6 }}>
                작품 정보는 나중에 언제든 수정할 수 있어요.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════ */}
      {/* MODAL: Create Episode           */}
      {/* ═══════════════════════════════ */}
      {showEpCreate && (
        <div className="modal-overlay" onClick={() => setShowEpCreate(false)}>
          <div className="modal-card" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "20px 24px 0",
            }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>새 회차</h2>
              <button onClick={() => setShowEpCreate(false)} style={{
                background: "none", border: "none", cursor: "pointer", color: C.inkMuted,
                padding: 4, borderRadius: 6, display: "flex",
              }}>{I.x}</button>
            </div>
            <div style={{ padding: "24px" }}>
              <div style={{ marginBottom: 8 }}>
                <span className="mono" style={{
                  fontSize: 12, color: C.coral, fontWeight: 600,
                  background: C.coralLight, padding: "3px 8px", borderRadius: 6,
                }}>
                  {(episodes.length > 0 ? Math.max(...episodes.map(e => e.n)) + 1 : 1)}화
                </span>
              </div>
              <div style={{ marginBottom: 20 }}>
                <FloatInput
                  label="회차 제목" value={epTitle} onChange={setEpTitle}
                  placeholder="비워두면 회차 번호로 저장됩니다"
                />
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={() => setShowEpCreate(false)} style={{
                  flex: 1, padding: "12px", borderRadius: 10,
                  border: `1.5px solid ${C.border}`, background: "none",
                  color: C.inkLight, fontSize: 13, fontWeight: 500, cursor: "pointer",
                  fontFamily: "'Noto Sans KR',sans-serif",
                }}>취소</button>
                <button onClick={createEpisode} style={{
                  flex: 2, padding: "12px", borderRadius: 10,
                  border: "none", background: C.coral, color: "#fff",
                  fontSize: 13, fontWeight: 600, cursor: "pointer",
                  fontFamily: "'Noto Sans KR',sans-serif",
                  transition: "all .2s",
                }}>만들고 에디터 열기</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════ */}
      {/* MODAL: Delete Confirm           */}
      {/* ═══════════════════════════════ */}
      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="modal-card" style={{ maxWidth: 360 }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: "24px", textAlign: "center" }}>
              <div style={{
                width: 48, height: 48, borderRadius: 14, background: "rgba(220,38,38,0.06)",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 16px", color: C.error,
              }}>{I.trash}</div>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>회차를 삭제할까요?</h3>
              <p style={{ fontSize: 13, color: C.inkMuted, lineHeight: 1.6, marginBottom: 20 }}>
                삭제된 회차는 복구할 수 없어요.<br />원고 내용도 함께 삭제됩니다.
              </p>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={() => setDeleteConfirm(null)} style={{
                  flex: 1, padding: "11px", borderRadius: 10,
                  border: `1.5px solid ${C.border}`, background: "none",
                  color: C.inkLight, fontSize: 13, fontWeight: 500, cursor: "pointer",
                  fontFamily: "'Noto Sans KR',sans-serif",
                }}>취소</button>
                <button onClick={() => deleteEpisode(deleteConfirm)} style={{
                  flex: 1, padding: "11px", borderRadius: 10,
                  border: "none", background: C.error, color: "#fff",
                  fontSize: 13, fontWeight: 600, cursor: "pointer",
                  fontFamily: "'Noto Sans KR',sans-serif",
                }}>삭제</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
