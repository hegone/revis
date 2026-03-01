import { useState, useRef, useCallback, useMemo, useEffect } from "react";

/* ═══════════════════════════════════════════════════════════
   REVIS CODEX v3 — 작가의 설정집 (Full Feature)

   New in v3:
   - Episode range highlight (Option C)
   - Entry creation modal (centered popup, category-aware)
   - Delete confirmation with consequence count
   - Confirmed / Draft status + filter
   - Sort options (mentions, recent change, first appearance, name)
   - Key moments timeline in detail panel
   - Batch confirm/dismiss on AI changes
   - Export placeholder
   - Protagonist determined by data (highest mentions), not index
   ═══════════════════════════════════════════════════════════ */

const C = {
  bg: "#FAFAF7", bgAlt: "#F3F2EE", surface: "#FFF",
  ink: "#1E293B", inkLight: "#475569", inkMuted: "#94A3B8",
  coral: "#F0625E", coralLight: "#FEF1F0", coralDark: "#D94A47",
  border: "#E8E6E1", borderLight: "#F0EEEA",
  error: "#DC2626", warn: "#F59E0B", success: "#10B981",
  info: "#3B82F6", purple: "#8B5CF6",
};
const ease = "cubic-bezier(.16,1,.3,1)";

const sv = (d, s = 16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const I = {
  search: sv(<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>),
  sparkle: sv(<><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.582a.5.5 0 0 1 0 .963L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /></>),
  sparkleSm: sv(<><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.582a.5.5 0 0 1 0 .963L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /></>, 10),
  chevD: sv(<><path d="m6 9 6 6 6-6" /></>, 14),
  plus: sv(<><path d="M5 12h14" /><path d="M12 5v14" /></>),
  pen: sv(<><path d="M12 20h9" /><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" /></>),
  x: sv(<><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>, 14),
  check: sv(<><polyline points="20 6 9 17 4 12" /></>),
  back: sv(<><path d="m15 18-6-6 6-6" /></>, 14),
  chevR: sv(<><path d="m9 18 6-6-6-6" /></>, 14),
  user: sv(<><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>),
  map: sv(<><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" /></>),
  sword: sv(<><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" /><line x1="13" y1="19" x2="19" y2="13" /><line x1="16" y1="16" x2="20" y2="20" /><line x1="19" y1="21" x2="21" y2="19" /></>),
  zap: sv(<><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></>),
  building: sv(<><rect width="16" height="20" x="4" y="2" rx="2" ry="2" /><path d="M9 22v-4h6v4" /><path d="M8 6h.01" /><path d="M16 6h.01" /><path d="M12 6h.01" /><path d="M12 10h.01" /><path d="M12 14h.01" /><path d="M16 10h.01" /><path d="M16 14h.01" /><path d="M8 10h.01" /><path d="M8 14h.01" /></>),
  book: sv(<><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></>),
  trash: sv(<><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></>, 14),
  download: sv(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></>, 14),
  sort: sv(<><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/></>, 14),
  filter: sv(<><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></>, 14),
  ext: sv(<><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></>, 14),
};

const GRADE_STYLE = {
  F:{color:"#94A3B8",bg:"#94A3B814"}, E:{color:"#6B7280",bg:"#6B728014"},
  D:{color:"#059669",bg:"#05966914"}, C:{color:"#2563EB",bg:"#2563EB14"},
  B:{color:"#7C3AED",bg:"#7C3AED14"}, A:{color:"#D97706",bg:"#D9770614"},
  S:{color:"#DC2626",bg:"#DC262614"}, SS:{color:"#991B1B",bg:"#991B1B18"},
  SSS:{color:"#7F1D1D",bg:"#7F1D1D20"}, "?":{color:C.warn,bg:`${C.warn}14`},
};

const CAT_DEF = {
  character: { label:"캐릭터", icon:I.user, color:C.coral, desc:"등장인물, NPC, 언급만 되는 인물 등",
    fields:["name","grade","appearance","personality","age","affiliation","speech","skills"] },
  place: { label:"장소", icon:I.map, color:C.info, desc:"배경이 되는 장소, 던전, 도시 등",
    fields:["name","location","feature","atmosphere"] },
  item: { label:"아이템", icon:I.sword, color:"#B45309", desc:"무기, 아티팩트, 소모품 등",
    fields:["name","grade","ability","origin","sideEffect"] },
  skill: { label:"스킬", icon:I.zap, color:C.purple, desc:"능력, 마법, 기술 등",
    fields:["name","user","effect","condition","cooldown"] },
  organization: { label:"조직", icon:I.building, color:C.success, desc:"길드, 단체, 국가 등",
    fields:["name","leader","scale","feature","base"] },
};

const FIELD_LABELS = {
  name:"이름", grade:"등급", appearance:"외모", personality:"성격", age:"나이",
  affiliation:"소속", speech:"말투 샘플", skills:"스킬", location:"위치",
  feature:"특징", atmosphere:"분위기", ability:"능력", origin:"출처",
  sideEffect:"부작용", user:"사용자", effect:"효과", condition:"발동 조건",
  cooldown:"쿨타임", leader:"리더", scale:"규모", base:"거점",
};

/* ═══ SAMPLE DATA ═══ */
const INIT_CHARACTERS = [
  { id:"c1",name:"김도현",grade:"A",role:"주인공",status:"confirmed",
    appearance:"검은 머리, 검은 눈, 175cm. 왼손잡이. 오른쪽 관자놀이에 가는 흉터.",
    personality:"냉소적이지만 속정 깊음. 위기 상황에서 냉정해지는 타입.",
    age:"19세",affiliation:"검은별 길드",
    speech:["\u201C검이나 잡아.\u201D","\u201C나한테 기대하지 마.\u201D","\u201C\u2026됐으니까.\u201D"],
    skills:["그림자 보행","암살자의 눈"],
    gradeHistory:[
      {ep:1,grade:"F",note:"각성 전"},{ep:12,grade:"E",note:"첫 각성"},
      {ep:45,grade:"D",note:"검은별 입단"},{ep:98,grade:"C",note:"2차 각성"},
      {ep:156,grade:"B",note:"검은 반지 획득 후"},{ep:199,grade:"A",note:"3차 각성 — 그림자 폭주 제어"},
    ],
    relations:[
      {target:"이서연",type:"동료 → ?",desc:"1화부터 함께. 감정선 암시.",color:C.coral},
      {target:"강민서",type:"사제",desc:"45화~ 검은별 길드 마스터의 직속 제자",color:C.purple},
      {target:"정해원",type:"대립 → 협력",desc:"학원 시절 라이벌. 150화 이후 협력",color:C.warn},
    ],
    episodes:{first:1,last:200,mentions:189},
    keyMoments:[
      {ep:1,label:"첫 등장 — 각성 전 F급"},{ep:12,label:"첫 각성 (E급)"},{ep:42,label:"검은 반지 획득"},
      {ep:45,label:"검은별 길드 입단 (D급)"},{ep:98,label:"2차 각성 (C급)"},
      {ep:156,label:"검은 반지 동조 후 B급"},{ep:199,label:"3차 각성 — A급 달성"},
    ],
    recentChanges:[{ep:199,field:"등급",from:"B급",to:"A급",ai:true},{ep:195,field:"스킬",from:null,to:"그림자 폭주 (미완성)",ai:true}],
  },
  { id:"c2",name:"이서연",grade:"A",role:"히로인",status:"confirmed",
    appearance:"은빛 긴 머리, 청회색 눈, 168cm. 항상 왼쪽 귀에 작은 귀걸이.",
    personality:"냉정하고 분석적. 감정을 잘 드러내지 않지만, 도현 앞에서는 가끔 흔들림.",
    age:"19세",affiliation:"독립 (100화~)",
    speech:["\u201C데이터가 부족해.\u201D","\u201C감정은 전략이 아니야.\u201D"],
    skills:["빙결 마법","결계술"],
    gradeHistory:[{ep:1,grade:"C"},{ep:67,grade:"B"},{ep:134,grade:"A"}],
    relations:[{target:"김도현",type:"동료 → ?",desc:"점차 깊어지는 신뢰",color:C.coral}],
    episodes:{first:1,last:200,mentions:162},
    keyMoments:[{ep:1,label:"첫 등장"},{ep:67,label:"B급 각성"},{ep:100,label:"독립 선언"},{ep:134,label:"A급 달성"}],
    recentChanges:[{ep:198,field:"소속",from:"연합 길드",to:"독립",ai:true}],
  },
  { id:"c3",name:"강민서",grade:"S",role:"조력자",status:"confirmed",
    appearance:"흰 머리, 왼팔 의수(흑금속). 40대 초반이지만 백발.",
    personality:"과묵. 말보다 행동. 제자에게만 유일하게 다정한 면을 보임.",
    age:"42세",affiliation:"검은별 길드 마스터",
    speech:["\u201C검은 거짓말 안 한다.\u201D","\u201C살아 돌아와라. 그게 다다.\u201D"],
    skills:["만검귀환","검기 방출"],
    gradeHistory:[{ep:45,grade:"S"}],
    relations:[{target:"김도현",type:"스승",desc:"직속 제자. 과거의 자신을 투영.",color:C.purple}],
    episodes:{first:45,last:200,mentions:72},
    keyMoments:[{ep:45,label:"첫 등장 — 검은별 마스터"},{ep:120,label:"과거 회상편"}],
    recentChanges:[],
  },
  { id:"c4",name:"정해원",grade:"B",role:"라이벌",status:"confirmed",
    appearance:"갈색 숏컷, 날카로운 인상, 180cm. 검은색 장갑을 항상 착용.",
    personality:"오만하지만 실력으로 뒷받침. 패배를 인정하지 못하는 성격.",
    age:"19세",affiliation:"홍련 길드",
    speech:["\u201C네가 나보다 강하다고? 증명해 봐.\u201D"],
    skills:["화염참","폭렬진"],
    gradeHistory:[{ep:1,grade:"D"},{ep:60,grade:"C"},{ep:140,grade:"B"}],
    relations:[{target:"김도현",type:"라이벌 → 협력",desc:"150화 이후 공동전선",color:C.warn}],
    episodes:{first:3,last:195,mentions:58},
    keyMoments:[{ep:3,label:"첫 등장"},{ep:60,label:"C급 각성"},{ep:140,label:"B급"},{ep:150,label:"공동전선 합류"}],
    recentChanges:[],
  },
  { id:"c5",name:"검은 사제",grade:"?",role:"적대자 (추정)",status:"draft",
    appearance:"검은 로브. 얼굴 미확인. 목소리만 묘사됨.",
    personality:"미상. 도현의 그림자 능력에 관심을 보임.",
    age:"미상",affiliation:"미상",
    speech:["\u201C재미있는 아이로군.\u201D"],
    skills:[],gradeHistory:[],
    relations:[{target:"김도현",type:"?",desc:"200화 마지막에 첫 접촉",color:C.error}],
    episodes:{first:200,last:200,mentions:1},
    keyMoments:[{ep:200,label:"첫 등장 — 정체불명"}],
    recentChanges:[],
  },
];

const INIT_WORLD = [
  {id:"p1",cat:"place",name:"검은별 본부",status:"confirmed",desc:"서울 강남구 지하 3층. 일반인에게는 카페로 위장. 차폐 결계로 감지 불가.",firstEp:45,mentions:38,changes:[],changelogCount:3,contradictionCount:0},
  {id:"p2",cat:"place",name:"붉은 던전 — 7층",status:"confirmed",desc:"S급 던전. 보스: 화염 거인. 붕괴 직전 상태로 진입 금지 구역.",firstEp:180,mentions:12,changes:[{ep:192,field:"상태",to:"붕괴 시작",ai:true}],changelogCount:2,contradictionCount:0},
  {id:"i1",cat:"item",name:"검은 반지",grade:"?",status:"confirmed",desc:"김도현의 그림자 능력을 증폭. 부작용으로 폭주 위험. 정체 미상.",firstEp:42,mentions:67,changes:[{ep:196,field:"부작용",to:"폭주 시 의식 상실 (30초 제한)",ai:true}],changelogCount:5,contradictionCount:1},
  {id:"i2",cat:"item",name:"서연의 귀걸이",grade:"B",status:"confirmed",desc:"빙결 마법 증폭 아티팩트. 어머니의 유품.",firstEp:15,mentions:23,changes:[],changelogCount:1,contradictionCount:0},
  {id:"s1",cat:"skill",name:"그림자 보행",status:"confirmed",desc:"그림자를 매개로 100m 내 순간이동. 쿨타임 10초 (200화 기준).",firstEp:3,mentions:112,changes:[{ep:199,field:"쿨타임",from:"15초",to:"10초",ai:true}],changelogCount:4,contradictionCount:0},
  {id:"s2",cat:"skill",name:"만검귀환",status:"confirmed",desc:"강민서의 고유기. 검 수십 자루를 동시 제어. S급 증명 스킬.",firstEp:48,mentions:18,changes:[],changelogCount:1,contradictionCount:0},
  {id:"s3",cat:"skill",name:"이중 그림자",status:"draft",desc:"그림자 보행의 상위 스킬. 두 개의 그림자를 동시에 조작. 200화에서 첫 성공.",firstEp:200,mentions:1,changes:[],changelogCount:0,contradictionCount:0},
  {id:"o1",cat:"organization",name:"검은별 길드",status:"confirmed",desc:"소수 정예 길드. 정식 인원 23명. 마스터 강민서. 비공식 활동 다수.",firstEp:45,mentions:85,changes:[{ep:197,field:"인원",from:"21명",to:"23명",ai:true}],changelogCount:6,contradictionCount:0},
  {id:"r1",cat:"organization",name:"홍련 길드",status:"confirmed",desc:"대규모 전투 특화 길드. 정해원 소속. 검은별과 라이벌 관계.",firstEp:30,mentions:22,changes:[],changelogCount:1,contradictionCount:0},
];

const INIT_CHANGES = [
  {id:"ch1",ep:199,entry:"김도현",entryId:"c1",field:"등급",from:"B급",to:"A급",cat:"character"},
  {id:"ch2",ep:199,entry:"그림자 보행",entryId:"s1",field:"쿨타임",from:"15초",to:"10초",cat:"skill"},
  {id:"ch3",ep:198,entry:"이서연",entryId:"c2",field:"소속",from:"연합 길드",to:"독립",cat:"character"},
  {id:"ch4",ep:197,entry:"검은별 길드",entryId:"o1",field:"인원",from:"21명",to:"23명",cat:"organization"},
  {id:"ch5",ep:196,entry:"검은 반지",entryId:"i1",field:"부작용",from:null,to:"폭주 시 의식 상실 (30초 제한)",cat:"item"},
  {id:"ch6",ep:195,entry:"김도현",entryId:"c1",field:"스킬",from:null,to:"그림자 폭주 (미완성)",cat:"character"},
  {id:"ch7",ep:192,entry:"붉은 던전 — 7층",entryId:"p2",field:"상태",from:null,to:"붕괴 시작",cat:"place"},
];

const SORT_OPTIONS = [
  {id:"mentions",label:"언급순"}, {id:"recent",label:"최근 변경순"},
  {id:"firstEp",label:"등장순"}, {id:"name",label:"이름순"},
];

/* ═══ MAIN ═══ */
export default function RevisCodex() {
  const [search, setSearch] = useState("");
  const [selectedChar, setSelectedChar] = useState(null);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [worldFilter, setWorldFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all"); // all | confirmed | draft
  const [worldSort, setWorldSort] = useState("mentions");
  const [changesOpen, setChangesOpen] = useState(true);
  const [changes, setChanges] = useState(INIT_CHANGES);

  // Episode range
  const [epRange, setEpRange] = useState({ from: "", to: "" });
  const epActive = epRange.from !== "" || epRange.to !== "";
  const epFrom = parseInt(epRange.from) || 0;
  const epTo = parseInt(epRange.to) || 9999;

  // Modals
  const [createModal, setCreateModal] = useState(false);
  const [createStep, setCreateStep] = useState(0); // 0=category, 1=form
  const [createCat, setCreateCat] = useState(null);
  const [createForm, setCreateForm] = useState({});
  const [deleteModal, setDeleteModal] = useState(null); // {id,name,type,changelogCount,contradictionCount}
  const [sortDropdown, setSortDropdown] = useState(false);
  const [exportDropdown, setExportDropdown] = useState(false);

  const searchRef = useRef(null);
  const [toasts, setToasts] = useState([]);
  const tc = useRef(0);
  const toast = useCallback(m => { const id=++tc.current; setToasts(p=>[...p,{id,m}]); setTimeout(()=>setToasts(p=>p.filter(x=>x.id!==id)),2200); }, []);

  /* Determine protagonist by highest mentions */
  const protagonistId = useMemo(() => {
    let max = 0, id = null;
    INIT_CHARACTERS.forEach(c => { if (c.episodes.mentions > max) { max = c.episodes.mentions; id = c.id; } });
    return id;
  }, []);

  /* Episode range check */
  const inRange = useCallback((firstEp, lastEp) => {
    if (!epActive) return true;
    // Entry overlaps with range?
    const last = lastEp || firstEp;
    return last >= epFrom && firstEp <= epTo;
  }, [epActive, epFrom, epTo]);

  const hasChangeInRange = useCallback((changesArr) => {
    if (!epActive || !changesArr?.length) return false;
    return changesArr.some(ch => ch.ep >= epFrom && ch.ep <= epTo);
  }, [epActive, epFrom, epTo]);

  /* Filter & sort characters */
  const filteredChars = useMemo(() => {
    let chars = [...INIT_CHARACTERS];
    if (statusFilter !== "all") chars = chars.filter(c => c.status === statusFilter);
    if (search.trim()) {
      const s = search.toLowerCase();
      chars = chars.filter(c =>
        c.name.toLowerCase().includes(s) || c.skills.some(sk => sk.includes(search)) ||
        c.affiliation.includes(search) || c.speech.some(sp => sp.includes(search))
      );
    }
    return chars;
  }, [search, statusFilter]);

  /* Filter & sort world */
  const filteredWorld = useMemo(() => {
    let entries = [...INIT_WORLD];
    if (worldFilter !== "all") entries = entries.filter(e => e.cat === worldFilter);
    if (statusFilter !== "all") entries = entries.filter(e => e.status === statusFilter);
    if (search.trim()) entries = entries.filter(e => e.name.includes(search) || e.desc.includes(search));
    // Sort
    entries.sort((a, b) => {
      if (worldSort === "mentions") return b.mentions - a.mentions;
      if (worldSort === "recent") return (b.changes[0]?.ep || 0) - (a.changes[0]?.ep || 0);
      if (worldSort === "firstEp") return a.firstEp - b.firstEp;
      if (worldSort === "name") return a.name.localeCompare(b.name, "ko");
      return 0;
    });
    return entries;
  }, [search, worldFilter, statusFilter, worldSort]);

  /* Filter changes in range */
  const filteredChanges = useMemo(() => {
    if (!epActive) return changes;
    return changes.filter(ch => ch.ep >= epFrom && ch.ep <= epTo);
  }, [changes, epActive, epFrom, epTo]);

  /* Group changes by episode */
  const changesByEp = useMemo(() => {
    const map = new Map();
    filteredChanges.forEach(ch => {
      if (!map.has(ch.ep)) map.set(ch.ep, []);
      map.get(ch.ep).push(ch);
    });
    return [...map.entries()].sort((a, b) => b[0] - a[0]);
  }, [filteredChanges]);

  /* Keyboard */
  useEffect(() => {
    const h = e => {
      if ((e.metaKey||e.ctrlKey) && e.key==="k") { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === "Escape") {
        if (deleteModal) { setDeleteModal(null); return; }
        if (createModal) { setCreateModal(false); setCreateStep(0); setCreateCat(null); return; }
        if (selectedChar) { setSelectedChar(null); return; }
        if (selectedEntry) { setSelectedEntry(null); return; }
        if (search) { setSearch(""); }
      }
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [selectedChar, selectedEntry, search, createModal, deleteModal]);

  /* Batch actions */
  const confirmAllChanges = () => { setChanges([]); toast(`${filteredChanges.length}건의 변경사항을 확인했습니다`); };
  const confirmChange = (id) => { setChanges(p => p.filter(x => x.id !== id)); toast("변경 확인됨"); };

  /* Create flow */
  const startCreate = () => { setCreateModal(true); setCreateStep(0); setCreateCat(null); setCreateForm({}); };
  const pickCategory = (cat) => { setCreateCat(cat); setCreateStep(1); setCreateForm({ name: "" }); };
  const submitCreate = () => {
    if (!createForm.name?.trim()) { toast("이름을 입력해 주세요"); return; }
    toast(`"${createForm.name}" ${CAT_DEF[createCat].label} 등록됨`);
    setCreateModal(false); setCreateStep(0); setCreateCat(null);
  };

  /* Delete flow */
  const confirmDelete = () => {
    toast(`"${deleteModal.name}" 삭제됨`);
    setDeleteModal(null);
  };

  const curChar = INIT_CHARACTERS.find(c => c.id === selectedChar);
  const curEntry = INIT_WORLD.find(e => e.id === selectedEntry);

  return (
    <div style={{ fontFamily:"'Noto Sans KR',sans-serif", background:C.bg, color:C.ink, minHeight:"100vh" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Libre+Bodoni:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Noto+Sans+KR:wght@300;400;500;600;700&family=Noto+Serif+KR:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
        *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
        ::selection{background:${C.coralLight};color:${C.coral}}
        .font-serif{font-family:'Noto Serif KR',serif}
        .font-display{font-family:'Libre Bodoni',serif}
        .mono{font-family:'JetBrains Mono',monospace}
        ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:${C.border};border-radius:10px}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes slideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes slideIn{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:translateX(0)}}
        *:focus-visible{outline:2px solid ${C.coral};outline-offset:2px;border-radius:4px}
        .char-card{background:${C.surface};border:1px solid ${C.borderLight};border-radius:12px;cursor:pointer;transition:all .3s ${ease};overflow:hidden}
        .char-card:hover{border-color:${C.border};box-shadow:0 8px 32px rgba(30,41,59,0.06);transform:translateY(-2px)}
        .char-card:hover .char-name{color:${C.coral}}
        .char-card.dimmed{opacity:.45;filter:grayscale(.3)}
        .char-card.dimmed:hover{opacity:.7;transform:none;box-shadow:none}
        .world-row{display:flex;align-items:flex-start;gap:16px;padding:16px 0;border-bottom:1px solid ${C.borderLight};cursor:pointer;transition:all .2s ease}
        .world-row:hover{background:${C.surface};margin:0 -16px;padding:16px;border-radius:10px;border-color:transparent}
        .world-row:last-child{border-bottom:none}
        .world-row.dimmed{opacity:.4;filter:grayscale(.3)}
        .world-row.dimmed:hover{opacity:.6}
        .change-row{display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid ${C.borderLight}}
        .change-row:last-child{border-bottom:none}
        .detail-overlay{position:fixed;inset:0;background:rgba(30,41,59,0.08);backdrop-filter:blur(4px);z-index:100;animation:fadeIn .2s ease}
        .detail-panel{position:fixed;top:0;right:0;bottom:0;width:min(560px,90vw);background:${C.bg};border-left:1px solid ${C.border};z-index:101;overflow-y:auto;animation:slideIn .35s ${ease}}
        .speech-line{padding:8px 14px;background:${C.surface};border:1px solid ${C.borderLight};border-radius:2px 10px 10px 10px;font-size:13px;color:${C.inkLight};font-style:italic;line-height:1.6}
        .rel-line{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:8px;transition:background .15s ease;cursor:pointer}
        .rel-line:hover{background:${C.bgAlt}}
        .grade-step{display:flex;align-items:center;gap:12px;position:relative;padding-left:20px}
        .grade-step::before{content:'';position:absolute;left:5px;top:0;bottom:-20px;width:1.5px;background:${C.borderLight}}
        .grade-step:last-child::before{display:none}
        .grade-step::after{content:'';position:absolute;left:1px;top:50%;width:10px;height:10px;border-radius:50%;border:2px solid ${C.border};background:${C.surface};transform:translateY(-50%)}
        .cat-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0}
        .toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:${C.ink};color:#fff;padding:10px 20px;border-radius:10px;font-size:13px;font-weight:500;z-index:200;animation:slideUp .25s ${ease};pointer-events:none}
        .sl{font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:500;letter-spacing:2.5px;text-transform:uppercase;color:${C.inkMuted}}
        .btn-s{display:inline-flex;align-items:center;gap:5px;padding:6px 14px;border-radius:8px;border:1px solid ${C.borderLight};background:${C.surface};color:${C.inkLight};font-size:12px;font-weight:500;cursor:pointer;transition:all .2s ease;font-family:inherit;position:relative}
        .btn-s:hover{border-color:${C.coral};color:${C.coral}}
        .ai-badge{display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:600;color:${C.purple};background:${C.purple}0A;padding:2px 7px;border-radius:4px}
        .modal-bg{position:fixed;inset:0;background:rgba(30,41,59,0.18);backdrop-filter:blur(6px);z-index:150;animation:fadeIn .15s ease;display:flex;align-items:center;justify-content:center}
        .modal{background:${C.surface};border-radius:16px;width:min(520px,92vw);max-height:85vh;overflow-y:auto;box-shadow:0 24px 80px rgba(30,41,59,0.15);animation:slideUp .3s ${ease}}
        .draft-mark{border:1.5px dashed ${C.warn}60;background:${C.warn}06}
        .inp{width:100%;padding:9px 14px;background:${C.bgAlt};border:1px solid transparent;border-radius:8px;font-size:13px;color:${C.ink};outline:none;font-family:inherit;transition:border-color .15s}
        .inp:focus{border-color:${C.coral};background:${C.surface};box-shadow:0 0 0 3px ${C.coral}14}
        .dd{position:absolute;top:calc(100% + 4px);right:0;background:${C.surface};border:1px solid ${C.border};border-radius:10px;box-shadow:0 8px 24px rgba(30,41,59,0.1);padding:4px;min-width:140px;z-index:10;animation:fadeIn .12s ease}
        .dd button{display:flex;align-items:center;gap:8px;width:100%;padding:7px 12px;border:none;background:none;font-size:12px;font-family:inherit;cursor:pointer;border-radius:6px;color:${C.inkLight};transition:all .1s}
        .dd button:hover{background:${C.bgAlt}}
        .dd button.active{color:${C.coral};font-weight:600}
      `}</style>

      {/* ═══ HEADER ═══ */}
      <header style={{
        padding:"16px 32px",display:"flex",alignItems:"center",gap:16,flexWrap:"wrap",
        borderBottom:`1px solid ${C.borderLight}`,background:C.bg,position:"sticky",top:0,zIndex:50,
      }}>
        <div style={{display:"flex",alignItems:"baseline",gap:12,flexShrink:0}}>
          <span className="font-display" style={{fontSize:18,fontWeight:600,letterSpacing:-0.5}}>Revis</span>
          <span style={{color:C.border}}>·</span>
          <span style={{fontSize:14,fontWeight:500,color:C.inkLight}}>그림자 사냥꾼</span>
          <span className="mono" style={{fontSize:11,color:C.inkMuted}}>200화</span>
        </div>

        {/* Search */}
        <div style={{flex:1,maxWidth:360,position:"relative"}}>
          <div style={{position:"absolute",left:12,top:"50%",transform:"translateY(-50%)",color:C.inkMuted,display:"flex"}}>{I.search}</div>
          <input ref={searchRef} value={search} onChange={e=>setSearch(e.target.value)} placeholder="설정 검색…"
            className="inp" style={{paddingLeft:36,background:C.bgAlt}}/>
          {!search && <span className="mono" style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",fontSize:10,color:C.inkMuted,background:C.surface,padding:"2px 6px",borderRadius:4,border:`1px solid ${C.borderLight}`}}>⌘K</span>}
          {search && <button onClick={()=>setSearch("")} style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",cursor:"pointer",color:C.inkMuted,display:"flex",padding:2}}>{I.x}</button>}
        </div>

        {/* Episode range */}
        <div style={{display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
          <span style={{fontSize:11,color:C.inkMuted,fontWeight:500}}>회차</span>
          <input value={epRange.from} onChange={e=>setEpRange(p=>({...p,from:e.target.value.replace(/\D/g,"")}))}
            placeholder="1" className="mono" style={{width:48,padding:"5px 8px",borderRadius:6,border:`1px solid ${epActive?C.coral+"60":C.borderLight}`,fontSize:11,textAlign:"center",background:epActive?C.coralLight:C.bgAlt,outline:"none",fontFamily:"'JetBrains Mono',monospace",color:C.ink,transition:"all .15s"}}/>
          <span style={{color:C.inkMuted,fontSize:11}}>–</span>
          <input value={epRange.to} onChange={e=>setEpRange(p=>({...p,to:e.target.value.replace(/\D/g,"")}))}
            placeholder="200" className="mono" style={{width:48,padding:"5px 8px",borderRadius:6,border:`1px solid ${epActive?C.coral+"60":C.borderLight}`,fontSize:11,textAlign:"center",background:epActive?C.coralLight:C.bgAlt,outline:"none",fontFamily:"'JetBrains Mono',monospace",color:C.ink,transition:"all .15s"}}/>
          {epActive && <button onClick={()=>setEpRange({from:"",to:""})} style={{background:"none",border:"none",cursor:"pointer",color:C.inkMuted,display:"flex",padding:2}}>{I.x}</button>}
        </div>

        {/* Actions */}
        <div style={{display:"flex",gap:6,marginLeft:"auto"}}>
          {/* Status filter */}
          <div style={{display:"flex",borderRadius:7,border:`1px solid ${C.borderLight}`,overflow:"hidden"}}>
            {[{id:"all",l:"전체"},{id:"confirmed",l:"확정"},{id:"draft",l:"초안"}].map(f=>(
              <button key={f.id} onClick={()=>setStatusFilter(f.id)} style={{
                padding:"5px 10px",border:"none",cursor:"pointer",fontSize:11,fontWeight:statusFilter===f.id?600:400,
                color:statusFilter===f.id?C.coral:C.inkMuted,background:statusFilter===f.id?C.coralLight:"transparent",
                transition:"all .15s",fontFamily:"inherit",
              }}>{f.l}</button>
            ))}
          </div>

          {/* Export */}
          <div style={{position:"relative"}}>
            <button className="btn-s" onClick={()=>{setExportDropdown(p=>!p);setSortDropdown(false)}} style={{fontSize:11}}>
              <span style={{display:"flex"}}>{I.download}</span>내보내기
            </button>
            {exportDropdown && (
              <div className="dd">
                <button onClick={()=>{toast("JSON 내보내기 — 준비 중");setExportDropdown(false)}} style={{color:C.inkMuted}}>
                  <span className="mono" style={{fontSize:10}}>JSON</span> 내보내기
                  <span style={{marginLeft:"auto",fontSize:9,color:C.warn,fontWeight:600}}>준비 중</span>
                </button>
                <button onClick={()=>{toast("CSV 내보내기 — 준비 중");setExportDropdown(false)}} style={{color:C.inkMuted}}>
                  <span className="mono" style={{fontSize:10}}>CSV</span> 내보내기
                  <span style={{marginLeft:"auto",fontSize:9,color:C.warn,fontWeight:600}}>준비 중</span>
                </button>
              </div>
            )}
          </div>

          <button className="btn-s" onClick={startCreate}>
            <span style={{display:"flex",color:C.coral}}>{I.plus}</span>새 설정
          </button>
        </div>
      </header>

      {/* ═══ MAIN ═══ */}
      <main style={{maxWidth:880,margin:"0 auto",padding:"0 32px 80px"}}>

        {/* ─── AI CHANGES ─── */}
        {changes.length > 0 && (
          <section style={{paddingTop:28,marginBottom:44}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:changesOpen?14:0}}>
              <button onClick={()=>setChangesOpen(p=>!p)} style={{display:"flex",alignItems:"center",gap:8,background:"none",border:"none",cursor:"pointer",padding:0,fontFamily:"inherit"}}>
                <span style={{display:"flex",color:C.purple}}>{I.sparkle}</span>
                <span className="sl" style={{color:C.purple}}>AI 감지 변경사항</span>
                <span className="mono" style={{fontSize:11,color:C.purple,background:`${C.purple}0C`,padding:"2px 8px",borderRadius:4}}>{filteredChanges.length}</span>
                <span style={{color:C.inkMuted,display:"flex",transition:"transform .2s ease",transform:changesOpen?"rotate(0)":"rotate(-90deg)"}}>{I.chevD}</span>
              </button>
              {changesOpen && <div style={{flex:1}}/>}
              {changesOpen && filteredChanges.length > 1 && (
                <button onClick={confirmAllChanges} style={{fontSize:11,color:C.success,fontWeight:600,background:"none",border:`1px solid ${C.success}30`,borderRadius:6,padding:"4px 12px",cursor:"pointer",fontFamily:"inherit",transition:"all .15s"}}
                  onMouseEnter={e=>{e.currentTarget.style.background=`${C.success}08`}} onMouseLeave={e=>{e.currentTarget.style.background="none"}}>
                  모두 확인
                </button>
              )}
            </div>

            {changesOpen && (
              <div style={{background:C.surface,border:`1px solid ${C.borderLight}`,borderRadius:12,padding:"4px 20px",animation:"fadeIn .25s ease"}}>
                {changesByEp.map(([ep, items], gi) => (
                  <div key={ep}>
                    {/* Episode group header */}
                    <div style={{display:"flex",alignItems:"center",gap:8,padding:"10px 0 4px",borderBottom:gi>0?undefined:undefined}}>
                      <span className="mono" style={{fontSize:12,fontWeight:700,color:C.ink}}>{ep}화</span>
                      <span style={{flex:1,height:1,background:C.borderLight}}/>
                      {items.length > 1 && (
                        <button onClick={()=>{items.forEach(it=>confirmChange(it.id))}} style={{fontSize:10,color:C.success,background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",fontWeight:500}}>
                          {items.length}건 확인
                        </button>
                      )}
                    </div>
                    {items.map(ch => (
                      <div key={ch.id} className="change-row" style={{paddingLeft:8}}>
                        <div style={{flex:1,minWidth:0}}>
                          <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                            <span className="cat-dot" style={{background:CAT_DEF[ch.cat]?.color}}/>
                            <span style={{fontSize:13,fontWeight:600}}>{ch.entry}</span>
                            <span style={{fontSize:12,color:C.inkMuted}}>의</span>
                            <span style={{fontSize:12,fontWeight:500,color:C.inkLight}}>{ch.field}</span>
                          </div>
                          <div style={{fontSize:12,color:C.inkLight,marginTop:3,display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                            {ch.from ? <><span style={{textDecoration:"line-through",color:C.inkMuted}}>{ch.from}</span><span style={{color:C.inkMuted}}>→</span></> : <span style={{color:C.inkMuted}}>신규:</span>}
                            <span style={{fontWeight:500,color:C.ink}}>{ch.to}</span>
                          </div>
                        </div>
                        <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
                          <span className="ai-badge"><span style={{display:"flex"}}>{I.sparkleSm}</span>자동</span>
                          <button onClick={()=>confirmChange(ch.id)} style={{background:"none",border:"none",cursor:"pointer",color:C.success,display:"flex",padding:2}} title="확인">{I.check}</button>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ─── CHARACTERS ─── */}
        <section style={{marginBottom:52}}>
          <div style={{display:"flex",alignItems:"baseline",gap:12,marginBottom:24}}>
            <h2 className="font-serif" style={{fontSize:22,fontWeight:700}}>인물</h2>
            <span className="mono" style={{fontSize:12,color:C.inkMuted}}>{filteredChars.length}</span>
          </div>
          <div style={{display:"grid",gridTemplateColumns:filteredChars.length>2?"1fr 1fr":"1fr",gap:16}}>
            {filteredChars.map((ch,i) => {
              const isProtag = ch.id === protagonistId && filteredChars.length > 2;
              const dimmed = epActive && !inRange(ch.episodes.first, ch.episodes.last);
              const isDraft = ch.status === "draft";
              const rangeChanges = epActive ? ch.recentChanges.filter(rc => rc.ep >= epFrom && rc.ep <= epTo) : [];
              return (
                <div key={ch.id}
                  className={`char-card ${dimmed?"dimmed":""} ${isDraft?"draft-mark":""}`}
                  onClick={()=>setSelectedChar(ch.id)}
                  style={{gridColumn:isProtag?"1 / -1":undefined,animation:`slideUp .35s ${ease} ${i*60}ms both`}}>
                  <div style={{height:3,background:GRADE_STYLE[ch.grade]?.color||C.border,opacity:isDraft?.3:.6}}/>
                  <div style={{padding:isProtag?"20px 24px":"16px 20px",display:isProtag?"grid":"block",gridTemplateColumns:isProtag?"1fr 1fr":undefined,gap:isProtag?32:undefined}}>
                    <div>
                      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
                        <span className="char-name" style={{fontSize:isProtag?18:15,fontWeight:700,transition:"color .2s ease"}}>{ch.name}</span>
                        <span className="mono" style={{fontWeight:700,fontSize:isProtag?13:11,padding:isProtag?"4px 10px":"3px 8px",borderRadius:6,color:GRADE_STYLE[ch.grade]?.color,background:GRADE_STYLE[ch.grade]?.bg}}>{ch.grade}</span>
                        <span style={{fontSize:12,color:C.inkMuted}}>{ch.role}</span>
                        {isDraft && <span style={{fontSize:10,fontWeight:600,color:C.warn,background:`${C.warn}10`,padding:"2px 7px",borderRadius:4}}>초안</span>}
                      </div>
                      <p style={{fontSize:13,lineHeight:1.7,color:C.inkLight,fontWeight:300,marginBottom:12,maxWidth:420}}>{ch.appearance}</p>
                      <div style={{fontSize:12,color:C.inkMuted,marginBottom:isProtag?14:10}}>
                        <span style={{fontWeight:500,color:C.inkLight}}>{ch.skills.join(" · ")||"스킬 미등록"}</span>
                        {" "}<span className="mono" style={{fontSize:10}}>{ch.episodes.first}–{ch.episodes.last}화 · {ch.episodes.mentions}회</span>
                      </div>
                      {isProtag && ch.speech.length>0 && <div style={{display:"flex",flexDirection:"column",gap:6}}>{ch.speech.slice(0,2).map((s,j)=><div key={j} className="speech-line">{s}</div>)}</div>}
                      {!isProtag && ch.speech.length>0 && <div style={{fontSize:12,fontStyle:"italic",color:C.inkMuted,paddingLeft:10,borderLeft:`2px solid ${C.borderLight}`}}>{ch.speech[0]}</div>}

                      {/* Episode range — show highlighted changes */}
                      {epActive && rangeChanges.length > 0 && (
                        <div style={{marginTop:10,padding:"8px 10px",borderRadius:8,background:`${C.purple}06`,border:`1px solid ${C.purple}14`}}>
                          <div style={{fontSize:10,fontWeight:600,color:C.purple,marginBottom:4}}>
                            {epFrom}–{epTo}화 변경 {rangeChanges.length}건
                          </div>
                          {rangeChanges.map((rc,j) => (
                            <div key={j} style={{fontSize:11,color:C.inkLight,display:"flex",gap:5,alignItems:"center"}}>
                              <span className="mono" style={{fontSize:9,color:C.inkMuted}}>{rc.ep}화</span>
                              <span style={{fontWeight:500}}>{rc.field}</span>
                              {rc.from && <span style={{color:C.inkMuted,textDecoration:"line-through",fontSize:10}}>{rc.from}</span>}
                              <span style={{color:C.inkMuted,fontSize:10}}>→</span>
                              <span style={{fontWeight:600,fontSize:11}}>{rc.to}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    {/* Protagonist right column */}
                    {isProtag && (
                      <div style={{borderLeft:`1px solid ${C.borderLight}`,paddingLeft:24}}>
                        <div className="sl" style={{marginBottom:10}}>관계</div>
                        <div style={{display:"flex",flexDirection:"column",gap:4,marginBottom:20}}>
                          {ch.relations.map((r,j)=>(
                            <div key={j} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0"}}>
                              <span className="cat-dot" style={{background:r.color}}/><span style={{fontSize:13,fontWeight:600,minWidth:52}}>{r.target}</span><span style={{fontSize:12,color:C.inkMuted}}>{r.type}</span>
                            </div>
                          ))}
                        </div>
                        {ch.recentChanges.length>0 && !epActive && <>
                          <div className="sl" style={{marginBottom:10}}>최근 변경</div>
                          {ch.recentChanges.map((rc,j)=>(
                            <div key={j} style={{fontSize:12,color:C.inkLight,marginBottom:6,display:"flex",gap:6,alignItems:"center"}}>
                              <span className="mono" style={{fontSize:10,color:C.inkMuted}}>{rc.ep}화</span><span style={{fontWeight:500}}>{rc.field}</span>
                              {rc.from&&<><span style={{color:C.inkMuted,textDecoration:"line-through"}}>{rc.from}</span><span style={{color:C.inkMuted}}>→</span></>}
                              <span style={{fontWeight:600}}>{rc.to}</span>
                            </div>
                          ))}
                        </>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ─── WORLD ─── */}
        <section style={{marginBottom:56}}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:6}}>
            <h2 className="font-serif" style={{fontSize:22,fontWeight:700}}>세계관</h2>
            <span className="mono" style={{fontSize:12,color:C.inkMuted}}>{filteredWorld.length}</span>
            <div style={{flex:1}}/>
            {/* Sort */}
            <div style={{position:"relative"}}>
              <button className="btn-s" onClick={()=>{setSortDropdown(p=>!p);setExportDropdown(false)}} style={{fontSize:11,padding:"4px 10px"}}>
                <span style={{display:"flex"}}>{I.sort}</span>{SORT_OPTIONS.find(s=>s.id===worldSort)?.label}
              </button>
              {sortDropdown && (
                <div className="dd">
                  {SORT_OPTIONS.map(s=>(
                    <button key={s.id} className={worldSort===s.id?"active":""} onClick={()=>{setWorldSort(s.id);setSortDropdown(false)}}>{s.label}</button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div style={{display:"flex",gap:4,marginBottom:20,flexWrap:"wrap"}}>
            {[{id:"all",label:"전체"},...Object.entries(CAT_DEF).filter(([k])=>k!=="character").map(([k,v])=>({id:k,label:v.label}))].map(f=>(
              <button key={f.id} onClick={()=>setWorldFilter(f.id)} style={{
                padding:"5px 12px",borderRadius:6,border:"none",cursor:"pointer",fontSize:12,
                fontWeight:worldFilter===f.id?600:400,color:worldFilter===f.id?C.coral:C.inkMuted,
                background:worldFilter===f.id?C.coralLight:"transparent",transition:"all .2s ease",fontFamily:"inherit",
              }}>{f.label}</button>
            ))}
          </div>

          <div>
            {filteredWorld.map((entry,i) => {
              const cat = CAT_DEF[entry.cat];
              const gs = entry.grade ? GRADE_STYLE[entry.grade] : null;
              const hasChanges = entry.changes.length > 0;
              const dimmed = epActive && !inRange(entry.firstEp, entry.firstEp + (entry.mentions > 1 ? 999 : 0));
              const isDraft = entry.status === "draft";
              const rangeChanges = epActive ? entry.changes.filter(ch => ch.ep >= epFrom && ch.ep <= epTo) : [];
              return (
                <div key={entry.id} className={`world-row ${dimmed?"dimmed":""}`} onClick={()=>setSelectedEntry(entry.id)}
                  style={{animation:`fadeIn .3s ease ${i*40}ms both`,borderLeft:isDraft?`2px dashed ${C.warn}50`:undefined,paddingLeft:isDraft?14:undefined}}>
                  <div style={{width:36,height:36,borderRadius:8,background:`${cat.color}0A`,display:"flex",alignItems:"center",justifyContent:"center",color:cat.color,flexShrink:0,marginTop:2}}>{cat.icon}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <span style={{fontSize:14,fontWeight:600}}>{entry.name}</span>
                      {gs && <span className="mono" style={{fontSize:10,fontWeight:700,color:gs.color,background:gs.bg,padding:"1px 6px",borderRadius:4}}>{entry.grade}</span>}
                      {isDraft && <span style={{fontSize:10,fontWeight:600,color:C.warn,background:`${C.warn}10`,padding:"2px 7px",borderRadius:4}}>초안</span>}
                      {hasChanges && !isDraft && <span style={{fontSize:10,fontWeight:600,color:C.purple,display:"inline-flex",alignItems:"center",gap:2}}><span style={{display:"flex"}}>{I.sparkleSm}</span>변경 감지</span>}
                    </div>
                    <p style={{fontSize:13,lineHeight:1.6,color:C.inkLight,fontWeight:300,overflow:"hidden",textOverflow:"ellipsis",display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical"}}>{entry.desc}</p>
                    {/* Range highlight: show changes in range inline */}
                    {epActive && rangeChanges.length > 0 && (
                      <div style={{marginTop:6,fontSize:11,color:C.purple,fontWeight:500}}>
                        {rangeChanges.map((ch,j) => (
                          <span key={j}>{ch.ep}화: {ch.field} → {ch.to}{j<rangeChanges.length-1?" · ":""}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{textAlign:"right",flexShrink:0}}>
                    <span className="mono" style={{fontSize:10,color:C.inkMuted,display:"block"}}>{entry.firstEp}화~</span>
                    <span className="mono" style={{fontSize:10,color:C.inkMuted}}>{entry.mentions}회</span>
                  </div>
                </div>
              );
            })}
            {filteredWorld.length===0 && <div style={{textAlign:"center",padding:"40px 0",color:C.inkMuted,fontSize:13}}>{search?`"${search}" 검색 결과가 없습니다`:"등록된 세계관 설정이 없습니다"}</div>}
          </div>
        </section>
      </main>

      {/* ═══ CHARACTER DETAIL PANEL ═══ */}
      {curChar && <>
        <div className="detail-overlay" onClick={()=>setSelectedChar(null)}/>
        <div className="detail-panel">
          <div style={{padding:"16px 24px",display:"flex",alignItems:"center",gap:8,borderBottom:`1px solid ${C.borderLight}`,position:"sticky",top:0,background:C.bg,zIndex:2}}>
            <button onClick={()=>setSelectedChar(null)} style={{background:"none",border:"none",cursor:"pointer",color:C.inkMuted,display:"flex",padding:4}}>{I.back}</button>
            <span style={{flex:1}}/>
            <button className="btn-s" onClick={()=>toast("편집 모드")} style={{fontSize:11}}><span style={{display:"flex"}}>{I.pen}</span>편집</button>
            <button onClick={()=>setDeleteModal({id:curChar.id,name:curChar.name,type:"캐릭터",changelogCount:curChar.keyMoments.length,contradictionCount:curChar.recentChanges.length})}
              style={{background:"none",border:"none",cursor:"pointer",color:C.inkMuted,display:"flex",padding:4,transition:"color .15s"}}
              onMouseEnter={e=>e.currentTarget.style.color=C.error} onMouseLeave={e=>e.currentTarget.style.color=C.inkMuted} title="삭제">{I.trash}</button>
          </div>
          <div style={{padding:"24px 28px"}}>
            <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:4}}>
              <h2 style={{fontSize:24,fontWeight:700}}>{curChar.name}</h2>
              <span className="mono" style={{fontWeight:700,fontSize:13,padding:"4px 10px",borderRadius:6,color:GRADE_STYLE[curChar.grade]?.color,background:GRADE_STYLE[curChar.grade]?.bg}}>{curChar.grade}급</span>
              {curChar.status==="draft" && <span style={{fontSize:11,fontWeight:600,color:C.warn,background:`${C.warn}10`,padding:"3px 10px",borderRadius:5}}>초안</span>}
            </div>
            <div style={{fontSize:13,color:C.inkMuted,marginBottom:28}}>{curChar.role} · {curChar.affiliation} · {curChar.age}</div>

            {/* Current state + voice first (writer's primary need) */}
            <div className="sl" style={{marginBottom:10}}>말투</div>
            <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:28}}>
              {curChar.speech.map((s,j)=><div key={j} className="speech-line">{s}</div>)}
              {curChar.speech.length===0 && <div style={{fontSize:12,color:C.inkMuted,fontStyle:"italic"}}>등록된 말투 샘플이 없습니다</div>}
            </div>

            <div className="sl" style={{marginBottom:10}}>스킬</div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:28}}>
              {curChar.skills.map((s,j)=><span key={j} style={{padding:"5px 12px",borderRadius:6,fontSize:13,fontWeight:500,background:`${C.purple}08`,color:C.purple,border:`1px solid ${C.purple}14`}}>{s}</span>)}
              {curChar.skills.length===0 && <div style={{fontSize:12,color:C.inkMuted,fontStyle:"italic"}}>등록된 스킬이 없습니다</div>}
            </div>

            {/* Appearance */}
            <div className="sl" style={{marginBottom:8}}>외모</div>
            <p style={{fontSize:14,lineHeight:1.8,color:C.inkLight,fontWeight:300,marginBottom:28}}>{curChar.appearance}</p>

            <div className="sl" style={{marginBottom:8}}>성격</div>
            <p style={{fontSize:14,lineHeight:1.8,color:C.inkLight,fontWeight:300,marginBottom:28}}>{curChar.personality}</p>

            {/* Grade history */}
            {curChar.gradeHistory.length > 1 && <>
              <div className="sl" style={{marginBottom:14}}>등급 변천</div>
              <div style={{marginBottom:28,paddingLeft:4}}>
                {curChar.gradeHistory.map((gh,j)=>(
                  <div key={j} className="grade-step" style={{marginBottom:16}}>
                    <span className="mono" style={{fontSize:11,color:C.inkMuted,width:40,textAlign:"right",flexShrink:0}}>{gh.ep}화</span>
                    <span className="mono" style={{fontSize:13,fontWeight:700,color:GRADE_STYLE[gh.grade]?.color,background:GRADE_STYLE[gh.grade]?.bg,padding:"3px 10px",borderRadius:5}}>{gh.grade}</span>
                    {gh.note && <span style={{fontSize:12,color:C.inkLight}}>{gh.note}</span>}
                  </div>
                ))}
              </div>
            </>}

            {/* Key moments timeline */}
            <div className="sl" style={{marginBottom:10}}>주요 장면</div>
            <div style={{marginBottom:28}}>
              {curChar.keyMoments.map((km,j) => (
                <div key={j} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:j<curChar.keyMoments.length-1?`1px solid ${C.borderLight}`:"none"}}>
                  <span className="mono" style={{fontSize:11,color:C.inkMuted,width:40,textAlign:"right",flexShrink:0}}>{km.ep}화</span>
                  <span style={{fontSize:13,color:C.inkLight,fontWeight:400}}>{km.label}</span>
                  <span style={{marginLeft:"auto",color:C.inkMuted,display:"flex",cursor:"pointer",flexShrink:0}} title="에디터에서 열기">{I.ext}</span>
                </div>
              ))}
            </div>

            {/* Relations */}
            <div className="sl" style={{marginBottom:10}}>관계</div>
            <div style={{marginBottom:28}}>
              {curChar.relations.map((r,j)=>(
                <div key={j} className="rel-line" onClick={e=>{e.stopPropagation();const t=INIT_CHARACTERS.find(c=>c.name===r.target);if(t)setSelectedChar(t.id);}}>
                  <span className="cat-dot" style={{background:r.color,width:8,height:8}}/>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8}}><span style={{fontSize:14,fontWeight:600}}>{r.target}</span><span style={{fontSize:12,color:C.inkMuted}}>{r.type}</span></div>
                    <div style={{fontSize:12,color:C.inkLight,fontWeight:300,marginTop:2}}>{r.desc}</div>
                  </div>
                  <span style={{color:C.inkMuted,display:"flex"}}>{I.chevR}</span>
                </div>
              ))}
            </div>

            <div style={{padding:"14px 16px",borderRadius:8,background:C.bgAlt,display:"flex",justifyContent:"space-between",fontSize:12,color:C.inkMuted}}>
              <span>등장 범위 <span className="mono" style={{fontWeight:600,color:C.inkLight}}>{curChar.episodes.first}–{curChar.episodes.last}화</span></span>
              <span>언급 횟수 <span className="mono" style={{fontWeight:600,color:C.inkLight}}>{curChar.episodes.mentions}회</span></span>
            </div>
          </div>
        </div>
      </>}

      {/* ═══ WORLD DETAIL PANEL ═══ */}
      {curEntry && <>
        <div className="detail-overlay" onClick={()=>setSelectedEntry(null)}/>
        <div className="detail-panel">
          <div style={{padding:"16px 24px",display:"flex",alignItems:"center",gap:8,borderBottom:`1px solid ${C.borderLight}`,position:"sticky",top:0,background:C.bg,zIndex:2}}>
            <button onClick={()=>setSelectedEntry(null)} style={{background:"none",border:"none",cursor:"pointer",color:C.inkMuted,display:"flex",padding:4}}>{I.back}</button>
            <span style={{flex:1}}/>
            <button className="btn-s" onClick={()=>toast("편집 모드")} style={{fontSize:11}}><span style={{display:"flex"}}>{I.pen}</span>편집</button>
            <button onClick={()=>setDeleteModal({id:curEntry.id,name:curEntry.name,type:CAT_DEF[curEntry.cat]?.label,changelogCount:curEntry.changelogCount,contradictionCount:curEntry.contradictionCount})}
              style={{background:"none",border:"none",cursor:"pointer",color:C.inkMuted,display:"flex",padding:4,transition:"color .15s"}}
              onMouseEnter={e=>e.currentTarget.style.color=C.error} onMouseLeave={e=>e.currentTarget.style.color=C.inkMuted} title="삭제">{I.trash}</button>
          </div>
          <div style={{padding:"24px 28px"}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
              <div style={{width:32,height:32,borderRadius:7,background:`${CAT_DEF[curEntry.cat]?.color}0A`,display:"flex",alignItems:"center",justifyContent:"center",color:CAT_DEF[curEntry.cat]?.color}}>{CAT_DEF[curEntry.cat]?.icon}</div>
              <h2 style={{fontSize:22,fontWeight:700}}>{curEntry.name}</h2>
              {curEntry.grade && <span className="mono" style={{fontWeight:700,fontSize:13,padding:"4px 10px",borderRadius:6,color:GRADE_STYLE[curEntry.grade]?.color,background:GRADE_STYLE[curEntry.grade]?.bg}}>{curEntry.grade}</span>}
              {curEntry.status==="draft" && <span style={{fontSize:11,fontWeight:600,color:C.warn,background:`${C.warn}10`,padding:"3px 10px",borderRadius:5}}>초안</span>}
            </div>
            <div className="mono" style={{fontSize:11,color:C.inkMuted,marginBottom:24}}>{CAT_DEF[curEntry.cat]?.label} · {curEntry.firstEp}화~ · {curEntry.mentions}회 등장</div>
            <p style={{fontSize:14,lineHeight:1.9,color:C.inkLight,fontWeight:300,marginBottom:28}}>{curEntry.desc}</p>
            {curEntry.changes.length>0 && <>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:12}}>
                <span className="sl">변경 이력</span><span className="ai-badge"><span style={{display:"flex"}}>{I.sparkleSm}</span>AI 자동</span>
              </div>
              <div style={{background:C.surface,border:`1px solid ${C.borderLight}`,borderRadius:8,padding:"12px 16px",marginBottom:28}}>
                {curEntry.changes.map((ch,j)=>(
                  <div key={j} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:j<curEntry.changes.length-1?`1px solid ${C.borderLight}`:"none"}}>
                    <span className="mono" style={{fontSize:11,color:C.inkMuted}}>{ch.ep}화</span>
                    <span style={{fontSize:13,fontWeight:500,color:C.inkLight}}>{ch.field}</span>
                    {ch.from&&<span style={{fontSize:12,color:C.inkMuted,textDecoration:"line-through"}}>{ch.from}</span>}
                    {ch.from&&<span style={{color:C.inkMuted}}>→</span>}
                    <span style={{fontSize:13,fontWeight:600}}>{ch.to}</span>
                  </div>
                ))}
              </div>
            </>}
          </div>
        </div>
      </>}

      {/* ═══ CREATE MODAL ═══ */}
      {createModal && (
        <div className="modal-bg" onClick={()=>{setCreateModal(false);setCreateStep(0);setCreateCat(null)}}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            {/* Step 0: Category */}
            {createStep === 0 && (
              <div style={{padding:24}}>
                <h3 style={{fontSize:17,fontWeight:700,marginBottom:4}}>새 설정 등록</h3>
                <p style={{fontSize:13,color:C.inkMuted,marginBottom:20}}>카테고리를 선택하세요</p>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                  {Object.entries(CAT_DEF).map(([k, v]) => (
                    <button key={k} onClick={()=>pickCategory(k)} style={{
                      display:"flex",alignItems:"center",gap:12,padding:"14px 16px",borderRadius:10,
                      border:`1px solid ${C.borderLight}`,background:C.surface,cursor:"pointer",
                      transition:"all .2s ease",textAlign:"left",fontFamily:"inherit",
                    }}
                    onMouseEnter={e=>{e.currentTarget.style.borderColor=v.color;e.currentTarget.style.boxShadow=`0 0 0 3px ${v.color}14`}}
                    onMouseLeave={e=>{e.currentTarget.style.borderColor=C.borderLight;e.currentTarget.style.boxShadow="none"}}>
                      <div style={{width:36,height:36,borderRadius:8,background:`${v.color}0A`,display:"flex",alignItems:"center",justifyContent:"center",color:v.color,flexShrink:0}}>{v.icon}</div>
                      <div>
                        <div style={{fontSize:14,fontWeight:600,color:C.ink}}>{v.label}</div>
                        <div style={{fontSize:11,color:C.inkMuted,marginTop:2}}>{v.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 1: Form */}
            {createStep === 1 && createCat && (
              <div style={{padding:24}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:20}}>
                  <button onClick={()=>{setCreateStep(0);setCreateCat(null)}} style={{background:"none",border:"none",cursor:"pointer",color:C.inkMuted,display:"flex",padding:4}}>{I.back}</button>
                  <div style={{width:28,height:28,borderRadius:6,background:`${CAT_DEF[createCat].color}0A`,display:"flex",alignItems:"center",justifyContent:"center",color:CAT_DEF[createCat].color}}>{CAT_DEF[createCat].icon}</div>
                  <span style={{fontSize:16,fontWeight:700}}>{CAT_DEF[createCat].label} 등록</span>
                </div>

                <div style={{display:"flex",flexDirection:"column",gap:16}}>
                  {CAT_DEF[createCat].fields.map(field => {
                    if (field === "grade") return (
                      <div key={field}>
                        <label style={{fontSize:12,fontWeight:600,color:C.inkLight,marginBottom:6,display:"block"}}>{FIELD_LABELS[field]}</label>
                        <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                          {["F","E","D","C","B","A","S","SS","SSS","?"].map(g=>(
                            <button key={g} onClick={()=>setCreateForm(p=>({...p,grade:g}))} className="mono" style={{
                              padding:"4px 10px",borderRadius:5,border:`1px solid ${createForm.grade===g?GRADE_STYLE[g].color:C.borderLight}`,
                              background:createForm.grade===g?GRADE_STYLE[g].bg:"transparent",color:GRADE_STYLE[g].color,
                              fontWeight:700,fontSize:11,cursor:"pointer",transition:"all .15s",fontFamily:"'JetBrains Mono',monospace",
                            }}>{g}</button>
                          ))}
                        </div>
                      </div>
                    );
                    if (field === "speech" || field === "skills") return (
                      <div key={field}>
                        <label style={{fontSize:12,fontWeight:600,color:C.inkLight,marginBottom:6,display:"block"}}>{FIELD_LABELS[field]}</label>
                        <textarea value={createForm[field]||""} onChange={e=>setCreateForm(p=>({...p,[field]:e.target.value}))}
                          placeholder={field==="speech"?"한 줄에 하나씩 입력":"쉼표로 구분"} rows={3}
                          className="inp" style={{resize:"vertical",lineHeight:1.6}}/>
                        <div style={{fontSize:10,color:C.inkMuted,marginTop:4}}>{field==="speech"?"한 줄에 하나의 대사를 입력하세요":"쉼표(,)로 구분하여 입력하세요"}</div>
                      </div>
                    );
                    return (
                      <div key={field}>
                        <label style={{fontSize:12,fontWeight:600,color:C.inkLight,marginBottom:6,display:"block"}}>{FIELD_LABELS[field]} {field==="name"&&<span style={{color:C.coral}}>*</span>}</label>
                        <input value={createForm[field]||""} onChange={e=>setCreateForm(p=>({...p,[field]:e.target.value}))}
                          className="inp" placeholder={`${FIELD_LABELS[field]}을 입력하세요`}/>
                      </div>
                    );
                  })}
                </div>

                <div style={{display:"flex",gap:8,justifyContent:"flex-end",marginTop:24,paddingTop:16,borderTop:`1px solid ${C.borderLight}`}}>
                  <button onClick={()=>{setCreateModal(false);setCreateStep(0);setCreateCat(null)}} className="btn-s">취소</button>
                  <button onClick={submitCreate} style={{
                    padding:"8px 24px",borderRadius:8,border:"none",background:C.coral,color:"#fff",
                    fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit",transition:"all .2s ease",
                  }} onMouseEnter={e=>e.currentTarget.style.background=C.coralDark} onMouseLeave={e=>e.currentTarget.style.background=C.coral}>
                    등록
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ DELETE CONFIRMATION ═══ */}
      {deleteModal && (
        <div className="modal-bg" onClick={()=>setDeleteModal(null)}>
          <div className="modal" onClick={e=>e.stopPropagation()} style={{width:"min(420px,90vw)"}}>
            <div style={{padding:24}}>
              <h3 style={{fontSize:17,fontWeight:700,marginBottom:8}}>설정 삭제</h3>
              <p style={{fontSize:14,color:C.inkLight,lineHeight:1.7,marginBottom:16}}>
                <strong style={{color:C.ink}}>"{deleteModal.name}"</strong> ({deleteModal.type})을 삭제하시겠습니까?
              </p>

              {/* Consequences */}
              <div style={{background:`${C.error}06`,border:`1px solid ${C.error}18`,borderRadius:10,padding:"14px 16px",marginBottom:20}}>
                <div style={{fontSize:12,fontWeight:600,color:C.error,marginBottom:8}}>함께 삭제되는 데이터</div>
                <div style={{fontSize:13,color:C.inkLight,lineHeight:1.7}}>
                  · 변경 이력 <span className="mono" style={{fontWeight:600}}>{deleteModal.changelogCount}건</span><br/>
                  · 관련 모순 기록 <span className="mono" style={{fontWeight:600}}>{deleteModal.contradictionCount}건</span><br/>
                  · 임베딩 및 검색 인덱스
                </div>
                <div style={{fontSize:11,color:C.error,marginTop:8,fontWeight:500}}>이 작업은 되돌릴 수 없습니다.</div>
              </div>

              <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
                <button onClick={()=>setDeleteModal(null)} className="btn-s">취소</button>
                <button onClick={confirmDelete} style={{
                  padding:"8px 20px",borderRadius:8,border:"none",background:C.error,color:"#fff",
                  fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit",transition:"all .2s ease",
                }} onMouseEnter={e=>e.currentTarget.style.background="#B91C1C"} onMouseLeave={e=>e.currentTarget.style.background=C.error}>
                  삭제
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toasts.map(t=><div key={t.id} className="toast">{t.m}</div>)}
    </div>
  );
}
