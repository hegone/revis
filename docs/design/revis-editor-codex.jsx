import { useState, useEffect, useRef, useCallback, useMemo } from "react";

/* ═══════════════════════════════════════════════════════════
   REVIS EDITOR v3.1 — Final Polish
   10 UX improvements applied on top of v3 architecture
   ═══════════════════════════════════════════════════════════ */

const C = {
  bg:"#FAFAF7",bgAlt:"#F3F2EE",surface:"#FFF",
  ink:"#1E293B",inkLight:"#475569",inkMuted:"#94A3B8",
  coral:"#F0625E",coralLight:"#FEF1F0",coralDark:"#D94A47",
  border:"#E8E6E1",borderLight:"#F0EEEA",
  error:"#DC2626",warn:"#F59E0B",success:"#10B981",info:"#3B82F6",purple:"#8B5CF6",
};
const ease="cubic-bezier(.16,1,.3,1)";

const sv=(d,s=16)=><svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const I={
  search:sv(<><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></>),
  sparkle:sv(<><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.582a.5.5 0 0 1 0 .963L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></>),
  alert:sv(<><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></>),
  check:sv(<><polyline points="20 6 9 17 4 12"/></>),
  x:sv(<><path d="M18 6 6 18"/><path d="m6 6 12 12"/></>,14),
  chevR:sv(<><path d="m9 18 6-6-6-6"/></>,12),
  sidebar:sv(<><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/></>),
  pen:sv(<><path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/></>),
  plus:sv(<><path d="M5 12h14"/><path d="M12 5v14"/></>),
  expand:sv(<><path d="m15 3h6v6"/><path d="m9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></>,14),
  shrink:sv(<><path d="m4 14 7-7"/><path d="m20 10-7 7"/><path d="M14 4v7h7"/><path d="M10 20v-7H3"/></>,14),
  back:sv(<><path d="m15 18-6-6 6-6"/></>,14),
  eye:sv(<><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>,14),
};

const CATS=[
  {id:"character",label:"캐릭터",color:C.coral},
  {id:"place",label:"장소",color:C.info},
  {id:"item",label:"아이템",color:"#B45309"},
  {id:"skill",label:"스킬",color:C.purple},
  {id:"organization",label:"조직",color:C.success},
];
const GC={F:"#94A3B8",E:"#6B7280",D:"#059669",C:"#2563EB",B:"#7C3AED",A:"#D97706",S:"#DC2626",SS:"#991B1B",SSS:"#7F1D1D"};

/* ── Codex ── */
const CODEX=[
  {id:"c1",cat:"character",name:"김도현",grade:"A",
    dynamic:[["등급","A급 (200화 기준)","199화에서 변경"],["소속","검은별 길드","45화~"],["상태","훈련 중"]],
    static_:[["외모","검은 머리, 검은 눈, 175cm, 왼손잡이"],["나이","19세"],["성격","냉소적, 속정 깊음"],["말투","반말, 짧은 문장"]],
    skills:["그림자 보행","암살자의 눈"],
    speech:['"검이나 잡아."','"나한테 기대하지 마."'],
    rels:[{name:"이서연",type:"동료",color:C.info},{name:"강민서",type:"사제",color:C.purple}],
    ep:"1–200화 · 189회",at:"방금 전"},
  {id:"c2",cat:"character",name:"이서연",grade:"A",
    dynamic:[["등급","A급"],["소속","독립 (100화~)","100화에서 변경"]],
    static_:[["외모","은빛 긴 머리, 168cm"],["성격","냉정, 분석적"]],
    skills:["빙결 마법","결계술"],speech:['"데이터가 부족해."'],
    rels:[{name:"김도현",type:"동료",color:C.info}],
    ep:"1–200화 · 162회",at:"3분 전"},
  {id:"c3",cat:"character",name:"강민서",grade:"S",
    dynamic:[["등급","S급"],["소속","검은별 길드 마스터"]],
    static_:[["외모","흰 머리, 왼팔 의수"],["성격","과묵"]],
    skills:["만검귀환"],speech:['"검은 거짓말 안 한다."'],
    rels:[{name:"김도현",type:"제자",color:C.purple}],
    ep:"45–200화 · 72회",at:"1시간 전"},
  {id:"p1",cat:"place",name:"검은별 본부",
    dynamic:[["상태","활성"]],static_:[["위치","서울 강남구 지하"],["특징","차폐 결계"]],
    ep:"45–200화 · 38회",at:"2시간 전"},
  {id:"i1",cat:"item",name:"검은 반지",grade:"?",
    dynamic:[["소유자","김도현"],["부작용","폭주 위험 — 미확인"]],
    static_:[["능력","그림자 증폭"]],
    ep:"42–200화 · 67회",at:"어제"},
  {id:"s1",cat:"skill",name:"그림자 보행",
    dynamic:[["쿨타임","10초 (200화 기준)","변경 감지됨"]],
    static_:[["사용자","김도현"],["효과","그림자 순간이동 100m"]],
    ep:"3–200화 · 112회",at:"방금 전"},
  {id:"o1",cat:"organization",name:"검은별 길드",
    dynamic:[["규모","정식 23명"]],static_:[["리더","강민서"],["특징","소수 정예"]],
    ep:"45–200화 · 85회",at:"3시간 전"},
];

/* ── Manuscript ── */
const MS=[
  {id:0,text:"검은별 본부의 지하 훈련장은 새벽 3시에도 불이 꺼지지 않았다."},
  {id:1,text:""},
  {id:2,text:"김도현은 훈련장 한가운데 서서 숨을 고르고 있었다. 온몸에서 그림자가 피어오르듯 일렁이고, 바닥에 드리운 그의 그림자는 마치 살아 있는 것처럼 꿈틀거렸다."},
  {id:3,text:""},
  {id:4,text:'"한 번 더."'},
  {id:5,text:""},
  {id:6,text:"그가 중얼거리자, 그림자가 두 갈래로 갈라졌다. 하나는 왼쪽 벽으로, 다른 하나는 천장으로. 이중 그림자 — 지금까지 한 번도 성공하지 못했던 기술이었다."},
  {id:7,text:""},
  {id:8,text:"오른손으로 검을 휘둘렀다. 검끝에서 그림자가 폭발하듯 퍼져 나갔다. 순간, 두 그림자가 동시에 움직였다. 왼쪽 벽의 그림자가 표적 인형을 관통했고, 천장의 그림자는 조명을 삼켜 훈련장을 어둠에 빠뜨렸다."},
  {id:9,text:""},
  {id:10,text:'"…됬다."'},
  {id:11,text:""},
  {id:12,text:"도현의 입꼬리가 미세하게 올라갔다. A급으로서 할수있다고 생각했던 것 이상이었다. 이중 그림자의 쿨타임은 고작 5초. 그림자 보행의 절반도 안 되는 시간이었다."},
  {id:13,text:""},
  {id:14,text:'"도현."'},
  {id:15,text:""},
  {id:16,text:"석양이 지는 훈련장 입구에서 이서연이 걸어왔다. 은빛 머리카락이 희미한 빛에 반짝였다."},
  {id:17,text:""},
  {id:18,text:'"서연. 다시 재개하다 한 것 뿐이야. 별거 아냐."'},
  {id:19,text:""},
  {id:20,text:"서연은 말없이 도현의 손을 잡았다. 손바닥이 피투성이였다. 그림자를 다루는 대가는 항상 육체에 돌아왔다."},
  {id:21,text:""},
  {id:22,text:'"바보."'},
  {id:23,text:""},
  {id:24,text:"그때, 훈련장의 그림자가 일제히 굳어졌다. 도현의 것이 아닌 — 외부의 힘이었다."},
  {id:25,text:""},
  {id:26,text:'"재미있는 아이로군."'},
  {id:27,text:""},
  {id:28,text:"어둠 속에서 목소리가 울려퍼졌다. 검은 로브의 그림자만이 천장에 비쳤다. 도현은 직감했다 — 이건 자신이 알고 있는 어떤 존재와도 차원이 다르다는 것을."},
];

/* #5: Real paragraph numbers (skip empty) */
const PARA_NUM={};
let pn=0;
MS.forEach(p=>{if(p.text){pn++;PARA_NUM[p.id]=pn;}});

/* ── Entity map ── */
const ENT={
  "김도현":{id:"c1",color:C.coral},"도현":{id:"c1",color:C.coral},
  "이서연":{id:"c2",color:C.info},"서연":{id:"c2",color:C.info},
  "강민서":{id:"c3",color:C.purple},
  "검은별":{id:"o1",color:C.success},"검은별 본부":{id:"p1",color:C.info},
  "검은 반지":{id:"i1",color:"#B45309"},
  "그림자 보행":{id:"s1",color:C.purple},"이중 그림자":{id:null,color:C.warn},
};

/* ── #2: Inline error highlights — maps text spans to feed items ── */
const INLINE_HL=[
  {para:8,text:"오른손으로",color:C.error,feedId:"f1"},
  {para:10,text:"됬다",color:C.info,feedId:"f6"},
  {para:12,text:"할수있다",color:C.info,feedId:"f7"},
  {para:12,text:"로서",color:C.info,feedId:"f8"},
  {para:16,text:"석양이 지는",color:C.warn,feedId:"f2"},
  {para:18,text:"다시 재개하다",color:C.info,feedId:"f9"},
];

/* ── Unified Feed ── */
const INIT_FEED=[
  {id:"f1",kind:"contra",sev:1,para:8,title:"팩트 충돌",color:C.error,
    desc:"김도현은 '왼손잡이'(3화)인데, '오른손으로 검을 휘둘렀다'로 묘사됩니다.",
    entry:"c1",field:"외모 → 왼손잡이",
    preview:"오른손으로 검을 휘둘렀다…"},
  {id:"f2",kind:"contra",sev:2,para:16,title:"타임라인 오류",color:C.warn,
    desc:"새벽 3시에 시작한 장면인데, '석양이 지는'으로 묘사됩니다.",
    entry:null,field:null,
    preview:"석양이 지는 훈련장 입구…"},
  {id:"f3",kind:"suggest",sev:3,para:6,title:"새 스킬 감지",color:C.purple,
    desc:"200화에서 '이중 그림자' 스킬을 처음 사용했습니다.",
    detail:"기존 그림자 보행의 상위 스킬로, 두 개의 그림자를 동시에 조작합니다.",
    confidence:92,entry:"c1",preview:"이중 그림자 — 지금까지…"},
  {id:"f4",kind:"suggest",sev:3,para:12,title:"쿨타임 변경 감지",color:C.purple,
    desc:"그림자 보행 쿨타임이 10초에서 5초로 단축된 것 같습니다.",
    detail:"200화에서 연속 사용 간격이 5초로 묘사됩니다.",
    confidence:85,entry:"s1",preview:"쿨타임은 고작 5초…"},
  {id:"f5",kind:"suggest",sev:3,para:28,title:"새 캐릭터 발견",color:C.purple,
    desc:"정체불명의 '검은 사제'가 등장했습니다.",
    detail:"검은 로브, 목소리만 묘사. 200화 마지막에 첫 등장.",
    confidence:78,entry:null,preview:"어둠 속에서 목소리가…"},
  {id:"f6",kind:"proof",sev:4,para:10,title:"맞춤법",color:C.info,orig:"됬다",fix:"됐다",preview:'"…됬다."'},
  {id:"f7",kind:"proof",sev:4,para:12,title:"띄어쓰기",color:C.info,orig:"할수있다",fix:"할 수 있다",preview:"할수있다고 생각했던…"},
  {id:"f8",kind:"proof",sev:4,para:12,title:"동음이의어",color:C.info,orig:"로서",fix:"로써",
    reason:"'수단'의 의미이므로 '로써'가 적합합니다.",preview:"A급으로서 할수있다고…"},
  {id:"f9",kind:"proof",sev:4,para:18,title:"중복표현",color:C.info,orig:"다시 재개하다",fix:"재개하다",
    reason:"'재개'에 '다시'의 의미가 포함되어 있습니다.",preview:'"다시 재개하다 한 것…"'},
];

/* Para → margin markers */
function buildMarkers(feed){
  const m={};
  feed.forEach(f=>{if(!m[f.para])m[f.para]=[];
    m[f.para].push({id:f.id,kind:f.kind,color:f.kind==="contra"?(f.sev===1?C.error:C.warn):f.kind==="suggest"?C.purple:C.info});
  });return m;
}

/* ── #2 + #10: Text renderer with entity (dotted, subtle) + error (solid, strong) highlights ── */
function HText({text,onEntity,onFeedClick,paraId,inlineHLs,activeFeedIds}){
  if(!text)return <br/>;

  /* Build combined highlight map: entities + inline errors */
  const sorted=Object.keys(ENT).sort((a,b)=>b.length-a.length);
  const errorTexts=inlineHLs.filter(h=>h.para===paraId).sort((a,b)=>b.text.length-a.text.length);
  const allKeys=[...errorTexts.map(h=>h.text),...sorted];
  const unique=[...new Set(allKeys)];
  const re=new RegExp(`(${unique.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join("|")})`,"g");
  const parts=text.split(re);

  return <>{parts.map((p,i)=>{
    /* Check error highlight first (higher priority) */
    const err=errorTexts.find(h=>h.text===p);
    if(err){
      const isActive=activeFeedIds.has(err.feedId);
      return <span key={i} className="err-hl" onClick={e=>{e.stopPropagation();onFeedClick(err.feedId);}}
        style={{
          "--ehc":err.color,
          background:isActive?`color-mix(in srgb,${err.color} 12%,transparent)`:`color-mix(in srgb,${err.color} 6%,transparent)`,
          borderBottom:`2px solid color-mix(in srgb,${err.color} 35%,transparent)`,
          borderRadius:2,padding:"1px 2px",cursor:"pointer",transition:"background .15s",
        }}>{p}</span>;
    }
    /* Entity highlight (subtle dotted) */
    const ent=ENT[p];
    if(ent)return <span key={i} onClick={()=>onEntity(ent.id,p)} className="ent"
      style={{"--ec":ent.color}}>{p}</span>;
    return <span key={i}>{p}</span>;
  })}</>;
}

/* Detected entities in this episode */
const _detIds=new Set();
MS.forEach(p=>{Object.entries(ENT).forEach(([name,e])=>{if(e.id&&p.text.includes(name))_detIds.add(e.id);});});
const DETECTED=CODEX.filter(e=>_detIds.has(e.id));

/* ═══════════════════════════════════════════════════════════ */
export default function RevisEditor(){
  const [sideMode,setSideMode]=useState(1);
  const sideW=sideMode===0?0:sideMode===1?320:480;

  const [feed,setFeed]=useState(INIT_FEED);
  const markers=useMemo(()=>buildMarkers(feed),[feed]);
  /* Track which feed items still exist (for inline highlights) */
  const activeFeedIds=useMemo(()=>new Set(feed.map(f=>f.id)),[feed]);
  /* Active inline highlights (only show for existing feed items) */
  const activeInlineHLs=useMemo(()=>INLINE_HL.filter(h=>activeFeedIds.has(h.feedId)),[activeFeedIds]);

  const [q,setQ]=useState("");
  const [savedQ,setSavedQ]=useState(""); // #6: preserve search on codex nav
  const [codexId,setCodexId]=useState(null);
  const [profileOpen,setProfileOpen]=useState(false);
  const [activePara,setActivePara]=useState(null);
  const [activeFeedId,setActiveFeedId]=useState(null);

  const [selBar,setSelBar]=useState(null);
  const [catPick,setCatPick]=useState(false);

  const editorRef=useRef(null);
  const paraRefs=useRef({});
  const feedRefs=useRef({});
  const searchRef=useRef(null);

  const [toasts,setToasts]=useState([]);
  const tc=useRef(0);
  const toast=useCallback(m=>{const id=++tc.current;setToasts(p=>[...p,{id,m}]);setTimeout(()=>setToasts(p=>p.filter(x=>x.id!==id)),2400);},[]);

  const searchResults=useMemo(()=>{
    if(!q.trim())return null;
    const s=q.toLowerCase();
    return CODEX.filter(e=>e.name.toLowerCase().includes(s)||
      [...e.dynamic,...e.static_].some(([,v])=>v.toLowerCase().includes(s)));
  },[q]);

  const charCount=MS.reduce((n,p)=>n+p.text.replace(/\s/g,"").length,0);
  const target=6000;
  const feedCounts=useMemo(()=>{
    const c={contra:0,suggest:0,proof:0};
    feed.forEach(f=>c[f.kind]++);return c;
  },[feed]);

  /* Sorted feed with group boundaries */
  const sortedFeed=useMemo(()=>[...feed].sort((a,b)=>a.sev-b.sev),[feed]);

  /* Bidirectional nav */
  const goToPara=useCallback(paraId=>{
    const el=paraRefs.current[paraId];
    if(el){el.scrollIntoView({behavior:"smooth",block:"center"});setActivePara(paraId);setTimeout(()=>setActivePara(null),2200);}
  },[]);
  const goToFeed=useCallback(feedId=>{
    if(sideMode===0)setSideMode(1);
    setActiveFeedId(feedId);
    setTimeout(()=>{const el=feedRefs.current[feedId];if(el)el.scrollIntoView({behavior:"smooth",block:"center"});},80);
    setTimeout(()=>setActiveFeedId(null),2200);
  },[sideMode]);

  /* Feed actions */
  const dismiss=id=>{setFeed(p=>p.filter(x=>x.id!==id));toast("항목 처리됨");};
  /* #1: Contradiction actions */
  const contraIgnore=id=>{setFeed(p=>p.filter(x=>x.id!==id));toast("의도적 표현으로 처리됨");};
  const contraFixed=id=>{setFeed(p=>p.filter(x=>x.id!==id));toast("수정 완료 처리됨");};
  const approve=id=>{
    const item=feed.find(x=>x.id===id);
    setFeed(p=>p.filter(x=>x.id!==id));
    if(item?.entry){openCodex(item.entry);toast("설정 반영 완료");}
    else toast("설정 반영 완료");
  };
  const applyProof=id=>{setFeed(p=>p.filter(x=>x.id!==id));toast("교정 적용됨");};
  const applyAll=()=>{setFeed(p=>p.filter(x=>x.kind!=="proof"));toast("전체 교정 적용됨");};

  /* #6: Codex navigation preserving search state */
  const openCodex=(id)=>{
    if(q)setSavedQ(q);
    setCodexId(id);setProfileOpen(false);
  };
  const closeCodex=()=>{
    setCodexId(null);
    if(savedQ){setQ(savedQ);setSavedQ("");}
  };

  /* #7: Fixed floating bar with scroll offset */
  const handleSelEnd=useCallback(()=>{
    const sel=window.getSelection();
    if(!sel||sel.isCollapsed||!sel.toString().trim()){setSelBar(null);return;}
    const text=sel.toString().trim();
    if(text.length<2||text.length>30){setSelBar(null);return;}
    const range=sel.getRangeAt(0);
    const rect=range.getBoundingClientRect();
    const er=editorRef.current?.getBoundingClientRect();
    const scrollTop=editorRef.current?.scrollTop||0;
    if(!er){setSelBar(null);return;}
    setSelBar({x:rect.left-er.left+rect.width/2,y:rect.top-er.top+scrollTop-8,text});
    setCatPick(false);
  },[]);

  const registerEntry=cat=>{
    if(!selBar)return;
    toast(`"${selBar.text}" → ${CATS.find(c=>c.id===cat)?.label} 등록`);
    setSelBar(null);setCatPick(false);
  };

  useEffect(()=>{
    const h=e=>{
      if(e.key==="Escape"){
        if(codexId){closeCodex();return;}
        if(selBar){setSelBar(null);return;}
        if(q){setQ("");return;}
      }
      if((e.metaKey||e.ctrlKey)&&e.key==="k"){e.preventDefault();searchRef.current?.focus();}
    };
    document.addEventListener("keydown",h);
    return()=>document.removeEventListener("keydown",h);
  },[codexId,selBar,q]);

  const curCodex=CODEX.find(e=>e.id===codexId);

  /* #5: Preview text for feed card */
  const paraLabel=(paraId)=>{
    const num=PARA_NUM[paraId];
    return num?`${num}문단`:null;
  };

  return(
    <div style={{fontFamily:"'Noto Sans KR',sans-serif",background:C.bg,color:C.ink,height:"100vh",display:"flex",flexDirection:"column"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
        *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
        ::selection{background:rgba(240,98,94,.15)}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:${C.border};border-radius:4px}
        :focus-visible{outline:2px solid ${C.coral};outline-offset:2px}
        .mono{font-family:'JetBrains Mono',monospace}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes slideUpPanel{from{transform:translateY(100%)}to{transform:translateY(0)}}
        @keyframes glow{from{box-shadow:0 0 0 0 rgba(240,98,94,.25)}to{box-shadow:0 0 0 6px rgba(240,98,94,0)}}

        /* #10: Entity = subtle dotted */
        .ent{color:var(--ec);border-bottom:1.5px dotted color-mix(in srgb,var(--ec) 30%,transparent);
          cursor:pointer;border-radius:2px;padding:0 1px;transition:background .12s}
        .ent:hover{background:color-mix(in srgb,var(--ec) 8%,transparent);border-bottom-style:solid}

        /* #2 + #10: Error highlight = solid strong */
        .err-hl{cursor:pointer;transition:background .15s}
        .err-hl:hover{background:color-mix(in srgb,var(--ehc) 14%,transparent)!important}

        .para-hl{background:rgba(240,98,94,.04);border-radius:4px;transition:background .3s}

        .fcard{background:${C.surface};border:1px solid ${C.borderLight};border-radius:10px;padding:10px 12px;
          margin-bottom:6px;cursor:pointer;transition:all .15s ${ease};position:relative}
        .fcard:hover{border-color:${C.border};box-shadow:0 2px 8px rgba(30,41,59,.04)}
        .fcard.hl{border-color:${C.coral};box-shadow:0 0 0 2px rgba(240,98,94,.1);animation:glow .5s}

        .fbar{position:absolute;background:${C.ink};border-radius:9px;padding:4px;display:flex;gap:2px;
          box-shadow:0 8px 24px rgba(30,41,59,.2);animation:slideUp .15s ${ease};z-index:50}
        .fbar button{background:none;border:none;color:rgba(255,255,255,.85);padding:5px 10px;border-radius:6px;
          font-size:11px;font-weight:500;cursor:pointer;font-family:inherit;white-space:nowrap;transition:all .1s}
        .fbar button:hover{background:rgba(255,255,255,.12);color:#fff}

        .cpick{position:absolute;top:calc(100% + 6px);left:50%;transform:translateX(-50%);
          background:${C.surface};border:1px solid ${C.border};border-radius:10px;padding:5px;
          box-shadow:0 12px 32px rgba(30,41,59,.14);animation:slideUp .12s ${ease};z-index:51;
          display:flex;flex-direction:column;gap:1px;min-width:120px}
        .cpick button{background:none;border:none;padding:7px 10px;border-radius:6px;font-size:11.5px;
          font-weight:500;cursor:pointer;font-family:inherit;display:flex;align-items:center;gap:7px;
          color:${C.ink};transition:background .1s;text-align:left}
        .cpick button:hover{background:${C.bgAlt}}

        .marker{width:7px;height:7px;border-radius:50%;cursor:pointer;transition:all .12s}
        .marker:hover{transform:scale(1.5);opacity:1!important}

        .side-btn{background:none;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;
          color:${C.inkMuted};transition:color .12s}
        .side-btn:hover{color:${C.inkLight}}

        /* #4: Feed group separator */
        .feed-sep{display:flex;align-items:center;gap:8px;padding:6px 0;margin:4px 0}
        .feed-sep::before,.feed-sep::after{content:'';flex:1;height:1px;background:${C.borderLight}}
        .feed-sep span{font-size:9px;font-weight:500;letter-spacing:1px;text-transform:uppercase;white-space:nowrap;font-family:'JetBrains Mono',monospace}

        .toasts{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:300;
          display:flex;flex-direction:column-reverse;gap:6px;align-items:center}
        .toast{padding:8px 20px;border-radius:9px;font-size:12px;font-weight:500;
          background:${C.ink};color:#fff;box-shadow:0 8px 24px rgba(30,41,59,.12);animation:slideUp .2s;font-family:inherit}
        @media(prefers-reduced-motion:reduce){*{animation-duration:0s!important;transition-duration:0s!important}}
      `}</style>

      {/* ═══ TITLE BAR ═══ */}
      <header style={{display:"flex",alignItems:"center",gap:10,padding:"7px 16px",background:C.bgAlt,borderBottom:`1px solid ${C.borderLight}`,flexShrink:0}}>
        <button className="side-btn">{I.back}</button>
        <span style={{fontSize:13,fontWeight:600}}>200화</span>
        <span style={{fontSize:12,color:C.inkMuted}}>이중 그림자</span>
        <span style={{fontSize:10,color:C.success,fontWeight:500,padding:"1px 6px",borderRadius:3,background:`${C.success}08`}}>초고</span>
        <div style={{flex:1}}/>
        <span className="mono" style={{fontSize:11,color:charCount>=target?C.success:C.inkMuted,fontWeight:500}}>{charCount.toLocaleString()}</span>
        <span style={{fontSize:10,color:C.inkMuted}}>/ {target.toLocaleString()}</span>
        <div style={{width:48,height:3,borderRadius:2,background:C.borderLight}}>
          <div style={{width:`${Math.min(100,(charCount/target)*100)}%`,height:"100%",borderRadius:2,background:charCount>=target?C.success:C.coral,transition:"width .3s"}}/>
        </div>
        {feed.length>0&&sideMode===0&&(
          <button onClick={()=>setSideMode(1)} className="side-btn" style={{position:"relative"}}>
            {I.alert}
            <span style={{position:"absolute",top:-3,right:-5,minWidth:14,height:14,borderRadius:7,background:C.error,color:"#fff",fontSize:8,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 3px"}}>{feed.length}</span>
          </button>
        )}
        {/* #9: Fixed escape character */}
        <button onClick={()=>setSideMode(p=>p===0?1:0)} className="side-btn"
          style={{color:sideMode>0?C.coral:C.inkMuted}} title="사이드바 토글">{I.sidebar}</button>
      </header>

      {/* ═══ MAIN ═══ */}
      <div style={{flex:1,display:"flex",overflow:"hidden"}}>

        {/* ── EDITOR ── */}
        <div ref={editorRef} style={{flex:1,overflow:"auto",background:C.surface,position:"relative"}} onMouseUp={handleSelEnd}>
          <div style={{maxWidth:680,margin:"0 auto",padding:"48px 56px 120px 48px",position:"relative"}}>
            {MS.map(p=>{
              const mk=markers[p.id];
              const hl=activePara===p.id;
              return(
                <div key={p.id} ref={el=>{paraRefs.current[p.id]=el;}}
                  className={hl?"para-hl":""}
                  style={{position:"relative",paddingRight:20,minHeight:p.text?undefined:16,transition:"background .3s"}}>
                  {mk&&(
                    <div style={{position:"absolute",right:0,top:6,display:"flex",flexDirection:"column",gap:4}}>
                      {mk.map(m=>(
                        <div key={m.id} className="marker" onClick={()=>goToFeed(m.id)}
                          style={{background:m.color,opacity:0.6}}
                          title={feed.find(f=>f.id===m.id)?.title}/>
                      ))}
                    </div>
                  )}
                  <p style={{fontSize:16,lineHeight:2.1,color:C.ink}}>
                    {/* #2 + #10: Combined entity + error highlight renderer */}
                    <HText text={p.text} paraId={p.id}
                      inlineHLs={activeInlineHLs}
                      activeFeedIds={activeFeedIds}
                      onEntity={id=>{if(!id)return;openCodex(id);if(sideMode===0)setSideMode(1);}}
                      onFeedClick={feedId=>{goToFeed(feedId);}}/>
                  </p>
                </div>
              );
            })}
          </div>

          {/* #7: Floating bar (scroll-offset fixed) */}
          {selBar&&(
            <div className="fbar" style={{left:selBar.x,top:selBar.y,transform:"translate(-50%,-100%)"}}>
              <button onClick={()=>setCatPick(p=>!p)} style={{display:"flex",alignItems:"center",gap:4}}>
                <span style={{display:"flex"}}>{I.plus}</span>설정 등록
              </button>
              <button onClick={()=>{toast("메모 추가됨");setSelBar(null);}}>메모</button>
              <button onClick={()=>{setQ(selBar.text);setSelBar(null);if(sideMode===0)setSideMode(1);setTimeout(()=>searchRef.current?.focus(),100);}}>검색</button>
              {catPick&&(
                <div className="cpick">
                  {CATS.map(c=>(
                    <button key={c.id} onClick={()=>registerEntry(c.id)}>
                      <span style={{width:6,height:6,borderRadius:"50%",background:c.color}}/>
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── SIDEBAR ── */}
        {sideMode>0&&(
          <div style={{width:sideW,minWidth:sideW,maxWidth:sideW,background:C.bgAlt,borderLeft:`1px solid ${C.borderLight}`,
            display:"flex",flexDirection:"column",overflow:"hidden",position:"relative",
            transition:`all .25s ${ease}`,animation:"fadeIn .12s"}}>

            {/* Search bar */}
            <div style={{padding:"8px 10px",borderBottom:`1px solid ${C.borderLight}`,flexShrink:0,display:"flex",alignItems:"center",gap:6}}>
              <div style={{position:"relative",flex:1}}>
                <span style={{position:"absolute",left:9,top:"50%",transform:"translateY(-50%)",color:C.inkMuted,display:"flex"}}>{sv(<><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></>,13)}</span>
                <input ref={searchRef} value={q} onChange={e=>setQ(e.target.value)} placeholder={"설정 검색\u2026 \u2318K"}
                  style={{width:"100%",padding:"7px 8px 7px 30px",borderRadius:8,border:`1px solid ${C.borderLight}`,fontSize:12,fontFamily:"inherit",color:C.ink,background:C.surface,outline:"none",transition:"border-color .12s"}}
                  onFocus={e=>e.target.style.borderColor=C.coral}
                  onBlur={e=>e.target.style.borderColor=C.borderLight}/>
              </div>
              <button onClick={()=>setSideMode(p=>p===1?2:1)} className="side-btn" style={{padding:4}}
                title={sideMode===1?"넓게":"좁게"}>{sideMode===1?I.expand:I.shrink}</button>
            </div>

            {/* Scrollable content */}
            <div style={{flex:1,overflow:"auto",padding:"8px 10px",position:"relative"}}>

              {/* Search results OR Feed — always visible (codex panel floats on top) */}
              {searchResults!==null?(
                <div style={{animation:"fadeIn .1s",paddingBottom:codexId?"55%":0,transition:"padding-bottom .22s"}}>
                  <div style={{fontSize:10,color:C.inkMuted,marginBottom:8,padding:"0 2px"}}>검색 결과 · {searchResults.length}</div>
                  {searchResults.length===0?(
                    <div style={{textAlign:"center",padding:"32px 0",color:C.inkMuted,fontSize:11}}>결과 없음</div>
                  ):searchResults.map(e=>(
                    <div key={e.id} onClick={()=>openCodex(e.id)}
                      className="fcard" style={{borderLeft:`3px solid ${CATS.find(c=>c.id===e.cat)?.color||C.border}`}}>
                      <div style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{width:6,height:6,borderRadius:"50%",background:CATS.find(c=>c.id===e.cat)?.color}}/>
                        <span style={{fontSize:13,fontWeight:600,flex:1}}>{e.name}</span>
                        {e.grade&&e.grade!=="?"&&<span className="mono" style={{fontSize:10,fontWeight:700,color:GC[e.grade]}}>{e.grade}</span>}
                      </div>
                      <div style={{fontSize:11,color:C.inkMuted,marginTop:3}}>{e.dynamic[0]?.[1]||""}</div>
                    </div>
                  ))}
                </div>
              ):(
                /* ── Feed ── */
                <div style={{paddingBottom:codexId?"55%":0,transition:"padding-bottom .22s"}}>
                  {/* Summary bar */}
                  <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:10,padding:"0 2px"}}>
                    {feedCounts.contra>0&&<span style={{fontSize:10,fontWeight:600,color:C.error,display:"flex",alignItems:"center",gap:3}}>
                      <span style={{width:5,height:5,borderRadius:"50%",background:C.error}}/>모순 {feedCounts.contra}</span>}
                    {feedCounts.suggest>0&&<span style={{fontSize:10,fontWeight:600,color:C.purple,display:"flex",alignItems:"center",gap:3}}>
                      <span style={{width:5,height:5,borderRadius:"50%",background:C.purple}}/>제안 {feedCounts.suggest}</span>}
                    {feedCounts.proof>0&&<span style={{fontSize:10,fontWeight:600,color:C.info,display:"flex",alignItems:"center",gap:3}}>
                      <span style={{width:5,height:5,borderRadius:"50%",background:C.info}}/>교정 {feedCounts.proof}
                      <button onClick={applyAll} style={{fontSize:9,color:C.success,fontWeight:500,background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",marginLeft:2,textDecoration:"underline",textUnderlineOffset:2}}>전체 적용</button>
                    </span>}
                  </div>

                  {/* #4: Feed with group separators */}
                  {sortedFeed.map((f,idx)=>{
                    const prev=idx>0?sortedFeed[idx-1]:null;
                    const needSep=prev&&prev.kind!==f.kind;
                    const groupLabel=f.kind==="contra"?"모순":f.kind==="suggest"?"AI 제안":"교정";
                    const showSep=needSep||idx===0;
                    return(
                      <div key={f.id}>
                        {showSep&&(
                          <div className="feed-sep">
                            <span style={{color:f.color}}>{groupLabel} {feedCounts[f.kind]}</span>
                          </div>
                        )}
                        <div ref={el=>{feedRefs.current[f.id]=el;}}
                          className={`fcard ${activeFeedId===f.id?"hl":""}`}
                          onClick={()=>goToPara(f.para)}
                          style={{borderLeft:`3px solid ${f.color}`}}>

                          {/* Header — #5: real para number + preview */}
                          <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:f.kind==="proof"?0:5}}>
                            {f.kind==="contra"&&<span style={{color:f.color,display:"flex"}}>{I.alert}</span>}
                            {f.kind==="suggest"&&<span style={{color:f.color,display:"flex"}}>{I.sparkle}</span>}
                            {f.kind==="proof"&&<span style={{color:f.color,display:"flex"}}>{I.pen}</span>}
                            <span style={{fontSize:11,fontWeight:600,color:f.color}}>{f.title}</span>
                            <span className="mono" style={{fontSize:9,color:C.inkMuted,marginLeft:"auto"}}>{paraLabel(f.para)}</span>
                          </div>

                          {/* #1: Contradiction with action buttons */}
                          {f.kind==="contra"&&(
                            <>
                              <div style={{fontSize:11.5,color:C.ink,lineHeight:1.55}}>{f.desc}</div>
                              {f.entry&&(
                                <div style={{fontSize:10,color:C.inkMuted,marginTop:4}}>
                                  관련: <span style={{fontWeight:500,color:C.inkLight,cursor:"pointer",borderBottom:`1px dashed ${C.inkMuted}40`}}
                                    onClick={e=>{e.stopPropagation();openCodex(f.entry);}}>{CODEX.find(x=>x.id===f.entry)?.name}</span>
                                  <span style={{margin:"0 3px"}}>·</span>{f.field}
                                </div>
                              )}
                              {/* #5: Preview text */}
                              <div style={{fontSize:10,color:C.inkMuted,fontStyle:"italic",marginTop:4,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                                {f.preview}
                              </div>
                              {/* #1: Action buttons for contradictions */}
                              <div style={{display:"flex",gap:4,marginTop:8}}>
                                <button onClick={e=>{e.stopPropagation();contraIgnore(f.id);}}
                                  style={{flex:1,padding:"5px 0",borderRadius:6,border:`1px solid ${C.borderLight}`,background:"none",
                                    fontSize:10,fontWeight:500,color:C.inkMuted,cursor:"pointer",fontFamily:"inherit",transition:"all .12s"}}
                                  onMouseEnter={e=>{e.currentTarget.style.borderColor=C.warn;e.currentTarget.style.color=C.warn;}}
                                  onMouseLeave={e=>{e.currentTarget.style.borderColor=C.borderLight;e.currentTarget.style.color=C.inkMuted;}}>
                                  무시 (의도적)
                                </button>
                                <button onClick={e=>{e.stopPropagation();contraFixed(f.id);}}
                                  style={{flex:1,padding:"5px 0",borderRadius:6,border:`1px solid ${C.borderLight}`,background:"none",
                                    fontSize:10,fontWeight:500,color:C.inkMuted,cursor:"pointer",fontFamily:"inherit",transition:"all .12s"}}
                                  onMouseEnter={e=>{e.currentTarget.style.borderColor=C.success;e.currentTarget.style.color=C.success;}}
                                  onMouseLeave={e=>{e.currentTarget.style.borderColor=C.borderLight;e.currentTarget.style.color=C.inkMuted;}}>
                                  수정 완료
                                </button>
                              </div>
                            </>
                          )}

                          {/* Suggestion */}
                          {f.kind==="suggest"&&(
                            <>
                              <div style={{fontSize:11.5,color:C.ink,lineHeight:1.55}}>{f.desc}</div>
                              {sideMode===2&&f.detail&&(
                                <div style={{background:`${C.purple}04`,border:`1px solid ${C.purple}10`,borderRadius:6,padding:"6px 9px",fontSize:10.5,color:C.inkLight,lineHeight:1.5,marginTop:6}}>{f.detail}</div>
                              )}
                              <div style={{fontSize:10,color:C.inkMuted,fontStyle:"italic",marginTop:3,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                                {f.preview}
                              </div>
                              <div style={{display:"flex",alignItems:"center",gap:4,marginTop:6}}>
                                <span className="mono" style={{fontSize:9,color:f.confidence>=90?C.success:f.confidence>=80?C.info:C.warn,fontWeight:600}}>{f.confidence}%</span>
                                {f.entry&&(
                                  <span style={{fontSize:9,color:C.inkMuted,cursor:"pointer",borderBottom:`1px dashed ${C.inkMuted}30`}}
                                    onClick={e=>{e.stopPropagation();openCodex(f.entry);}}>{CODEX.find(x=>x.id===f.entry)?.name}</span>
                                )}
                                <div style={{flex:1}}/>
                                <button onClick={e=>{e.stopPropagation();dismiss(f.id);}} className="side-btn" style={{width:24,height:24,borderRadius:6,border:`1px solid ${C.borderLight}`}}
                                  onMouseEnter={e=>{e.currentTarget.style.color=C.error;e.currentTarget.style.borderColor=C.error;}}
                                  onMouseLeave={e=>{e.currentTarget.style.color=C.inkMuted;e.currentTarget.style.borderColor=C.borderLight;}}>{I.x}</button>
                                <button onClick={e=>{e.stopPropagation();approve(f.id);}} className="side-btn" style={{width:24,height:24,borderRadius:6,border:`1px solid ${C.borderLight}`}}
                                  onMouseEnter={e=>{e.currentTarget.style.color=C.success;e.currentTarget.style.borderColor=C.success;}}
                                  onMouseLeave={e=>{e.currentTarget.style.color=C.inkMuted;e.currentTarget.style.borderColor=C.borderLight;}}>{I.check}</button>
                              </div>
                            </>
                          )}

                          {/* Proof */}
                          {f.kind==="proof"&&(
                            <div style={{display:"flex",alignItems:"center",gap:5,marginTop:2,flexWrap:"wrap"}}>
                              <span style={{textDecoration:"line-through",color:C.error,opacity:0.6,fontSize:12}}>{f.orig}</span>
                              <span style={{color:C.inkMuted,fontSize:10}}>→</span>
                              <span style={{fontWeight:500,color:C.success,fontSize:12}}>{f.fix}</span>
                              {sideMode===2&&f.reason&&<span style={{fontSize:9,color:C.inkMuted,flexBasis:"100%",marginTop:2}}>{f.reason}</span>}
                              <div style={{flex:1}}/>
                              <button onClick={e=>{e.stopPropagation();dismiss(f.id);}} className="side-btn" style={{padding:2}}>{I.x}</button>
                              <button onClick={e=>{e.stopPropagation();applyProof(f.id);}} className="side-btn" style={{padding:2,color:C.success}}>{I.check}</button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* #8: Empty feed → detected entities */}
                  {feed.length===0&&(
                    <div style={{animation:"fadeIn .3s"}}>
                      <div style={{textAlign:"center",padding:"32px 0 20px"}}>
                        <div style={{width:40,height:40,borderRadius:"50%",background:`${C.success}0C`,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 12px",color:C.success}}>{I.check}</div>
                        <div style={{fontSize:13,fontWeight:600,marginBottom:4}}>이 회차 검토 완료</div>
                        <div style={{fontSize:11,color:C.inkMuted}}>모든 항목을 처리했습니다</div>
                      </div>
                      {/* Detected entities in this episode */}
                      <div className="feed-sep"><span style={{color:C.inkMuted}}>이 회차 등장 설정 · {DETECTED.length}</span></div>
                      {DETECTED.map(e=>(
                        <div key={e.id} onClick={()=>openCodex(e.id)}
                          className="fcard" style={{borderLeft:`3px solid ${CATS.find(c=>c.id===e.cat)?.color||C.border}`,padding:"8px 12px"}}>
                          <div style={{display:"flex",alignItems:"center",gap:6}}>
                            <span style={{width:5,height:5,borderRadius:"50%",background:CATS.find(c=>c.id===e.cat)?.color}}/>
                            <span style={{fontSize:12,fontWeight:600,flex:1}}>{e.name}</span>
                            {e.grade&&e.grade!=="?"&&<span className="mono" style={{fontSize:9,fontWeight:700,color:GC[e.grade]}}>{e.grade}</span>}
                            <span style={{fontSize:10,color:C.inkMuted}}>{e.dynamic[0]?.[1]}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* #3: Codex as BOTTOM SLIDE-UP PANEL (not full cover) */}
              {curCodex&&(
                <div style={{
                  position:"absolute",left:0,right:0,bottom:0,
                  height:codexId?"55%":"0",
                  background:C.surface,zIndex:10,overflow:"auto",
                  animation:"slideUpPanel .22s ease",
                  borderTop:`1px solid ${C.border}`,
                  borderRadius:"12px 12px 0 0",
                  boxShadow:"0 -4px 20px rgba(30,41,59,.06)",
                }}>
                  {/* Drag handle */}
                  <div style={{display:"flex",justifyContent:"center",padding:"6px 0 2px",cursor:"grab"}}>
                    <div style={{width:32,height:3,borderRadius:2,background:C.border}}/>
                  </div>
                  {/* Header */}
                  <div style={{padding:"4px 14px 8px",display:"flex",alignItems:"center",gap:8,position:"sticky",top:0,background:C.surface,zIndex:1}}>
                    <button onClick={closeCodex} className="side-btn">{I.back}</button>
                    <span style={{width:7,height:7,borderRadius:"50%",background:CATS.find(c=>c.id===curCodex.cat)?.color}}/>
                    <span style={{fontSize:14,fontWeight:700,flex:1,letterSpacing:"-0.2px"}}>{curCodex.name}</span>
                    {curCodex.grade&&curCodex.grade!=="?"&&<span className="mono" style={{fontSize:12,fontWeight:700,color:GC[curCodex.grade]}}>{curCodex.grade}</span>}
                    {curCodex.grade==="?"&&<span className="mono" style={{fontSize:12,fontWeight:600,color:C.warn}}>?</span>}
                  </div>

                  <div style={{padding:"4px 14px 16px"}}>
                    {/* Dynamic state */}
                    <section style={{marginBottom:14}}>
                      <div className="mono" style={{fontSize:9,fontWeight:500,letterSpacing:"2.5px",textTransform:"uppercase",color:C.inkMuted,marginBottom:6}}>현재 상태</div>
                      {curCodex.dynamic.map(([k,v,note],i,arr)=>(
                        <div key={k} style={{display:"flex",gap:8,padding:"6px 0",borderBottom:i<arr.length-1?`1px solid ${C.borderLight}`:"none"}}>
                          <span style={{width:46,flexShrink:0,fontSize:11,fontWeight:600,color:C.inkLight,textAlign:"right"}}>{k}</span>
                          <div style={{flex:1}}>
                            <span style={{fontSize:12,color:C.ink,lineHeight:1.5}}>{v}</span>
                            {note&&<div style={{fontSize:9.5,color:C.warn,marginTop:1,fontWeight:500}}>{note}</div>}
                          </div>
                        </div>
                      ))}
                    </section>

                    {/* Skills */}
                    {curCodex.skills?.length>0&&(
                      <section style={{marginBottom:14}}>
                        <div className="mono" style={{fontSize:9,fontWeight:500,letterSpacing:"2.5px",textTransform:"uppercase",color:C.inkMuted,marginBottom:6}}>스킬</div>
                        <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                          {curCodex.skills.map((s,i)=>(
                            <span key={i} style={{padding:"3px 8px",borderRadius:5,fontSize:11,fontWeight:500,background:`${C.purple}08`,color:C.purple}}>{s}</span>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Speech */}
                    {curCodex.speech?.length>0&&(
                      <section style={{marginBottom:14}}>
                        <div className="mono" style={{fontSize:9,fontWeight:500,letterSpacing:"2.5px",textTransform:"uppercase",color:C.inkMuted,marginBottom:6}}>말투</div>
                        <div style={{paddingLeft:10,borderLeft:`2px solid ${C.coral}35`}}>
                          {curCodex.speech.map((s,i)=><p key={i} style={{fontSize:11.5,color:C.inkLight,fontStyle:"italic",lineHeight:1.6,marginBottom:2}}>{s}</p>)}
                        </div>
                      </section>
                    )}

                    {/* Relations */}
                    {curCodex.rels?.length>0&&(
                      <section style={{marginBottom:14}}>
                        <div className="mono" style={{fontSize:9,fontWeight:500,letterSpacing:"2.5px",textTransform:"uppercase",color:C.inkMuted,marginBottom:6}}>관계</div>
                        {curCodex.rels.map((r,i)=>(
                          <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"5px 0",cursor:"pointer"}}
                            onClick={()=>{const t=CODEX.find(e=>e.name===r.name);if(t){setCodexId(t.id);setProfileOpen(false);}}}>
                            <span style={{width:5,height:5,borderRadius:"50%",background:r.color}}/>
                            <span style={{fontSize:12,fontWeight:600,flex:1}}>{r.name}</span>
                            <span style={{fontSize:10.5,color:C.inkMuted}}>{r.type}</span>
                            <span style={{color:C.inkMuted,display:"flex"}}>{I.chevR}</span>
                          </div>
                        ))}
                      </section>
                    )}

                    {/* Static profile */}
                    <button onClick={()=>setProfileOpen(p=>!p)}
                      style={{display:"flex",alignItems:"center",gap:5,background:"none",border:"none",cursor:"pointer",color:C.inkMuted,fontSize:10.5,fontWeight:500,fontFamily:"inherit",padding:"4px 0",width:"100%",transition:"color .12s"}}
                      onMouseEnter={e=>e.currentTarget.style.color=C.inkLight}
                      onMouseLeave={e=>e.currentTarget.style.color=C.inkMuted}>
                      <span style={{transform:profileOpen?"rotate(90deg)":"rotate(0)",transition:"transform .15s",display:"flex"}}>{I.chevR}</span>
                      고정 프로필
                    </button>
                    {profileOpen&&(
                      <div style={{animation:"fadeIn .15s",paddingTop:4}}>
                        {curCodex.static_.map(([k,v],i,arr)=>(
                          <div key={k} style={{display:"flex",gap:8,padding:"5px 0",borderBottom:i<arr.length-1?`1px solid ${C.borderLight}`:"none"}}>
                            <span style={{width:46,flexShrink:0,fontSize:11,fontWeight:600,color:C.inkLight,textAlign:"right"}}>{k}</span>
                            <span style={{fontSize:12,color:C.ink,lineHeight:1.5}}>{v}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{marginTop:14,paddingTop:8,borderTop:`1px solid ${C.borderLight}`,display:"flex",justifyContent:"space-between"}}>
                      <span className="mono" style={{fontSize:9.5,color:C.inkMuted}}>{curCodex.ep}</span>
                      <span style={{fontSize:9.5,color:C.inkMuted}}>{curCodex.at}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div style={{padding:"6px 14px",borderTop:`1px solid ${C.borderLight}`,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <span style={{fontSize:10,color:C.inkMuted}}>Free · {CODEX.length}/50</span>
              <button style={{fontSize:10,color:C.coral,fontWeight:500,background:"none",border:"none",cursor:"pointer",fontFamily:"inherit"}}>코덱스 전체 보기</button>
            </div>
          </div>
        )}
      </div>

      {/* ═══ BOTTOM BAR ═══ */}
      <footer style={{display:"flex",alignItems:"center",gap:14,padding:"5px 16px",background:C.bgAlt,borderTop:`1px solid ${C.borderLight}`,flexShrink:0,fontSize:10,color:C.inkMuted}}>
        <span>자동 저장됨 · 14:32</span>
        <div style={{flex:1}}/>
        <span>공백 포함 {MS.reduce((n,p)=>n+p.text.length,0).toLocaleString()}자</span>
        <span style={{color:C.border}}>|</span>
        <span>공백 제외 {charCount.toLocaleString()}자</span>
      </footer>

      <div className="toasts">
        {toasts.map(t=>(<div key={t.id} className="toast">{t.m}</div>))}
      </div>
    </div>
  );
}
