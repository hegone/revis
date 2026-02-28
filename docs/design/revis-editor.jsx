import { useState, useEffect, useRef, useCallback, useMemo } from "react";

/* ═══ TOKENS ═══ */
const C = {
  bg:"#FAFAF7",bgAlt:"#F3F2EE",surface:"#FFFFFF",
  ink:"#1E293B",inkLight:"#475569",inkMuted:"#94A3B8",
  coral:"#F0625E",coralLight:"#FEF1F0",coralDark:"#D94A47",
  border:"#E8E6E1",borderLight:"#F0EEEA",
  error:"#DC2626",warn:"#F59E0B",success:"#10B981",info:"#3B82F6",purple:"#8B5CF6",
};

/* ═══ ICONS ═══ */
const ic=(d,s=20)=><svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const I={
  chevD:ic(<path d="m6 9 6 6 6-6"/>,14),
  search:ic(<g><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></g>,15),
  save:ic(<g><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></g>,15),
  clock:ic(<g><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></g>,13),
  check:ic(<path d="M20 6 9 17l-5-5"/>,13),
  checkCir:ic(<g><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></g>,13),
  alert:ic(<g><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></g>,15),
  bookmark:ic(<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>,15),
  layers:ic(<g><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 12-8.58 3.91a2 2 0 0 1-1.66 0L2 12"/></g>,15),
  edit:ic(<g><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></g>,15),
  panelR:ic(<g><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/></g>,15),
  panelL:ic(<g><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/></g>,15),
  history:ic(<g><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></g>,15),
  focus:ic(<g><circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/></g>,15),
  target:ic(<g><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></g>,13),
  x:ic(<g><path d="M18 6 6 18"/><path d="m6 6 12 12"/></g>,13),
  loader:ic(<path d="M21 12a9 9 0 1 1-6.219-8.56"/>,13),
  alertSm:ic(<g><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></g>,13),
  play:ic(<polygon points="6 3 20 12 6 21 6 3"/>,12),
  pause:ic(<g><rect width="4" height="16" x="6" y="4"/><rect width="4" height="16" x="14" y="4"/></g>,12),
  plus:ic(<g><path d="M5 12h14"/><path d="M12 5v14"/></g>,14),
  zap:ic(<path d="M13 2 3 14h9l-1 10 10-12h-9l1-10z"/>,14),
  back:ic(<g><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></g>,16),
  bold:ic(<path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8"/>,14),
  italic:ic(<g><line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/></g>,14),
  underline:ic(<g><path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" x2="20" y1="20" y2="20"/></g>,14),
  strike:ic(<g><path d="M16 4H9a3 3 0 0 0-2.83 4"/><path d="M14 12a4 4 0 0 1 0 8H6"/><line x1="4" x2="20" y1="12" y2="12"/></g>,14),
  alignL:ic(<g><line x1="21" x2="3" y1="6" y2="6"/><line x1="15" x2="3" y1="12" y2="12"/><line x1="17" x2="3" y1="18" y2="18"/></g>,14),
  alignC:ic(<g><line x1="21" x2="3" y1="6" y2="6"/><line x1="17" x2="7" y1="12" y2="12"/><line x1="19" x2="5" y1="18" y2="18"/></g>,14),
  alignR:ic(<g><line x1="21" x2="3" y1="6" y2="6"/><line x1="21" x2="9" y1="12" y2="12"/><line x1="21" x2="7" y1="18" y2="18"/></g>,14),
  quote:ic(<g><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V21z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3z"/></g>,14),
  hrule:ic(<path d="M5 12h14"/>,14),
  settings:ic(<g><circle cx="12" cy="12" r="3"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></g>,14),
  download:ic(<g><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></g>,14),
  type:ic(<g><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/></g>,14),
  indent:ic(<g><polyline points="3 8 7 12 3 16"/><line x1="21" x2="11" y1="12" y2="12"/><line x1="21" x2="11" y1="6" y2="6"/><line x1="21" x2="11" y1="18" y2="18"/></g>,14),
};

/* ═══ CONSTANTS ═══ */
const STATUSES=[
  {id:"draft",label:"초안",color:C.inkMuted},
  {id:"reviewing",label:"퇴고 중",color:C.warn},
  {id:"proofread",label:"교정 완료",color:C.purple},
  {id:"ready",label:"발행 준비",color:C.success},
  {id:"published",label:"발행 완료",color:C.info},
];
const FONTS=[
  {id:"noto-sans",label:"본고딕 (기본)",css:"'Noto Sans KR',sans-serif"},
  {id:"noto-serif",label:"본명조",css:"'Noto Serif KR',serif"},
  {id:"nanummyeongjo",label:"나눔명조",css:"'Nanum Myeongjo',serif"},
];
const FONT_SIZES=[13,14,15,16,17,18,20,22];
const EXPORT_FMTS=[
  {id:"txt",label:"텍스트 (.txt)",icon:"📄",desc:"순수 텍스트",active:true},
  {id:"docx",label:"워드 (.docx)",icon:"📝",desc:"서식 포함",active:false},
  {id:"hwp",label:"한글 (.hwp)",icon:"📘",desc:"한컴오피스",active:false},
];
const SAVE_MS=5000;

/* ═══ MOCK DATA ═══ */
const EP_TEXTS={
  247:`김도현은 무너진 벽 너머를 바라보았다.

달빛이 검은 잔해 위로 쏟아지고 있었다. 한때 거대한 성벽이었던 것이 이제는 먼지와 돌무더기에 불과했다. 그의 검에 아직 남아 있는 진동이 손끝까지 전해졌다.

"...그래서?"

뒤에서 이서연의 목소리가 들렸다. 언제나처럼 냉정한, 그러나 어딘가 피곤함이 묻어나는 목소리.

"봤잖아. 결계가 무너졌어."

"알아. 내가 묻는 건 그게 아니야."

이서연이 다가왔다. 그녀의 은빛 머리카락이 바람에 흩날렸다. 왼쪽 눈 아래의 작은 흉터가 달빛에 드러났다.

"검은 반지. 아직 가지고 있어?"

도현의 오른손이 무의식적으로 주머니 쪽으로 움직였다. 42화에서 처음 발견한 그 반지. 이상한 문양이 새겨진, 차가운 금속의 반지.

"...있어."

도현은 고개를 저었다. 사실 알아낸 것은 있었다. 하지만 그것을 말할 수는 없었다. 아직은.

벽 너머에서 무언가가 움직이는 소리가 들렸다. 두 사람은 동시에 긴장했다.

"셋 세고 간다."

도현이 검을 들어 올렸다. 왼손으로.

그림자가 움직였다. 하나가 아니었다. 도현의 뒤에, 또 하나의 그림자가 일렁이고 있었다. 마치 살아 있는 것처럼.

이서연이 그것을 보았다. 눈이 커졌다.

"도현. 네 그림자—"

"알아."

도현은 대답했다. 짧게. 단호하게.

하지만 그의 목소리에는 미세한 떨림이 있었다. 그것을 이서연도 알아챘을 것이다. 그녀는 항상 그런 것을 놓치지 않으니까.

두 개의 그림자. 그것이 무엇을 의미하는지, 도현은 이미 알고 있었다.

도현은 검을 더 세게 쥐었다.

"가자."`,
  248:"",
  246:`이서연은 웃었다. 아니, 웃음이라고 부르기엔 너무 차가운 것이었다.

"동맹? 그런 말을 네가 하다니."

"상황이 달라졌어."

도현은 탁자 위에 양손을 짚었다. 문서 더미 사이로 눈에 익은 문장이 보였다.

"박현우가 움직이고 있어. 혼자서는 막을 수 없어."`,
  245:`피가 마르기 전에 서약은 완성되어야 했다.

도현은 손바닥의 상처를 내려다보았다. 선명한 붉은 선.

"이걸로 된 거야?"

바람이 불었다. 차가운, 뼈를 에는 듯한 바람이.`,
};
const initEps=[
  {id:"e1",n:248,title:"248화",status:"draft",chars:0},
  {id:"e2",n:247,title:"그림자가 삼킨 달",status:"ready",chars:5847},
  {id:"e3",n:246,title:"거짓된 동맹",status:"published",chars:6102},
  {id:"e4",n:245,title:"피의 서약",status:"published",chars:5433},
  {id:"e5",n:244,title:"균열의 시작",status:"published",chars:5901},
  {id:"e6",n:243,title:"잊혀진 이름",status:"published",chars:5289},
  {id:"e7",n:242,title:"두 개의 그림자",status:"published",chars:6340},
  {id:"e8",n:241,title:"밤의 끝에서",status:"published",chars:5076},
];
const initContras=[
  {id:"c1",sev:"high",type:"팩트 충돌",desc:"김도현은 왼손잡이 설정인데 247화 14문단에서 오른손으로 검술을 펼칩니다.",ep:"247화 · 14문단",status:"open"},
  {id:"c2",sev:"mid",type:"타임라인",desc:"89화에서 화요일 출발 뒤 3일 후가 목요일로 되어 있습니다.",ep:"89화 · 22문단",status:"open"},
  {id:"c3",sev:"low",type:"외모 불일치",desc:"이서연의 머리색이 은빛에서 백금색으로 변경되었습니다.",ep:"243화 · 3문단",status:"open"},
];
const initForeshadow=[
  {id:"f1",title:"검은 반지의 비밀",ep:42,status:"planted",gap:205,memo:"도현이 지하 던전에서 발견한 반지. 문양의 의미가 밝혀져야 함."},
  {id:"f2",title:"이서연의 봉인된 기억",ep:88,status:"hinted",gap:159,memo:"159화에서 잠시 언급. 본격적 회수 필요."},
  {id:"f3",title:"탑의 지하 3층 벽화",ep:190,status:"planted",gap:57,memo:"그림자 검사의 전설. 도현의 두 번째 그림자와 연결."},
];
const initCodex=[
  {id:"cx1",name:"김도현",cat:"character",color:C.coral,desc:"주인공. 냉소적 검사. 왼손잡이.",attrs:{외모:"검은 머리, 175cm",성격:"냉소적, 속정 깊음",특이사항:"왼손잡이"},refs:["1화~247화"]},
  {id:"cx2",name:"이서연",cat:"character",color:C.info,desc:"은빛 머리. 왼쪽 눈 아래 흉터.",attrs:{외모:"은빛 머리, 흉터",성격:"냉정, 관찰력"},refs:["15화~247화"]},
  {id:"cx3",name:"검은 반지",cat:"item",color:C.purple,desc:"42화에서 도현이 발견. 이상한 문양.",attrs:{최초등장:"42화",소지자:"김도현"},refs:["42화","120화","247화"]},
];

/* ═══ BADGE ═══ */
const Badge=({color,bg,children,style:s={}})=>(
  <span style={{padding:"2px 7px",borderRadius:5,fontSize:10,fontWeight:600,background:bg||color+"14",color,whiteSpace:"nowrap",lineHeight:"16px",display:"inline-flex",alignItems:"center",...s}}>{children}</span>
);

/* ═══ TOGGLE SWITCH ═══ */
const Toggle=({on,onClick})=>(
  <button onClick={onClick} style={{
    width:32,height:18,borderRadius:9,border:"none",cursor:"pointer",
    background:on?C.coral:C.border,position:"relative",transition:"background .15s",padding:0,
  }}>
    <div style={{
      position:"absolute",top:2,left:on?16:2,width:14,height:14,
      borderRadius:"50%",background:"#fff",boxShadow:"0 1px 2px rgba(0,0,0,0.12)",
      transition:"left .15s",
    }}/>
  </button>
);

/* ═══ DROPDOWN WRAPPER ═══ */
const DD=({open,right,children,style:s={}})=>{
  if(!open)return null;
  return(
    <div style={{
      position:"absolute",top:"calc(100% + 4px)",
      ...(right?{right:0}:{left:0}),
      background:C.surface,border:"1px solid "+C.borderLight,borderRadius:9,
      padding:3,minWidth:140,zIndex:120,boxShadow:"0 8px 24px rgba(30,41,59,0.08)",...s,
    }}>{children}</div>
  );
};

/* ══════════════════════════════════════════ */
/* MAIN COMPONENT                            */
/* ══════════════════════════════════════════ */
export default function RevisEditor(){
  /* ── Layout ── */
  const [leftOpen,setLeftOpen]=useState(true);
  const [rightOpen,setRightOpen]=useState(true);
  const [rightTab,setRightTab]=useState("codex");
  const [focusMode,setFocusMode]=useState(false);

  /* ── Episodes ── */
  const [episodes,setEpisodes]=useState(initEps);
  const [activeN,setActiveN]=useState(247);

  /* ── Editor ── */
  const [texts,setTexts]=useState(EP_TEXTS);
  const text=texts[activeN]||"";
  const [epTitle,setEpTitle]=useState("그림자가 삼킨 달");
  const [editingTitle,setEditingTitle]=useState(false);
  const [epStatus,setEpStatus]=useState("ready");
  const taRef=useRef(null);

  /* ── Formatting ── */
  const [fmtState,setFmtState]=useState({bold:false,italic:false,underline:false,strike:false});
  const [align,setAlign]=useState("left");
  const [fontId,setFontId]=useState("noto-sans");
  const [fontSize,setFontSize]=useState(16);
  const curFont=FONTS.find(f=>f.id===fontId);

  /* ── Doc settings ── */
  const [ds,setDs]=useState({lineHeight:2.15,paraSpace:0.5,indent:0,smartQuotes:true,autoIndent:false,showParaMark:false});

  /* ── Dropdowns ── */
  const [openDD,setOpenDD]=useState(null); // "status"|"versions"|"font"|"size"|"settings"|"export"|null
  const ddRef=useRef(null);

  /* ── Save ── */
  const [saveState,setSaveState]=useState("saved");
  const [lastSaved,setLastSaved]=useState(new Date());
  const [forceErr,setForceErr]=useState(false);
  const forceErrRef=useRef(false);
  useEffect(()=>{forceErrRef.current=forceErr},[forceErr]);
  const saveTimerRef=useRef(null);
  const [toasts,setToasts]=useState([]);
  const toastIdRef=useRef(0);

  /* ── Undo/Redo ── */
  const historyRef=useRef([EP_TEXTS[247]||""]);
  const historyIdxRef=useRef(0);

  /* ── Timer ── */
  const [timerOn,setTimerOn]=useState(true);
  const [wTime,setWTime]=useState(2340);
  const timerRef=useRef(null);

  /* ── Search ── */
  const [epSearch,setEpSearch]=useState("");
  const [cxSearch,setCxSearch]=useState("");

  /* ── Sidebar data ── */
  const [contras,setContras]=useState(initContras);
  const [foreshadow,setForeshadow]=useState(initForeshadow);
  const [expandCx,setExpandCx]=useState(null);
  const [expandFs,setExpandFs]=useState(null);

  /* ── Versions ── */
  const [versions,setVersions]=useState([
    {n:5,trigger:"manual",at:"14:30",chars:5847},
    {n:4,trigger:"status_change",at:"13:15",chars:5420},
    {n:3,trigger:"analysis",at:"12:00",chars:4980},
    {n:2,trigger:"manual",at:"10:45",chars:3200},
    {n:1,trigger:"manual",at:"09:30",chars:1500},
  ]);

  /* ── Computed ── */
  const charsNS=text.replace(/\s/g,"").length;
  const charsFull=text.length;
  const targetC=6000;
  const pct=Math.min(100,Math.round((charsNS/targetC)*100));
  const paras=text.split(/\n\n+/).filter(p=>p.trim()).length;
  const filteredEps=useMemo(()=>episodes.filter(ep=>!epSearch||ep.title.includes(epSearch)||String(ep.n).includes(epSearch)),[episodes,epSearch]);
  const filteredCx=useMemo(()=>initCodex.filter(c=>!cxSearch||c.name.includes(cxSearch)||c.desc.includes(cxSearch)),[cxSearch]);
  const openContras=contras.filter(c=>c.status==="open").length;

  /* ═══ EFFECTS ═══ */
  useEffect(()=>{
    if(timerOn)timerRef.current=setInterval(()=>setWTime(t=>t+1),1000);
    return()=>clearInterval(timerRef.current);
  },[timerOn]);

  useEffect(()=>{
    const h=e=>{if(ddRef.current&&!ddRef.current.contains(e.target))setOpenDD(null)};
    document.addEventListener("mousedown",h);
    return()=>document.removeEventListener("mousedown",h);
  },[]);

  /* ═══ TOAST ═══ */
  const addToast=useCallback((msg,type="success")=>{
    const id=++toastIdRef.current;
    setToasts(prev=>[...prev,{id,msg,type}]);
    setTimeout(()=>setToasts(prev=>prev.filter(t=>t.id!==id)),2500);
  },[]);

  /* ═══ SAVE LOGIC ═══ */
  const triggerSave=useCallback(()=>{
    if(saveTimerRef.current)clearTimeout(saveTimerRef.current);
    setSaveState("dirty");
    saveTimerRef.current=setTimeout(()=>{
      setSaveState("saving");
      setTimeout(()=>{
        if(forceErrRef.current){setSaveState("error");addToast("저장 실패","error")}
        else{setSaveState("saved");setLastSaved(new Date());addToast("저장됐어요")}
      },700);
    },SAVE_MS);
  },[addToast]);

  const manualSave=useCallback(()=>{
    if(saveTimerRef.current)clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    setTimeout(()=>{
      if(forceErrRef.current){setSaveState("error");addToast("저장 실패","error")}
      else{
        setSaveState("saved");setLastSaved(new Date());
        setVersions(prev=>{const nv={n:(prev[0]?.n||0)+1,trigger:"manual",at:new Date().toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"}),chars:charsNS};addToast("저장됐어요 · v"+nv.n);return[nv,...prev]});
      }
    },700);
  },[addToast,charsNS]);

  const manualSaveRef=useRef(manualSave);
  useEffect(()=>{manualSaveRef.current=manualSave},[manualSave]);

  const toggleFmtRef=useRef(null);
  const undoRef=useRef(null);
  const redoRef=useRef(null);

  useEffect(()=>{
    const h=e=>{
      const mod=e.metaKey||e.ctrlKey;
      if(mod&&e.key==="s"){e.preventDefault();manualSaveRef.current?.();return}
      if(mod&&e.key==="b"){e.preventDefault();toggleFmtRef.current?.("bold");return}
      if(mod&&e.key==="i"){e.preventDefault();toggleFmtRef.current?.("italic");return}
      if(mod&&e.key==="u"){e.preventDefault();toggleFmtRef.current?.("underline");return}
      if(mod&&e.shiftKey&&e.key==="x"){e.preventDefault();toggleFmtRef.current?.("strike");return}
      if(mod&&e.key==="z"&&!e.shiftKey){e.preventDefault();undoRef.current?.();return}
      if(mod&&(e.key==="y"||(e.key==="z"&&e.shiftKey))){e.preventDefault();redoRef.current?.();return}
      if(e.key==="Escape"){setOpenDD(null);setEditingTitle(false)}
    };
    document.addEventListener("keydown",h);
    return()=>document.removeEventListener("keydown",h);
  },[]);

  const retrySave=()=>{setForceErr(false);setSaveState("saving");setTimeout(()=>{setSaveState("saved");setLastSaved(new Date());addToast("저장됐어요")},700)};

  /* ═══ TEXT CHANGE ═══ */
  const pushHistory=useCallback((val)=>{
    const h=historyRef.current;
    const idx=historyIdxRef.current;
    historyRef.current=h.slice(0,idx+1).concat(val);
    if(historyRef.current.length>200)historyRef.current=historyRef.current.slice(-200);
    historyIdxRef.current=historyRef.current.length-1;
  },[]);

  const undo=useCallback(()=>{
    if(historyIdxRef.current<=0)return;
    historyIdxRef.current--;
    const val=historyRef.current[historyIdxRef.current];
    setTexts(prev=>({...prev,[activeN]:val}));
  },[activeN]);

  const redo=useCallback(()=>{
    if(historyIdxRef.current>=historyRef.current.length-1)return;
    historyIdxRef.current++;
    const val=historyRef.current[historyIdxRef.current];
    setTexts(prev=>({...prev,[activeN]:val}));
  },[activeN]);

  useEffect(()=>{undoRef.current=undo},[undo]);
  useEffect(()=>{redoRef.current=redo},[redo]);

  const onTextChange=e=>{
    let val=e.target.value;
    // Smart quotes (safe — no lookbehind)
    if(ds.smartQuotes){
      val=val.replace(/(^|[\s(])"(\S)/gm,'$1\u201C$2');
      val=val.replace(/(\S)"/gm,'$1\u201D');
      val=val.replace(/(^|[\s(])'(\S)/gm,'$1\u2018$2');
      val=val.replace(/(\S)'/gm,'$1\u2019');
    }
    setTexts(prev=>({...prev,[activeN]:val}));
    pushHistory(val);
    triggerSave();
  };

  /* ═══ INSERT / FORMAT ═══ */
  const insertAt=(before,after="")=>{
    const ta=taRef.current;if(!ta)return;
    const s=ta.selectionStart,e=ta.selectionEnd,sel=text.substring(s,e);
    const nw=text.substring(0,s)+before+sel+after+text.substring(e);
    setTexts(prev=>({...prev,[activeN]:nw}));triggerSave();
    setTimeout(()=>{ta.focus();const c=s+before.length+(sel?sel.length+after.length:0);ta.setSelectionRange(c,c)},10);
  };
  const toggleFmt=key=>{
    setFmtState(prev=>({...prev,[key]:!prev[key]}));
    const m={bold:"**",italic:"*",underline:"__",strike:"~~"}[key];
    if(m)insertAt(m,m);
  };
  useEffect(()=>{toggleFmtRef.current=toggleFmt});

  /* ═══ EPISODE SWITCH ═══ */
  const switchEp=ep=>{setActiveN(ep.n);setEpTitle(ep.title);setEpStatus(ep.status);setSaveState("saved");if(saveTimerRef.current)clearTimeout(saveTimerRef.current);if(taRef.current)taRef.current.scrollTop=0};
  const changeStatus=st=>{setEpStatus(st);setOpenDD(null);setEpisodes(prev=>prev.map(e=>e.n===activeN?{...e,status:st}:e));addToast("상태: "+STATUSES.find(s=>s.id===st)?.label)};
  const resolveContra=(id,act)=>{setContras(prev=>prev.map(c=>c.id===id?{...c,status:act}:c));addToast(act==="resolved"?"모순 해결됨":"모순 기각됨")};

  const FSTATUS=["planted","hinted","partial_payoff","resolved"];
  const FSLABEL={planted:"설치됨",hinted:"힌트 제공",partial_payoff:"부분 회수",resolved:"완전 회수"};
  const FSCOLOR={planted:C.warn,hinted:C.info,partial_payoff:C.purple,resolved:C.success};

  /* ═══ EXPORT ═══ */
  const exportAs=fmt=>{
    setOpenDD(null);
    const title=epTitle||activeN+"화";
    if(fmt==="txt"){
      const b=new Blob([text],{type:"text/plain;charset=utf-8"});
      const u=URL.createObjectURL(b);const a=document.createElement("a");
      a.href=u;a.download=title+".txt";a.click();URL.revokeObjectURL(u);
      addToast(title+".txt 내보내기 완료");
    }else{addToast(fmt.toUpperCase()+" 내보내기는 백엔드 연동 후 활성화돼요.","error")}
  };

  /* ═══ HELPERS ═══ */
  const fmtTime=s=>{const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60;return h>0?h+"시간 "+m+"분":m+":"+String(sec).padStart(2,"0")};
  const fmtSaved=d=>d.toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
  const siMap={saved:{l:"저장됐어요",c:C.success,i:I.checkCir},saving:{l:"저장 중...",c:C.warn,i:I.loader},error:{l:"저장 실패",c:C.error,i:I.alertSm},dirty:{l:"변경사항 있음",c:C.inkMuted,i:I.edit}};
  const si=siMap[saveState];

  /* ═══════════════ RENDER ═══════════════ */
  return(
    <div style={{fontFamily:"'Noto Sans KR',sans-serif",background:C.bg,color:C.ink,height:"100vh",display:"flex",flexDirection:"column",overflow:"hidden"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Libre+Bodoni:wght@400;700&family=Noto+Sans+KR:wght@300;400;500;600;700&family=Noto+Serif+KR:wght@400;600&family=Nanum+Myeongjo:wght@400;700&family=JetBrains+Mono:wght@400;500&display=swap');
        *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
        ::selection{background:rgba(240,98,94,.15)}
        ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:${C.border};border-radius:4px}
        .mono{font-family:'JetBrains Mono',monospace}
        .ib{width:28px;height:28px;border-radius:7px;border:none;background:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:${C.inkMuted};transition:all .15s;flex-shrink:0}
        .ib:hover{background:${C.bgAlt};color:${C.inkLight}}.ib.on{background:${C.coralLight};color:${C.coral}}
        .ep-item{display:flex;align-items:center;gap:7px;padding:6px 10px;border-radius:7px;cursor:pointer;transition:all .1s;border:none;background:none;width:100%;text-align:left;font-family:'Noto Sans KR',sans-serif;color:${C.inkLight};font-size:12px}
        .ep-item:hover{background:rgba(240,98,94,0.04)}.ep-item.on{background:${C.coralLight};color:${C.coral};font-weight:600}
        .stab{flex:1;padding:8px 0;border:none;background:none;font-size:11px;font-weight:500;color:${C.inkMuted};cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;border-bottom:2px solid transparent;transition:all .15s;font-family:'Noto Sans KR',sans-serif}
        .stab:hover{color:${C.inkLight}}.stab.on{color:${C.coral};border-bottom-color:${C.coral};font-weight:600}
        .editor-ta{width:100%;height:100%;resize:none;border:none;outline:none;background:transparent;font-size:16px;line-height:2.15;color:${C.ink};font-weight:400;font-family:'Noto Sans KR',sans-serif;caret-color:${C.coral};word-break:keep-all;overflow-wrap:break-word;overflow-y:auto}
        .editor-ta::placeholder{color:${C.inkMuted};font-weight:300}
        .tb{height:26px;min-width:26px;padding:0 5px;border-radius:5px;border:none;background:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:${C.inkMuted};transition:all .1s;font-family:'Noto Sans KR',sans-serif;font-size:11px;gap:3px;flex-shrink:0}
        .tb:hover{background:${C.bgAlt};color:${C.inkLight}}.tb.on{background:${C.coralLight};color:${C.coral}}
        .ddi{display:flex;align-items:center;gap:7px;width:100%;padding:5px 9px;border-radius:6px;border:none;background:none;font-size:11.5px;cursor:pointer;font-family:'Noto Sans KR',sans-serif;transition:background .08s;text-align:left;color:${C.inkLight}}
        .ddi:hover{background:${C.bgAlt}}.ddi.on{color:${C.coral};font-weight:600}
        .srow{display:flex;align-items:center;justify-content:space-between;padding:5px 0;font-size:12px;color:${C.inkLight}}
        .srow label{font-weight:500}
        input[type=range]{-webkit-appearance:none;height:3px;border-radius:2px;background:${C.borderLight};outline:none;width:90px;cursor:pointer}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:${C.coral};cursor:pointer;border:2px solid ${C.surface};box-shadow:0 1px 3px rgba(0,0,0,0.15)}
        .panel-l,.panel-r{transition:width .25s cubic-bezier(.16,1,.3,1),min-width .25s cubic-bezier(.16,1,.3,1),opacity .2s}
        .expand-body{overflow:hidden;transition:max-height .25s cubic-bezier(.16,1,.3,1),opacity .2s}
        .toast-stack{position:fixed;bottom:60px;left:50%;transform:translateX(-50%);z-index:200;display:flex;flex-direction:column;gap:6px;align-items:center}
        .toast{padding:7px 16px;border-radius:9px;font-size:12px;font-weight:500;box-shadow:0 6px 20px rgba(30,41,59,0.12);display:flex;align-items:center;gap:6px;animation:toastIn .3s cubic-bezier(.16,1,.3,1);white-space:nowrap}
        @keyframes toastIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @media(max-width:1024px){.panel-l,.panel-r{display:none!important}}
      `}</style>

      {/* ═══ TITLE BAR ═══ */}
      <header style={{display:"flex",alignItems:"center",gap:10,padding:"6px 14px",background:focusMode?C.surface:C.bgAlt,borderBottom:"1px solid "+C.borderLight,minHeight:44,flexShrink:0,transition:"background .3s"}}>
        {!focusMode&&<div style={{display:"flex",alignItems:"center",gap:4}}>
          <div style={{width:22,height:22,borderRadius:5,background:C.ink,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:700,fontSize:10,fontFamily:"'Libre Bodoni',serif"}}>R</div>
          <button className={"ib"+(leftOpen?" on":"")} onClick={()=>setLeftOpen(o=>!o)}>{I.panelL}</button>
        </div>}
        {focusMode&&<button className="ib" onClick={()=>setFocusMode(false)} style={{marginRight:4}}>{I.back}</button>}

        <div style={{width:1,height:18,background:C.borderLight,flexShrink:0}}/>
        <span className="mono" style={{fontSize:11,fontWeight:600,color:C.coral}}>{activeN}화</span>
        {editingTitle?<input autoFocus value={epTitle} onChange={e=>{setEpTitle(e.target.value);setEpisodes(prev=>prev.map(ep=>ep.n===activeN?{...ep,title:e.target.value}:ep))}} onBlur={()=>setEditingTitle(false)} onKeyDown={e=>{if(e.key==="Enter"||e.key==="Escape")setEditingTitle(false)}} style={{border:"1.5px solid "+C.coral,borderRadius:5,padding:"2px 7px",fontSize:12.5,fontWeight:600,background:C.surface,color:C.ink,outline:"none",width:180,fontFamily:"'Noto Sans KR',sans-serif"}}/>
        :<span onClick={()=>setEditingTitle(true)} style={{fontSize:12.5,fontWeight:600,cursor:"pointer",borderBottom:"1px dashed "+C.border,paddingBottom:1}}>{epTitle}</span>}

        {/* Status */}
        <div ref={openDD==="status"?ddRef:null} style={{position:"relative"}}>
          <button onClick={()=>setOpenDD(openDD==="status"?null:"status")} style={{display:"flex",alignItems:"center",gap:4,padding:"3px 9px",borderRadius:5,border:"1px solid "+C.borderLight,background:C.surface,fontSize:10.5,fontWeight:600,cursor:"pointer",color:STATUSES.find(s=>s.id===epStatus)?.color,fontFamily:"'Noto Sans KR',sans-serif"}}>
            <div style={{width:5,height:5,borderRadius:"50%",background:STATUSES.find(s=>s.id===epStatus)?.color}}/>{STATUSES.find(s=>s.id===epStatus)?.label}{I.chevD}
          </button>
          <DD open={openDD==="status"} style={{minWidth:150}}>
            {STATUSES.map((s,i)=>{const cur=STATUSES.findIndex(x=>x.id===epStatus);
              return<button key={s.id} className={"ddi"+(s.id===epStatus?" on":"")} onClick={()=>changeStatus(s.id)} style={{cursor:"pointer"}}>
                <div style={{width:5,height:5,borderRadius:"50%",background:s.color}}/>{s.label}
                {s.id===epStatus&&<span style={{marginLeft:"auto"}}>{I.check}</span>}
                {i===cur+1&&<span style={{marginLeft:"auto",fontSize:9,color:C.inkMuted}}>다음 →</span>}
              </button>})}
          </DD>
        </div>

        <div style={{flex:1}}/>

        {/* Save indicator */}
        <div style={{display:"flex",alignItems:"center",gap:4,fontSize:11}}>
          <span style={{display:"flex",color:si.c,animation:saveState==="saving"?"spin .8s linear infinite":"none"}}>{si.i}</span>
          <span style={{fontWeight:500,color:si.c}}>{si.l}</span>
          {saveState==="saved"&&<span style={{fontSize:10,color:C.inkMuted}}>{fmtSaved(lastSaved)}</span>}
          {saveState==="error"&&<button onClick={retrySave} style={{padding:"1px 7px",borderRadius:4,border:"1px solid "+C.error,background:"none",color:C.error,fontSize:10,cursor:"pointer",fontWeight:600,fontFamily:"'Noto Sans KR',sans-serif"}}>재시도</button>}
        </div>

        <div style={{width:1,height:18,background:C.borderLight,flexShrink:0}}/>

        <div style={{display:"flex",alignItems:"center",gap:1}}>
          <button className="ib" onClick={()=>manualSave()} title="저장 ⌘S">{I.save}</button>
          <div ref={openDD==="versions"?ddRef:null} style={{position:"relative"}}>
            <button className={"ib"+(openDD==="versions"?" on":"")} onClick={()=>setOpenDD(openDD==="versions"?null:"versions")}>{I.history}</button>
            <DD open={openDD==="versions"} right style={{width:250}}>
              <div style={{padding:"9px 12px",borderBottom:"1px solid "+C.borderLight,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                <span style={{fontSize:12,fontWeight:600}}>버전 이력</span>
                <button className="ib" onClick={()=>setOpenDD(null)} style={{width:22,height:22}}>{I.x}</button>
              </div>
              <div style={{maxHeight:260,overflow:"auto"}}>
                {versions.map(v=><button key={v.n} className="ddi" onClick={()=>{addToast("v"+v.n+" 롤백 완료");setOpenDD(null)}} style={{padding:"7px 12px",gap:6}}>
                  <span className="mono" style={{fontWeight:600,fontSize:11,minWidth:22}}>v{v.n}</span>
                  <Badge color={v.trigger==="manual"?C.info:v.trigger==="status_change"?C.success:C.purple}>{v.trigger==="manual"?"수동":v.trigger==="status_change"?"상태":"분석"}</Badge>
                  <span className="mono" style={{fontSize:10,color:C.inkMuted,marginLeft:"auto"}}>{v.chars.toLocaleString()}자 · {v.at}</span>
                </button>)}
              </div>
              <div style={{padding:"7px 12px",borderTop:"1px solid "+C.borderLight,fontSize:10,color:C.inkMuted}}>클릭하면 롤백해요.</div>
            </DD>
          </div>
          <button className={"ib"+(focusMode?" on":"")} onClick={()=>setFocusMode(f=>!f)}>{I.focus}</button>
          {!focusMode&&<button className={"ib"+(rightOpen?" on":"")} onClick={()=>setRightOpen(o=>!o)}>{I.panelR}</button>}
          <div style={{width:1,height:18,background:C.borderLight,margin:"0 2px",flexShrink:0}}/>
          <button className={"ib"+(forceErr?" on":"")} onClick={()=>setForceErr(e=>!e)} style={forceErr?{background:"rgba(220,38,38,0.08)",color:C.error}:{}}>{I.zap}</button>
        </div>
      </header>

      {/* ═══ FORMATTING TOOLBAR ═══ */}
      {!focusMode&&(
        <div style={{display:"flex",alignItems:"center",gap:2,padding:"4px 14px",background:C.surface,borderBottom:"1px solid "+C.borderLight,minHeight:34,flexShrink:0,flexWrap:"wrap"}}>
          {/* Font */}
          <div ref={openDD==="font"?ddRef:null} style={{position:"relative"}}>
            <button className={"tb"+(openDD==="font"?" on":"")} onClick={()=>setOpenDD(openDD==="font"?null:"font")} style={{minWidth:80}}>
              {I.type}<span style={{fontSize:10,maxWidth:60,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{curFont?.label?.split(" ")[0]}</span>{I.chevD}
            </button>
            <DD open={openDD==="font"} style={{minWidth:170}}>
              {FONTS.map(f=><button key={f.id} className={"ddi"+(fontId===f.id?" on":"")} onClick={()=>{setFontId(f.id);setOpenDD(null)}} style={{fontFamily:f.css}}>
                {f.label}{fontId===f.id&&<span style={{marginLeft:"auto"}}>{I.check}</span>}
              </button>)}
            </DD>
          </div>

          {/* Size */}
          <div ref={openDD==="size"?ddRef:null} style={{position:"relative"}}>
            <button className={"tb"+(openDD==="size"?" on":"")} onClick={()=>setOpenDD(openDD==="size"?null:"size")}>
              <span className="mono" style={{fontSize:11,fontWeight:600}}>{fontSize}</span>{I.chevD}
            </button>
            <DD open={openDD==="size"} style={{minWidth:70}}>
              {FONT_SIZES.map(s=><button key={s} className={"ddi"+(fontSize===s?" on":"")} onClick={()=>{setFontSize(s);setOpenDD(null)}}>
                <span className="mono" style={{fontSize:11}}>{s}px</span>{fontSize===s&&<span style={{marginLeft:"auto"}}>{I.check}</span>}
              </button>)}
            </DD>
          </div>

          <div style={{width:1,height:16,background:C.borderLight,margin:"0 4px",flexShrink:0}}/>

          <button className={"tb"+(fmtState.bold?" on":"")} onClick={()=>toggleFmt("bold")} title="볼드">{I.bold}</button>
          <button className={"tb"+(fmtState.italic?" on":"")} onClick={()=>toggleFmt("italic")} title="이탤릭">{I.italic}</button>
          <button className={"tb"+(fmtState.underline?" on":"")} onClick={()=>toggleFmt("underline")} title="밑줄">{I.underline}</button>
          <button className={"tb"+(fmtState.strike?" on":"")} onClick={()=>toggleFmt("strike")} title="취소선">{I.strike}</button>

          <div style={{width:1,height:16,background:C.borderLight,margin:"0 4px",flexShrink:0}}/>

          <button className={"tb"+(align==="left"?" on":"")} onClick={()=>setAlign("left")} title="왼쪽">{I.alignL}</button>
          <button className={"tb"+(align==="center"?" on":"")} onClick={()=>setAlign("center")} title="중앙">{I.alignC}</button>
          <button className={"tb"+(align==="right"?" on":"")} onClick={()=>setAlign("right")} title="오른쪽">{I.alignR}</button>

          <div style={{width:1,height:16,background:C.borderLight,margin:"0 4px",flexShrink:0}}/>

          <button className="tb" onClick={()=>insertAt("\n\n---\n\n")} title="가로줄">{I.hrule}</button>
          <button className="tb" onClick={()=>insertAt("\n> ","\n")} title="인용">{I.quote}</button>
          <button className="tb" onClick={()=>insertAt("  ")} title="들여쓰기">{I.indent}</button>

          <div style={{flex:1}}/>

          {/* Doc settings */}
          <div ref={openDD==="settings"?ddRef:null} style={{position:"relative"}}>
            <button className={"tb"+(openDD==="settings"?" on":"")} onClick={()=>setOpenDD(openDD==="settings"?null:"settings")} title="문서 설정">
              {I.settings}<span style={{fontSize:10}}>설정</span>
            </button>
            {openDD==="settings"&&(
              <div style={{position:"absolute",top:"calc(100% + 4px)",right:0,width:260,background:C.surface,border:"1px solid "+C.borderLight,borderRadius:10,padding:12,zIndex:120,boxShadow:"0 12px 36px rgba(30,41,59,0.1)"}}>
                <div style={{fontSize:12,fontWeight:600,marginBottom:8}}>문서 설정</div>
                <div className="srow"><label>줄 간격</label><div style={{display:"flex",alignItems:"center",gap:6}}><input type="range" min="1.5" max="3" step="0.05" value={ds.lineHeight} onChange={e=>setDs(p=>({...p,lineHeight:parseFloat(e.target.value)}))}/><span className="mono" style={{fontSize:10,fontWeight:600,minWidth:28,textAlign:"right",color:C.inkMuted}}>{ds.lineHeight.toFixed(1)}</span></div></div>
                <div className="srow"><label>문단 간격</label><div style={{display:"flex",alignItems:"center",gap:6}}><input type="range" min="0" max="2" step="0.1" value={ds.paraSpace} onChange={e=>setDs(p=>({...p,paraSpace:parseFloat(e.target.value)}))}/><span className="mono" style={{fontSize:10,fontWeight:600,minWidth:28,textAlign:"right",color:C.inkMuted}}>{ds.paraSpace.toFixed(1)}em</span></div></div>
                <div className="srow"><label>들여쓰기</label><div style={{display:"flex",alignItems:"center",gap:6}}><input type="range" min="0" max="40" step="4" value={ds.indent} onChange={e=>setDs(p=>({...p,indent:parseInt(e.target.value)}))}/><span className="mono" style={{fontSize:10,fontWeight:600,minWidth:28,textAlign:"right",color:C.inkMuted}}>{ds.indent}px</span></div></div>
                <div style={{height:1,background:C.borderLight,margin:"6px 0"}}/>
                <div className="srow"><label>스마트 따옴표</label><Toggle on={ds.smartQuotes} onClick={()=>setDs(p=>({...p,smartQuotes:!p.smartQuotes}))}/></div>
                <div className="srow"><label>자동 들여쓰기</label><Toggle on={ds.autoIndent} onClick={()=>setDs(p=>({...p,autoIndent:!p.autoIndent}))}/></div>
                <div className="srow"><label>문단 기호 표시</label><Toggle on={ds.showParaMark} onClick={()=>setDs(p=>({...p,showParaMark:!p.showParaMark}))}/></div>
                <div style={{marginTop:8,padding:"6px 8px",borderRadius:6,background:C.bgAlt,fontSize:10,color:C.inkMuted,lineHeight:1.5}}>설정은 모든 회차에 적용돼요.</div>
              </div>
            )}
          </div>

          {/* Export */}
          <div ref={openDD==="export"?ddRef:null} style={{position:"relative"}}>
            <button className={"tb"+(openDD==="export"?" on":"")} onClick={()=>setOpenDD(openDD==="export"?null:"export")} title="내보내기">
              {I.download}<span style={{fontSize:10}}>내보내기</span>
            </button>
            <DD open={openDD==="export"} right style={{minWidth:180}}>
              <div style={{padding:"4px 9px 6px",fontSize:10,fontWeight:600,color:C.inkMuted}}>내보내기 형식</div>
              {EXPORT_FMTS.map(f=><button key={f.id} className="ddi" onClick={()=>exportAs(f.id)}>
                <span style={{fontSize:14}}>{f.icon}</span>
                <div><div style={{fontWeight:500}}>{f.label}</div><div style={{fontSize:10,color:C.inkMuted}}>{f.desc}</div></div>
                {f.active&&<Badge color={C.success} style={{marginLeft:"auto",fontSize:8}}>활성</Badge>}
              </button>)}
              <div style={{padding:"6px 9px",fontSize:10,color:C.inkMuted,borderTop:"1px solid "+C.borderLight,marginTop:2}}>TXT는 바로 다운로드돼요.</div>
            </DD>
          </div>
        </div>
      )}

      {/* ═══ BODY — 3 PANELS ═══ */}
      <div style={{flex:1,display:"flex",overflow:"hidden"}}>

        {/* LEFT: Episode Nav */}
        <aside className="panel-l" style={{width:leftOpen&&!focusMode?210:0,minWidth:leftOpen&&!focusMode?210:0,opacity:leftOpen&&!focusMode?1:0,background:C.surface,borderRight:"1px solid "+C.borderLight,display:"flex",flexDirection:"column",overflow:"hidden"}}>
          <div style={{padding:"10px 10px 8px",borderBottom:"1px solid "+C.borderLight}}>
            <div style={{display:"flex",alignItems:"center",gap:5,padding:"5px 9px",background:C.bgAlt,borderRadius:7}}>
              <span style={{color:C.inkMuted,display:"flex"}}>{I.search}</span>
              <input placeholder="회차 검색..." value={epSearch} onChange={e=>setEpSearch(e.target.value)} style={{border:"none",background:"none",outline:"none",fontSize:12,color:C.ink,width:"100%",fontFamily:"'Noto Sans KR',sans-serif"}}/>
              {epSearch&&<button className="ib" style={{width:18,height:18}} onClick={()=>setEpSearch("")}>{I.x}</button>}
            </div>
          </div>
          <div style={{flex:1,overflow:"auto",padding:"4px 6px"}}>
            {filteredEps.map(ep=>{const s=STATUSES.find(x=>x.id===ep.status);const isA=ep.n===activeN;
              return<button key={ep.id} className={"ep-item"+(isA?" on":"")} onClick={()=>switchEp(ep)}>
                <span className="mono" style={{fontSize:10,fontWeight:600,minWidth:28,color:isA?C.coral:C.inkMuted}}>{ep.n}</span>
                <span style={{flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{ep.title}</span>
                <div style={{width:5,height:5,borderRadius:"50%",background:s?.color,flexShrink:0}}/>
              </button>})}
          </div>
        </aside>

        {/* CENTER: Editor */}
        <main style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",background:C.surface}}>
          <div style={{flex:1,overflow:"hidden",display:"flex",justifyContent:"center",padding:"0 24px"}}>
            <div style={{width:"100%",maxWidth:700,height:"100%",paddingTop:focusMode?60:36,paddingBottom:80}}>
              <textarea ref={taRef} className="editor-ta" value={text} onChange={onTextChange} placeholder="이야기를 시작하세요..." spellCheck={false}
                style={{fontFamily:curFont?.css,fontSize,lineHeight:ds.lineHeight,textAlign:align,textIndent:ds.indent}}/>
            </div>
          </div>

          {/* BOTTOM BAR */}
          <footer style={{display:"flex",alignItems:"center",gap:14,padding:"6px 18px",background:C.bgAlt,borderTop:"1px solid "+C.borderLight,minHeight:36,flexShrink:0,opacity:focusMode?.4:1,transition:"opacity .3s"}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <span style={{display:"flex",alignItems:"center",gap:3}}><span className="mono" style={{fontSize:12,fontWeight:600}}>{charsNS.toLocaleString()}</span><span style={{fontSize:10,color:C.inkMuted}}>자</span></span>
              <span style={{fontSize:10,color:C.inkMuted}}>공백 포함 <span className="mono" style={{fontWeight:500,color:C.inkLight}}>{charsFull.toLocaleString()}</span></span>
              <span style={{fontSize:10,color:C.inkMuted}}><span className="mono" style={{fontWeight:500,color:C.inkLight}}>{paras}</span> 문단</span>
            </div>
            <div style={{width:1,height:14,background:C.borderLight}}/>
            <div style={{display:"flex",alignItems:"center",gap:6}}>
              <span style={{color:C.inkMuted,display:"flex"}}>{I.target}</span>
              <div style={{width:70,height:4,borderRadius:2,background:C.borderLight,overflow:"hidden"}}><div style={{height:"100%",borderRadius:2,width:pct+"%",background:pct>=100?C.success:C.coral,transition:"width .4s"}}/></div>
              <span className="mono" style={{fontSize:10,fontWeight:600,color:pct>=100?C.success:C.inkMuted}}>{pct}%</span>
              <span style={{fontSize:10,color:C.inkMuted}}>/ {targetC/1000}k</span>
            </div>
            <div style={{flex:1}}/>
            <div style={{display:"flex",alignItems:"center",gap:4}}>
              <button className="ib" onClick={()=>setTimerOn(r=>!r)} style={{width:22,height:22,borderRadius:5,background:timerOn?"none":"rgba(245,158,11,0.08)",color:timerOn?C.inkMuted:C.warn}}>{timerOn?I.pause:I.play}</button>
              <span style={{display:"flex",alignItems:"center",gap:3}}>{I.clock}<span className="mono" style={{fontSize:11,fontWeight:500,color:timerOn?C.inkLight:C.warn}}>{fmtTime(wTime)}</span></span>
              {!timerOn&&<span style={{fontSize:9,color:C.warn,fontWeight:600}}>일시정지</span>}
            </div>
          </footer>
        </main>

        {/* RIGHT: Assistant Sidebar */}
        <aside className="panel-r" style={{width:rightOpen&&!focusMode?290:0,minWidth:rightOpen&&!focusMode?290:0,opacity:rightOpen&&!focusMode?1:0,background:C.bgAlt,borderLeft:"1px solid "+C.borderLight,display:"flex",flexDirection:"column",overflow:"hidden"}}>
          <div style={{display:"flex",borderBottom:"1px solid "+C.borderLight,padding:"0 2px",flexShrink:0}}>
            {[{id:"codex",icon:I.layers,label:"코덱스",cnt:null},{id:"contradictions",icon:I.alert,label:"모순",cnt:openContras,cc:C.error},{id:"foreshadow",icon:I.bookmark,label:"복선",cnt:foreshadow.filter(f=>f.status!=="resolved").length,cc:C.warn}].map(t=>
              <button key={t.id} className={"stab"+(rightTab===t.id?" on":"")} onClick={()=>setRightTab(t.id)}>
                {t.icon}{t.label}{t.cnt>0&&<Badge color={t.cc} style={{fontSize:9,padding:"1px 5px"}}>{t.cnt}</Badge>}
              </button>
            )}
          </div>
          <div style={{flex:1,overflow:"auto",padding:"10px"}}>

            {/* CODEX */}
            {rightTab==="codex"&&<div>
              <div style={{display:"flex",alignItems:"center",gap:5,padding:"5px 9px",background:C.surface,borderRadius:7,border:"1px solid "+C.borderLight,marginBottom:10}}>
                <span style={{color:C.inkMuted,display:"flex"}}>{I.search}</span>
                <input placeholder="설정 검색..." value={cxSearch} onChange={e=>setCxSearch(e.target.value)} style={{border:"none",background:"none",outline:"none",fontSize:12,color:C.ink,width:"100%",fontFamily:"'Noto Sans KR',sans-serif"}}/>
                {cxSearch&&<button className="ib" style={{width:18,height:18}} onClick={()=>setCxSearch("")}>{I.x}</button>}
              </div>
              <div style={{fontSize:10,fontWeight:600,color:C.inkMuted,marginBottom:7,padding:"0 2px"}}>이번 회차 등장 · {filteredCx.length}</div>
              {filteredCx.map(c=>{const isO=expandCx===c.id;return(
                <div key={c.id} onClick={()=>setExpandCx(isO?null:c.id)} style={{background:C.surface,border:"1px solid "+(isO?c.color+"30":C.borderLight),borderRadius:9,marginBottom:7,cursor:"pointer",transition:"all .2s",boxShadow:isO?"0 4px 14px rgba(30,41,59,0.04)":"none"}}>
                  <div style={{padding:"10px 12px",display:"flex",alignItems:"center",gap:7}}>
                    <div style={{width:26,height:26,borderRadius:6,background:c.color+"12",color:c.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,flexShrink:0}}>{c.name[0]}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:12.5,fontWeight:600,marginBottom:1}}>{c.name}</div>
                      {!isO&&<div style={{fontSize:11,color:C.inkMuted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.desc}</div>}
                    </div>
                    <Badge color={C.inkMuted} bg={C.bgAlt}>{c.cat==="character"?"캐릭터":c.cat==="item"?"아이템":"장소"}</Badge>
                    <span style={{color:C.inkMuted,transition:"transform .2s",transform:isO?"rotate(180deg)":"rotate(0)"}}>{I.chevD}</span>
                  </div>
                  <div className="expand-body" style={{maxHeight:isO?300:0,opacity:isO?1:0}}>
                    <div style={{padding:"0 12px 10px",borderTop:"1px solid "+C.borderLight}}>
                      <div style={{fontSize:11.5,color:C.inkLight,lineHeight:1.6,marginTop:8,marginBottom:8}}>{c.desc}</div>
                      {Object.entries(c.attrs).map(([k,v])=><div key={k} style={{display:"flex",gap:6,fontSize:11,marginBottom:4}}><span style={{color:C.inkMuted,fontWeight:600,minWidth:60,flexShrink:0}}>{k}</span><span style={{color:C.inkLight}}>{v}</span></div>)}
                      <div style={{display:"flex",gap:4,marginTop:6,flexWrap:"wrap"}}>{c.refs.map((r,i)=><Badge key={i} color={c.color} style={{fontSize:9}}>{r}</Badge>)}</div>
                    </div>
                  </div>
                </div>
              )})}
            </div>}

            {/* CONTRADICTIONS */}
            {rightTab==="contradictions"&&<div>
              <div style={{fontSize:10,fontWeight:600,color:C.inkMuted,marginBottom:8,padding:"0 2px"}}>미해결 <span className="mono" style={{color:C.error}}>{openContras}</span> · 전체 {contras.length}</div>
              {contras.map(c=>{const isH=c.sev==="high",isM=c.sev==="mid",sc=isH?C.error:isM?C.warn:C.success,isO=c.status==="open";
                return<div key={c.id} style={{background:isO?(isH?"rgba(220,38,38,0.025)":isM?"rgba(245,158,11,0.025)":"rgba(16,185,129,0.025)"):C.bgAlt,border:"1px solid "+(isO?sc+"15":C.borderLight),borderRadius:9,padding:"9px 11px",marginBottom:7,opacity:isO?1:.5,transition:"all .2s"}}>
                  <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:4}}>
                    <div style={{width:6,height:6,borderRadius:"50%",background:sc}}/><span style={{fontSize:10,fontWeight:600,color:sc}}>{c.type}</span>
                    <Badge color={sc} style={{fontSize:9}}>{isH?"높음":isM?"중간":"낮음"}</Badge>
                    <span className="mono" style={{fontSize:9,color:C.inkMuted,marginLeft:"auto"}}>{c.ep}</span>
                  </div>
                  <div style={{fontSize:11.5,color:C.inkLight,lineHeight:1.6,marginBottom:isO?7:0}}>{c.desc}</div>
                  {!isO&&<div style={{fontSize:10,color:C.inkMuted,fontWeight:500,marginTop:4}}>{c.status==="resolved"?"✓ 해결됨":"✗ 기각됨"}</div>}
                  {isO&&<div style={{display:"flex",gap:5}}>
                    <button onClick={()=>resolveContra(c.id,"resolved")} style={{padding:"3px 9px",borderRadius:5,border:"1px solid "+C.border,background:"none",fontSize:10.5,cursor:"pointer",color:C.inkLight,fontFamily:"'Noto Sans KR',sans-serif"}}>해결 처리</button>
                    <button onClick={()=>resolveContra(c.id,"dismissed")} style={{padding:"3px 9px",borderRadius:5,border:"none",background:C.bgAlt,fontSize:10.5,cursor:"pointer",color:C.inkMuted,fontFamily:"'Noto Sans KR',sans-serif"}}>기각</button>
                  </div>}
                </div>})}
            </div>}

            {/* FORESHADOW */}
            {rightTab==="foreshadow"&&<div>
              <div style={{fontSize:10,fontWeight:600,color:C.inkMuted,marginBottom:8,padding:"0 2px"}}>관련 복선 · {foreshadow.length}</div>
              {foreshadow.map(f=>{const isO=expandFs===f.id,sc=FSCOLOR[f.status],sl=FSLABEL[f.status];
                return<div key={f.id} style={{background:C.surface,border:"1px solid "+(isO?sc+"30":C.borderLight),borderRadius:9,marginBottom:7,overflow:"hidden",transition:"all .2s",boxShadow:isO?"0 4px 14px rgba(30,41,59,0.04)":"none"}}>
                  <div onClick={()=>setExpandFs(isO?null:f.id)} style={{padding:"9px 11px",cursor:"pointer"}}>
                    <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
                      <span style={{fontSize:12,fontWeight:600}}>{f.title}</span>
                      <span style={{color:C.inkMuted,transition:"transform .2s",transform:isO?"rotate(180deg)":"rotate(0)",marginLeft:"auto"}}>{I.chevD}</span>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:5,fontSize:10,color:C.inkMuted}}>
                      <span className="mono">{f.ep}화 설치</span>
                      <span style={{width:2,height:2,borderRadius:"50%",background:C.border}}/>
                      <button onClick={e=>{e.stopPropagation();setForeshadow(prev=>prev.map(x=>{if(x.id!==f.id)return x;const idx=FSTATUS.indexOf(x.status);return{...x,status:FSTATUS[(idx+1)%FSTATUS.length]}}))}}
                        style={{border:"none",background:sc+"12",color:sc,padding:"1px 6px",borderRadius:4,fontSize:10,fontWeight:600,cursor:"pointer",fontFamily:"'Noto Sans KR',sans-serif"}}>{sl}</button>
                      {f.status!=="resolved"&&<span style={{fontSize:10,color:f.gap>100?C.error:C.warn,fontWeight:600}}>{f.gap}화 미회수</span>}
                    </div>
                  </div>
                  <div className="expand-body" style={{maxHeight:isO?200:0,opacity:isO?1:0}}>
                    <div style={{padding:"0 11px 9px",borderTop:"1px solid "+C.borderLight}}>
                      <div style={{fontSize:11,color:C.inkLight,lineHeight:1.6,marginTop:7}}>{f.memo}</div>
                      <div style={{display:"flex",gap:3,marginTop:7}}>
                        {FSTATUS.map(st=><button key={st} onClick={()=>setForeshadow(prev=>prev.map(x=>x.id===f.id?{...x,status:st}:x))}
                          style={{padding:"2px 7px",borderRadius:4,fontSize:9,fontWeight:600,cursor:"pointer",border:f.status===st?"1.5px solid "+FSCOLOR[st]:"1px solid "+C.borderLight,background:f.status===st?FSCOLOR[st]+"10":"none",color:f.status===st?FSCOLOR[st]:C.inkMuted,fontFamily:"'Noto Sans KR',sans-serif"}}>{FSLABEL[st]}</button>)}
                      </div>
                    </div>
                  </div>
                </div>})}
              <button style={{marginTop:4,padding:8,borderRadius:7,width:"100%",border:"1px dashed "+C.border,background:"none",fontSize:11,color:C.inkMuted,cursor:"pointer",fontFamily:"'Noto Sans KR',sans-serif",display:"flex",alignItems:"center",justifyContent:"center",gap:4}}
                onMouseEnter={e=>{e.currentTarget.style.borderColor=C.coral;e.currentTarget.style.color=C.coral}}
                onMouseLeave={e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.color=C.inkMuted}}>
                {I.plus} 복선 등록
              </button>
            </div>}
          </div>
        </aside>
      </div>

      {/* ═══ TOASTS ═══ */}
      <div className="toast-stack">
        {toasts.map(t=><div key={t.id} className="toast" style={{background:t.type==="error"?C.error:C.ink,color:"#fff"}}>
          {t.type==="error"?I.alertSm:I.checkCir}{t.msg}
        </div>)}
      </div>
    </div>
  );
}
