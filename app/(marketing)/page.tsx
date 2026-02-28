'use client';

import { useState, useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";

/* ── Intersection Observer ── */
function useInView() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setVisible(true); },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, visible] as const;
}

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  style?: CSSProperties;
}

function Reveal({ children, className = "", delay = 0, style = {} }: RevealProps) {
  const [ref, vis] = useInView();
  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: vis ? 1 : 0,
        transform: vis ? "translateY(0)" : "translateY(28px)",
        transition: `opacity 0.75s cubic-bezier(0.16,1,0.3,1) ${delay}s, transform 0.75s cubic-bezier(0.16,1,0.3,1) ${delay}s`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/* ── Icons (Lucide-style inline SVGs) ── */
const I = {
  pen: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>,
  layers: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 12-8.58 3.91a2 2 0 0 1-1.66 0L2 12"/><path d="m22 17-8.58 3.91a2 2 0 0 1-1.66 0L2 17"/></svg>,
  alert: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>,
  bookmark: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>,
  network: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="3"/><circle cx="5" cy="19" r="3"/><circle cx="19" cy="19" r="3"/><path d="M12 8v4"/><path d="m10 14-3.5 2.5"/><path d="m14 14 3.5 2.5"/></svg>,
  shield: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>,
  chart: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/></svg>,
  check: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  arrow: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>,
  menu: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>,
  x: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>,
};

/* ── Color Tokens ── */
const C = {
  bg: "#FAFAF7",
  bgAlt: "#F3F2EE",
  surface: "#FFFFFF",
  ink: "#1E293B",
  inkLight: "#475569",
  inkMuted: "#94A3B8",
  coral: "#F0625E",
  coralLight: "#FEF1F0",
  coralDark: "#D94A47",
  border: "#E8E6E1",
  borderLight: "#F0EEEA",
  accent2: "#3B82F6",
  accent3: "#8B5CF6",
  accent4: "#10B981",
  warn: "#F59E0B",
};

/* ── Codex Demo ── */
const codex = {
  name: "김도현", role: "주인공",
  traits: [
    { k: "외모", v: "검은 머리, 검은 눈, 175cm" },
    { k: "나이", v: "17세 (1화) → 19세 (200화)" },
    { k: "성격", v: "냉소적, 속정 깊음" },
    { k: "말투", v: '반말, 짧은 문장, "...치"' },
  ],
  grades: [
    { g: "F급", ep: "1화", pct: 15 },
    { g: "C급", ep: "50화", pct: 45 },
    { g: "A급", ep: "150화", pct: 85 },
  ],
  rels: [
    { name: "이서연", r: "사제 → 동료 → 연인" },
    { name: "박정호", r: "적대 → 라이벌" },
  ],
  quotes: [
    '"그런 거 신경 쓸 시간에 검이나 잡아."',
    '"...알았으니까 닥쳐."',
  ],
};

/* ── Contradictions ── */
const contras = [
  { sev: "high", type: "팩트 충돌", desc: '"왼손잡이" 설정인 김도현이 247화에서 오른손으로 검을 휘두릅니다.', loc: "247화 · 14번째 문단" },
  { sev: "high", type: "생사 모순", desc: "30화에서 사망 처리된 한지우가 120화 대화에 등장합니다.", loc: "120화 · 7번째 문단" },
  { sev: "mid", type: "타임라인 오류", desc: '"화요일 출발" 후 3일 뒤가 "목요일"로 기술되어 있습니다.', loc: "89화 · 22번째 문단" },
];

/* ── Features ── */
const features = [
  { icon: I.layers, title: "코덱스", sub: "설정 자동 추출 & 구조화", desc: "회차를 분석하면 캐릭터, 장소, 아이템, 스킬이 자동으로 추출되어 구조화됩니다.", color: C.coral },
  { icon: I.alert, title: "모순 감지", sub: "실시간 설정 충돌 알림", desc: "집필 중 기존 설정과 충돌하는 내용을 실시간으로 감지하고 알려드립니다.", color: "#E8430E" },
  { icon: I.bookmark, title: "복선 트래커", sub: "설치부터 회수까지", desc: "복선을 등록하고 상태를 추적합니다. 30화 이상 미회수 시 자동 리마인드.", color: C.accent2 },
  { icon: I.network, title: "관계도", sub: "캐릭터 관계 시각화", desc: "캐릭터 간 관계를 시각적으로 표현하고 회차별 변화까지 추적합니다.", color: C.accent3 },
  { icon: I.shield, title: "문체 교정", sub: "웹소설 문법을 이해하는 교정", desc: '"으아아아아"를 오류로 잡지 않습니다. 진짜 오류만 정확히 잡아냅니다.', color: C.accent4 },
  { icon: I.chart, title: "연재 대시보드", sub: "작품 건강도 한눈에", desc: "미해결 모순, 미회수 복선, 유령 캐릭터, 집필 통계를 한 곳에서 파악하세요.", color: C.warn },
];

/* ── Plans ── */
const plans = [
  { name: "Free", price: "0", priceY: "0", desc: "첫 작품을 시작하는 지망생에게", feats: ["웹소설 전용 에디터", "실시간 글자 수 카운터", "기본 맞춤법 교정", "수동 설정 등록 (50개)", "1 작품"], cta: "무료로 시작", hl: false },
  { name: "Pro", price: "9,900", priceY: "7,900", desc: "연재 중인 작가를 위한 핵심 도구", feats: ["자동 설정 추출", "모순 감지 & 알림", "복선 관리 시스템", "대사 일관성 체크", "무제한 설정 등록", "3 작품"], cta: "Pro 시작하기", hl: true },
  { name: "Master", price: "19,900", priceY: "15,900", desc: "프로 작가와 다작 작가를 위한 완전체", feats: ["Pro의 모든 기능", "장르 특화 기능", "파워 스케일링 추적", "플랫폼 포맷 변환", "무제한 작품", "우선 지원"], cta: "Master 시작하기", hl: false },
];

/* ────────────── MAIN ────────────── */
export default function RevisLight() {
  const [mobNav, setMobNav] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [annual, setAnnual] = useState(false);

  useEffect(() => {
    const fn = () => {
      const nextScrolled = window.scrollY > 48;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    };
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <div style={{ fontFamily: "'Noto Sans KR', sans-serif", background: C.bg, color: C.ink, minHeight: "100vh", overflowX: "hidden" }}>

      {/* ── Styles ── */}
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Libre+Bodoni:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Noto+Sans+KR:wght@300;400;500;600;700&family=Noto+Serif+KR:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
        *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
        html{scroll-behavior:smooth}
        ::selection{background:rgba(240,98,94,0.15);color:${C.ink}}
        .font-display{font-family:'Noto Serif KR','Libre Bodoni',serif}
        .font-en{font-family:'Libre Bodoni',serif}
        .font-mono{font-family:'JetBrains Mono',monospace}

        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
        @keyframes pulse{0%,100%{opacity:.5}50%{opacity:1}}
        @keyframes expandW{from{width:0}to{width:100%}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}

        .nav-link{position:relative;cursor:pointer;transition:color .2s;text-decoration:none;color:${C.inkLight}}
        .nav-link:hover{color:${C.coral}}
        .nav-link::after{content:'';position:absolute;bottom:-4px;left:0;width:0;height:1.5px;background:${C.coral};transition:width .3s cubic-bezier(.16,1,.3,1)}
        .nav-link:hover::after{width:100%}

        .btn-coral{cursor:pointer;position:relative;overflow:hidden;transition:all .25s cubic-bezier(.16,1,.3,1);background:${C.coral};color:#fff;border:none;outline:none}
        .btn-coral:hover{background:${C.coralDark};transform:translateY(-1px);box-shadow:0 6px 24px rgba(240,98,94,.2)}

        .btn-ghost{cursor:pointer;transition:all .25s;border:1.5px solid ${C.border};background:transparent;color:${C.ink}}
        .btn-ghost:hover{border-color:${C.coral};color:${C.coral};background:${C.coralLight}}

        .card-hover{transition:all .3s cubic-bezier(.16,1,.3,1);cursor:pointer}
        .card-hover:hover{transform:translateY(-3px);box-shadow:0 12px 40px rgba(30,41,59,.06)}

        @media(max-width:768px){
          .hide-mobile{display:none!important}
          .show-mobile{display:flex!important}
          .hero-t{font-size:2.6rem!important;line-height:1.15!important}
          .section-t{font-size:2rem!important}
          .grid-2{grid-template-columns:1fr!important}
          .grid-3{grid-template-columns:1fr!important}
          .grid-4{grid-template-columns:1fr 1fr!important}
          .editor-sb{display:none!important}
        }
        @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;transition-duration:.01ms!important}}
      ` }} />

      {/* ══════════ NAV ══════════ */}
      <nav style={{
        position:"fixed",top:12,left:12,right:12,zIndex:1000,
        background: scrolled ? "rgba(250,250,247,0.82)" : "transparent",
        backdropFilter: scrolled ? "blur(20px) saturate(1.6)" : "none",
        WebkitBackdropFilter: scrolled ? "blur(20px) saturate(1.6)" : "none",
        border: scrolled ? `1px solid ${C.border}` : "1px solid transparent",
        borderRadius:14,padding:"12px 24px",
        display:"flex",alignItems:"center",justifyContent:"space-between",
        transition:"all .35s cubic-bezier(.16,1,.3,1)"
      }}>
        <div style={{display:"flex",alignItems:"center",gap:9}}>
          <div style={{
            width:30,height:30,borderRadius:8,
            background:C.ink,display:"flex",alignItems:"center",justifyContent:"center",
            color:"#fff",fontWeight:700,fontSize:15,fontFamily:"'Libre Bodoni',serif"
          }}>R</div>
          <span className="font-en" style={{fontSize:20,fontWeight:600,color:C.ink,letterSpacing:.5}}>Revis</span>
        </div>

        <div className="hide-mobile" style={{display:"flex",alignItems:"center",gap:32,fontSize:14,fontWeight:400}}>
          <a href="#features" className="nav-link">기능</a>
          <a href="#codex" className="nav-link">코덱스</a>
          <a href="#pricing" className="nav-link">요금제</a>
          <a href="/login" className="btn-coral" style={{padding:"8px 20px",borderRadius:9,fontSize:13,fontWeight:600,letterSpacing:.3}}>
            무료로 시작
          </a>
        </div>

        <div className="show-mobile" style={{display:"none",cursor:"pointer",color:C.ink}} onClick={()=>setMobNav(!mobNav)}>
          {mobNav ? I.x : I.menu}
        </div>
      </nav>

      {/* Mobile overlay */}
      {mobNav && (
        <div style={{
          position:"fixed",inset:0,background:"rgba(250,250,247,0.97)",backdropFilter:"blur(20px)",
          zIndex:999,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:28
        }}>
          {["기능","코덱스","요금제"].map((t,i)=>(
            <a key={t} href={`#${["features","codex","pricing"][i]}`} onClick={()=>setMobNav(false)}
              style={{fontSize:24,fontWeight:500,color:C.ink,textDecoration:"none",animation:`fadeUp .4s ease ${.1*(i+1)}s both`}}>
              {t}
            </a>
          ))}
          <a href="/login" className="btn-coral" onClick={()=>setMobNav(false)}
            style={{padding:"14px 36px",borderRadius:12,fontSize:15,fontWeight:600,marginTop:12,animation:"fadeUp .4s ease .4s both"}}>
            무료로 시작
          </a>
        </div>
      )}

      {/* ══════════ HERO ══════════ */}
      <section style={{
        minHeight:"100vh",display:"flex",flexDirection:"column",justifyContent:"center",alignItems:"center",
        textAlign:"center",padding:"120px 24px 80px",position:"relative",overflow:"hidden"
      }}>
        {/* Decorative circles */}
        <div style={{position:"absolute",top:"8%",right:"8%",width:320,height:320,borderRadius:"50%",
          border:`1px solid ${C.borderLight}`,opacity:.5,pointerEvents:"none"}}/>
        <div style={{position:"absolute",bottom:"12%",left:"5%",width:200,height:200,borderRadius:"50%",
          background:"radial-gradient(circle,rgba(240,98,94,0.04) 0%,transparent 70%)",pointerEvents:"none"}}/>

        {/* Badge */}
        <Reveal>
          <div style={{
            display:"inline-flex",alignItems:"center",gap:8,
            background:C.coralLight,border:`1px solid rgba(240,98,94,0.12)`,
            borderRadius:100,padding:"6px 16px 6px 10px",fontSize:13,color:C.coral,fontWeight:500,marginBottom:36
          }}>
            <span style={{width:6,height:6,borderRadius:"50%",background:C.coral,animation:"pulse 2s infinite"}}/>
            한국 웹소설 작가를 위한 AI 어시스턴트
          </div>
        </Reveal>

        {/* Title */}
        <Reveal delay={0.08}>
          <h1 className="font-display hero-t" style={{
            fontSize:"clamp(2.8rem,6.5vw,4.8rem)",fontWeight:700,lineHeight:1.1,
            color:C.ink,maxWidth:800,letterSpacing:-1
          }}>
            500화 넘게 써도
            <br/>
            <span style={{color:C.coral}}>설정이 꼬이지 않는다</span>
          </h1>
        </Reveal>

        {/* Sub */}
        <Reveal delay={0.16}>
          <p style={{
            fontSize:17,lineHeight:1.75,color:C.inkLight,maxWidth:480,marginTop:24,fontWeight:300
          }}>
            AI가 캐릭터·장소·능력을 자동으로 구조화하고,
            <br/>회차 간 모순을 실시간으로 감지합니다.
            <br/>당신은 창작에만 집중하세요.
          </p>
        </Reveal>

        {/* CTA */}
        <Reveal delay={0.24}>
          <div style={{display:"flex",gap:14,marginTop:40,flexWrap:"wrap",justifyContent:"center"}}>
            <a href="/login" className="btn-coral" style={{
              padding:"14px 32px",borderRadius:12,fontSize:15,fontWeight:600,
              display:"flex",alignItems:"center",gap:8,letterSpacing:.3,textDecoration:"none",color:"#fff"
            }}>
              무료로 시작하기 {I.arrow}
            </a>
            <button className="btn-ghost" style={{padding:"14px 28px",borderRadius:12,fontSize:15,fontWeight:400}}>
              기능 둘러보기
            </button>
          </div>
        </Reveal>

        {/* ── Editor Preview ── */}
        <Reveal delay={0.36}>
          <div style={{
            marginTop:64,width:"100%",maxWidth:860,
            background:C.surface,border:`1px solid ${C.border}`,borderRadius:18,overflow:"hidden",
            boxShadow:"0 24px 64px rgba(30,41,59,0.07), 0 0 0 1px rgba(0,0,0,0.02) inset"
          }}>
            {/* Titlebar */}
            <div style={{
              display:"flex",alignItems:"center",padding:"12px 20px",
              borderBottom:`1px solid ${C.borderLight}`,gap:8,background:C.bgAlt
            }}>
              <div style={{display:"flex",gap:6}}>
                <div style={{width:10,height:10,borderRadius:"50%",background:"#F87171"}}/>
                <div style={{width:10,height:10,borderRadius:"50%",background:"#FBBF24"}}/>
                <div style={{width:10,height:10,borderRadius:"50%",background:"#34D399"}}/>
              </div>
              <div style={{flex:1,textAlign:"center",fontSize:12,color:C.inkMuted,fontWeight:500}}>
                247화 — 그림자가 삼킨 달
              </div>
              <div className="font-mono" style={{fontSize:11,color:C.coral,opacity:.8}}>5,847자</div>
            </div>

            {/* Body */}
            <div style={{display:"flex",minHeight:300}}>
              {/* Text area */}
              <div style={{flex:1,padding:"28px 36px"}}>
                <div style={{fontSize:15,lineHeight:2.1,color:C.inkLight}}>
                  <p style={{marginBottom:14,color:C.ink}}>도현은 검을 천천히 들어올렸다.</p>
                  <p style={{marginBottom:14,color:C.ink}}>&quot;이번엔 네가 먼저 와.&quot;</p>
                  <p style={{marginBottom:14}}>
                    서연이 입술을 깨물었다. 그의 눈동자에서 익숙한 냉기가 느껴졌다. 3년 전, 처음 만났을 때와 같은 눈이었다.
                  </p>
                  <p>
                    <span style={{color:C.ink}}>도현이 </span>
                    <span style={{
                      color:"#DC2626",background:"rgba(220,38,38,0.06)",
                      padding:"1px 4px",borderRadius:3,
                      borderBottom:"2px solid rgba(220,38,38,0.3)",
                      fontWeight:500
                    }}>오른손</span>
                    <span style={{color:C.ink}}>으로 검을 휘둘렀다. 칼끝이 공기를 갈랐다.</span>
                  </p>
                </div>
              </div>

              {/* Sidebar */}
              <div className="editor-sb" style={{
                width:250,borderLeft:`1px solid ${C.borderLight}`,padding:"18px 16px",
                background:C.bgAlt,display:"flex",flexDirection:"column",gap:12
              }}>
                <div style={{fontSize:11,fontWeight:600,color:"#DC2626",letterSpacing:1.5,textTransform:"uppercase",
                  display:"flex",alignItems:"center",gap:6}}>
                  <span style={{width:6,height:6,borderRadius:"50%",background:"#DC2626"}}/>
                  모순 감지
                </div>
                <div style={{
                  background:"rgba(220,38,38,0.04)",border:"1px solid rgba(220,38,38,0.1)",
                  borderRadius:10,padding:14,fontSize:12.5,lineHeight:1.7,color:C.inkLight
                }}>
                  <strong style={{color:"#DC2626"}}>팩트 충돌</strong><br/>
                  김도현은 <strong style={{color:C.ink}}>왼손잡이</strong>입니다.<br/>
                  <span style={{color:C.inkMuted,fontSize:11}}>3화에서 확정 · 47회 언급</span>
                </div>
                <div style={{
                  fontSize:12,color:C.coral,fontWeight:600,padding:"8px 12px",
                  background:C.coralLight,borderRadius:8,textAlign:"center",cursor:"pointer",
                  transition:"background .2s"
                }}>
                  수정하기 →
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Scroll line */}
        <div style={{
          position:"absolute",bottom:36,left:"50%",transform:"translateX(-50%)",
          display:"flex",flexDirection:"column",alignItems:"center",gap:6,opacity:.3,
          animation:"float 3s ease-in-out infinite"
        }}>
          <div style={{width:1,height:28,background:`linear-gradient(180deg,${C.inkMuted},transparent)`}}/>
        </div>
      </section>

      {/* ══════════ PROBLEM ══════════ */}
      <section style={{padding:"100px 24px",maxWidth:920,margin:"0 auto"}}>
        <Reveal>
          <div className="font-mono" style={{fontSize:12,color:C.coral,letterSpacing:3,textTransform:"uppercase",fontWeight:500,marginBottom:16}}>
            Problem
          </div>
          <h2 className="font-display section-t" style={{
            fontSize:"clamp(1.8rem,3.5vw,2.8rem)",fontWeight:700,color:C.ink,lineHeight:1.25,maxWidth:640,marginBottom:20
          }}>
            노션으로 설정을 관리하는<br/>시대는 끝나야 합니다
          </h2>
          <p style={{fontSize:15.5,lineHeight:1.8,color:C.inkLight,maxWidth:560,fontWeight:300}}>
            하루 1~2화, 주 7일 연재. 살인적인 속도 속에서 수백 화의 설정을 스프레드시트와 기억에 의존해 관리하고 있습니다. 50화만 넘어가도 복선은 잊히고, 설정은 꼬이고, 독자는 떠납니다.
          </p>
        </Reveal>

        {/* Stats */}
        <div style={{
          display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:1,marginTop:52,
          background:C.border,borderRadius:18,overflow:"hidden"
        }} className="grid-3">
          {[
            {n:"50화+",l:"설정 관리가 불가능해지는 시점"},
            {n:"70%",l:"복선 망각으로 인한 회수 실패율"},
            {n:"2시간",l:"회당 설정 확인에 소요되는 시간"},
          ].map((s,i)=>(
            <Reveal key={i} delay={i*.08}>
              <div style={{padding:"36px 28px",background:C.surface,textAlign:"center"}}>
                <div className="font-display" style={{fontSize:40,fontWeight:700,color:C.coral,marginBottom:8}}>{s.n}</div>
                <div style={{fontSize:13,color:C.inkMuted,lineHeight:1.5}}>{s.l}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ══════════ FEATURES ══════════ */}
      <section id="features" style={{padding:"60px 24px 100px",maxWidth:1100,margin:"0 auto"}}>
        <Reveal>
          <div style={{textAlign:"center",marginBottom:64}}>
            <div className="font-mono" style={{fontSize:12,color:C.coral,letterSpacing:3,textTransform:"uppercase",fontWeight:500,marginBottom:16}}>Features</div>
            <h2 className="font-display section-t" style={{fontSize:"clamp(1.8rem,3.5vw,2.8rem)",fontWeight:700,color:C.ink,lineHeight:1.25}}>
              창작에만 집중할 수 있도록
            </h2>
          </div>
        </Reveal>

        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16}} className="grid-3">
          {features.map((f,i)=>(
            <Reveal key={i} delay={i*.06}>
              <div className="card-hover" style={{
                padding:"32px 28px",background:C.surface,border:`1px solid ${C.borderLight}`,
                borderRadius:16,display:"flex",flexDirection:"column",gap:16,minHeight:210
              }}>
                <div style={{
                  width:42,height:42,borderRadius:11,
                  background:`${f.color}10`,
                  display:"flex",alignItems:"center",justifyContent:"center",color:f.color
                }}>
                  {f.icon}
                </div>
                <div>
                  <h3 style={{fontSize:17,fontWeight:600,color:C.ink,marginBottom:3}}>{f.title}</h3>
                  <div style={{fontSize:12,color:f.color,fontWeight:500,marginBottom:10}}>{f.sub}</div>
                  <p style={{fontSize:14,lineHeight:1.7,color:C.inkLight,fontWeight:300}}>{f.desc}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ══════════ CODEX ══════════ */}
      <section id="codex" style={{padding:"100px 24px",maxWidth:1060,margin:"0 auto"}}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:56,alignItems:"start"}} className="grid-2">

          {/* Left */}
          <Reveal>
            <div>
              <div className="font-mono" style={{fontSize:12,color:C.coral,letterSpacing:3,textTransform:"uppercase",fontWeight:500,marginBottom:16}}>Codex</div>
              <h2 className="font-display section-t" style={{
                fontSize:"clamp(1.8rem,3.2vw,2.6rem)",fontWeight:700,color:C.ink,lineHeight:1.25,marginBottom:20
              }}>
                당신의 세계관을<br/>구조화합니다
              </h2>
              <p style={{fontSize:15,lineHeight:1.8,color:C.inkLight,marginBottom:28,fontWeight:300}}>
                회차를 작성하면 AI가 캐릭터, 장소, 아이템, 스킬을 자동으로 추출합니다. 수백 개의 설정이 하나의 구조화된 데이터베이스로 정리됩니다.
              </p>
              <div style={{display:"flex",flexDirection:"column",gap:13}}>
                {[
                  "반자동 추출 — AI가 제안하고, 작가가 확인",
                  "캐릭터·장소·아이템·스킬·조직·타임라인",
                  "회차별 변경 이력 자동 추적",
                  "관계도 시각화 & 능력치 그래프",
                ].map((t,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"flex-start",gap:10,fontSize:14,color:C.inkLight}}>
                    <span style={{color:C.coral,marginTop:2,flexShrink:0}}>{I.check}</span>{t}
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          {/* Right — Character Card */}
          <Reveal delay={0.12}>
            <div style={{
              background:C.surface,border:`1px solid ${C.border}`,borderRadius:18,overflow:"hidden",
              boxShadow:"0 16px 48px rgba(30,41,59,0.06)"
            }}>
              {/* Header */}
              <div style={{
                padding:"18px 22px",borderBottom:`1px solid ${C.borderLight}`,
                display:"flex",alignItems:"center",justifyContent:"space-between"
              }}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{
                    width:38,height:38,borderRadius:10,background:C.ink,
                    display:"flex",alignItems:"center",justifyContent:"center",
                    fontSize:16,color:"#fff",fontWeight:700
                  }}>김</div>
                  <div>
                    <div style={{fontSize:15,fontWeight:600,color:C.ink}}>{codex.name}</div>
                    <div style={{fontSize:12,color:C.coral,fontWeight:500}}>{codex.role}</div>
                  </div>
                </div>
                <div className="font-mono" style={{fontSize:11,color:C.inkMuted,background:C.bgAlt,padding:"3px 8px",borderRadius:5}}>
                  247화 등장
                </div>
              </div>

              {/* Body */}
              <div style={{padding:"18px 22px",display:"flex",flexDirection:"column",gap:18}}>
                {/* Traits */}
                <div style={{display:"flex",flexDirection:"column",gap:7}}>
                  {codex.traits.map((t,i)=>(
                    <div key={i} style={{display:"flex",gap:12,fontSize:13}}>
                      <span style={{color:C.inkMuted,minWidth:36,fontWeight:500}}>{t.k}</span>
                      <span style={{color:C.inkLight}}>{t.v}</span>
                    </div>
                  ))}
                </div>

                {/* Grade */}
                <div>
                  <div style={{fontSize:11,fontWeight:600,color:C.inkMuted,letterSpacing:1,textTransform:"uppercase",marginBottom:10}}>등급 변화</div>
                  <div style={{display:"flex",alignItems:"center",gap:0}}>
                    {codex.grades.map((g,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"center",flex:1}}>
                        <div style={{
                          background: i===0 ? C.bgAlt : i===1 ? "rgba(59,130,246,0.08)" : C.coralLight,
                          color: i===0 ? C.inkMuted : i===1 ? C.accent2 : C.coral,
                          padding:"4px 10px",borderRadius:6,fontSize:12,fontWeight:600,whiteSpace:"nowrap"
                        }}>{g.g}</div>
                        {i < codex.grades.length-1 && (
                          <div style={{flex:1,height:1,background:C.borderLight,margin:"0 6px",position:"relative"}}>
                            <div style={{position:"absolute",right:-2,top:-3,width:0,height:0,
                              borderTop:"3px solid transparent",borderBottom:"3px solid transparent",
                              borderLeft:`5px solid ${C.border}`}}/>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div style={{display:"flex",justifyContent:"space-between",marginTop:5}}>
                    {codex.grades.map((g,i)=>(
                      <span key={i} className="font-mono" style={{fontSize:10,color:C.inkMuted,flex:1}}>{g.ep}</span>
                    ))}
                  </div>
                </div>

                {/* Relations */}
                <div>
                  <div style={{fontSize:11,fontWeight:600,color:C.inkMuted,letterSpacing:1,textTransform:"uppercase",marginBottom:8}}>관계</div>
                  {codex.rels.map((r,i)=>(
                    <div key={i} style={{
                      display:"flex",justifyContent:"space-between",alignItems:"center",
                      padding:"7px 0",borderBottom:i<codex.rels.length-1?`1px solid ${C.borderLight}`:"none"
                    }}>
                      <span style={{fontSize:13,color:C.ink,fontWeight:500}}>{r.name}</span>
                      <span style={{fontSize:12,color:C.inkMuted}}>{r.r}</span>
                    </div>
                  ))}
                </div>

                {/* Quotes */}
                <div>
                  <div style={{fontSize:11,fontWeight:600,color:C.inkMuted,letterSpacing:1,textTransform:"uppercase",marginBottom:8}}>말투 샘플</div>
                  {codex.quotes.map((q,i)=>(
                    <div key={i} style={{
                      fontSize:13,color:C.inkLight,fontStyle:"italic",
                      borderLeft:`2px solid ${C.coralLight.replace("FEF1F0","F0C4C3")}`,
                      paddingLeft:12,marginBottom:i<codex.quotes.length-1?8:0,lineHeight:1.6
                    }}>{q}</div>
                  ))}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ══════════ CONTRADICTION ══════════ */}
      <section style={{padding:"100px 24px",maxWidth:920,margin:"0 auto"}}>
        <Reveal>
          <div style={{textAlign:"center",marginBottom:52}}>
            <div className="font-mono" style={{fontSize:12,color:"#DC2626",letterSpacing:3,textTransform:"uppercase",fontWeight:500,marginBottom:16}}>
              Contradiction Detection
            </div>
            <h2 className="font-display section-t" style={{fontSize:"clamp(1.8rem,3.5vw,2.8rem)",fontWeight:700,color:C.ink,lineHeight:1.25}}>
              실수는 AI가 잡아냅니다
            </h2>
          </div>
        </Reveal>

        <div style={{
          background:C.surface,border:`1px solid ${C.border}`,borderRadius:18,overflow:"hidden",
          boxShadow:"0 12px 40px rgba(30,41,59,0.05)"
        }}>
          {/* Header */}
          <div style={{
            display:"flex",alignItems:"center",justifyContent:"space-between",
            padding:"14px 22px",borderBottom:`1px solid ${C.borderLight}`,fontSize:13,color:C.inkMuted,fontWeight:500,
            background:C.bgAlt
          }}>
            <span>모순 감지 리포트 — 247화</span>
            <span style={{background:"rgba(220,38,38,0.07)",color:"#DC2626",padding:"3px 10px",borderRadius:6,fontSize:12,fontWeight:600}}>
              3건 발견
            </span>
          </div>

          {contras.map((c,i)=>(
            <Reveal key={i} delay={i*.08}>
              <div style={{
                padding:"18px 22px",
                borderBottom:i<contras.length-1?`1px solid ${C.borderLight}`:"none",
                display:"flex",gap:14,alignItems:"flex-start",
                cursor:"pointer",transition:"background .2s"
              }}
                onMouseEnter={e=>e.currentTarget.style.background=C.bgAlt}
                onMouseLeave={e=>e.currentTarget.style.background="transparent"}
              >
                <div style={{
                  width:8,height:8,borderRadius:"50%",marginTop:6,flexShrink:0,
                  background:c.sev==="high"?"#DC2626":c.sev==="mid"?"#F59E0B":"#10B981"
                }}/>
                <div style={{flex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
                    <span style={{fontSize:12.5,fontWeight:600,color:c.sev==="high"?"#DC2626":"#F59E0B"}}>{c.type}</span>
                    <span className="font-mono" style={{fontSize:11,color:C.inkMuted}}>{c.loc}</span>
                  </div>
                  <p style={{fontSize:14,lineHeight:1.6,color:C.inkLight}}>{c.desc}</p>
                </div>
                <span style={{fontSize:12,color:C.coral,fontWeight:500,cursor:"pointer",whiteSpace:"nowrap",opacity:.8}}>확인 →</span>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ══════════ GENRE ══════════ */}
      <section style={{padding:"60px 24px 100px",maxWidth:960,margin:"0 auto"}}>
        <Reveal>
          <div style={{textAlign:"center",marginBottom:52}}>
            <div className="font-mono" style={{fontSize:12,color:C.accent3,letterSpacing:3,textTransform:"uppercase",fontWeight:500,marginBottom:16}}>Genre Specialized</div>
            <h2 className="font-display section-t" style={{fontSize:"clamp(1.8rem,3.5vw,2.8rem)",fontWeight:700,color:C.ink,lineHeight:1.25,marginBottom:12}}>
              장르의 문법을 이해합니다
            </h2>
            <p style={{fontSize:15,color:C.inkLight,fontWeight:300,maxWidth:440,margin:"0 auto"}}>
              회귀물, 헌터물, 아카데미물 — 각 장르만의 규칙을 내장하고 있습니다.
            </p>
          </div>
        </Reveal>

        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14}} className="grid-4">
          {[
            {genre:"회귀물",checks:["회귀 트리거 시점","전생 기억 활용","미래 지식 누설"],ac:C.coral},
            {genre:"헌터물",checks:["등급 체계 일관성","던전 난이도 스케일링","스킬 획득 로직"],ac:"#E8430E"},
            {genre:"아카데미물",checks:["학사 일정 정합성","교우 관계 추적","시험/대회 일정"],ac:C.accent2},
            {genre:"빙의물",checks:["인격 전환 일관성","전생 지식 범위","원본 성격 유지"],ac:C.accent3},
          ].map((g,i)=>(
            <Reveal key={i} delay={i*.06}>
              <div className="card-hover" style={{
                background:C.surface,border:`1px solid ${C.borderLight}`,borderRadius:14,padding:"24px 20px"
              }}>
                <div style={{fontSize:17,fontWeight:600,color:g.ac,marginBottom:14}}>{g.genre}</div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {g.checks.map((c,j)=>(
                    <div key={j} style={{fontSize:13,color:C.inkMuted,display:"flex",alignItems:"center",gap:7}}>
                      <span style={{color:g.ac,opacity:.45,fontSize:8}}>●</span>{c}
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ══════════ PRICING ══════════ */}
      <section id="pricing" style={{padding:"100px 24px",maxWidth:1060,margin:"0 auto"}}>
        <Reveal>
          <div style={{textAlign:"center",marginBottom:52}}>
            <div className="font-mono" style={{fontSize:12,color:C.coral,letterSpacing:3,textTransform:"uppercase",fontWeight:500,marginBottom:16}}>Pricing</div>
            <h2 className="font-display section-t" style={{fontSize:"clamp(1.8rem,3.5vw,2.8rem)",fontWeight:700,color:C.ink,lineHeight:1.25,marginBottom:24}}>
              심플한 요금제
            </h2>

            {/* Toggle */}
            <div style={{
              display:"inline-flex",alignItems:"center",gap:4,background:C.bgAlt,
              borderRadius:100,padding:4,border:`1px solid ${C.borderLight}`
            }}>
              {[false,true].map(v=>(
                <span key={String(v)} onClick={()=>setAnnual(v)} style={{
                  padding:"8px 20px",borderRadius:100,fontSize:13,fontWeight:500,cursor:"pointer",
                  color:annual===v?C.ink:C.inkMuted,
                  background:annual===v?C.surface:"transparent",
                  boxShadow:annual===v?"0 1px 4px rgba(0,0,0,0.06)":"none",
                  transition:"all .25s",display:"flex",alignItems:"center",gap:6
                }}>
                  {v?"연간":"월간"}
                  {v && <span style={{fontSize:10,color:C.coral,fontWeight:700,background:C.coralLight,padding:"2px 6px",borderRadius:4}}>-20%</span>}
                </span>
              ))}
            </div>
          </div>
        </Reveal>

        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,alignItems:"start"}} className="grid-3">
          {plans.map((p,i)=>(
            <Reveal key={i} delay={i*.08}>
              <div className="card-hover" style={{
                background:C.surface,
                border:p.hl?`1.5px solid ${C.coral}`:`1px solid ${C.border}`,
                borderRadius:18,padding:"32px 26px",position:"relative",overflow:"hidden"
              }}>
                {p.hl && <div style={{position:"absolute",top:0,left:0,right:0,height:3,background:C.coral}}/>}
                {p.hl && (
                  <div style={{
                    display:"inline-block",fontSize:10,fontWeight:700,color:C.coral,
                    background:C.coralLight,padding:"4px 10px",borderRadius:6,letterSpacing:.5,
                    textTransform:"uppercase",marginBottom:14
                  }}>가장 인기</div>
                )}
                <div style={{fontSize:19,fontWeight:600,color:C.ink,marginBottom:4}}>{p.name}</div>
                <div style={{fontSize:13,color:C.inkMuted,marginBottom:22,fontWeight:300}}>{p.desc}</div>
                <div style={{display:"flex",alignItems:"baseline",gap:3,marginBottom:24}}>
                  <span className="font-display" style={{fontSize:38,fontWeight:700,color:C.ink}}>
                    {annual?p.priceY:p.price}
                  </span>
                  <span style={{fontSize:14,color:C.inkMuted}}>{p.price==="0"?"원":"원/월"}</span>
                </div>
                <a href="/login" className={p.hl?"btn-coral":"btn-ghost"} style={{
                  width:"100%",textAlign:"center",padding:"12px 0",borderRadius:10,fontSize:14,fontWeight:600,marginBottom:24,display:"block",textDecoration:"none"
                }}>{p.cta}</a>
                <div style={{display:"flex",flexDirection:"column",gap:11}}>
                  {p.feats.map((f,j)=>(
                    <div key={j} style={{display:"flex",alignItems:"center",gap:9,fontSize:13,color:C.inkLight}}>
                      <span style={{color:p.hl?C.coral:C.accent4,flexShrink:0}}>{I.check}</span>{f}
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ══════════ FINAL CTA ══════════ */}
      <section style={{padding:"100px 24px 60px",textAlign:"center",position:"relative"}}>
        <div style={{
          position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",
          width:500,height:500,borderRadius:"50%",
          border:`1px solid ${C.borderLight}`,opacity:.35,pointerEvents:"none"
        }}/>
        <Reveal>
          <h2 className="font-display" style={{
            fontSize:"clamp(1.8rem,4vw,3.2rem)",fontWeight:700,color:C.ink,lineHeight:1.2,
            maxWidth:600,margin:"0 auto 16px"
          }}>
            당신의 세계관은<br/>
            <span style={{color:C.coral}}>지켜질 자격이 있습니다</span>
          </h2>
        </Reveal>
        <Reveal delay={0.08}>
          <p style={{fontSize:15.5,color:C.inkLight,maxWidth:420,margin:"0 auto 36px",lineHeight:1.7,fontWeight:300}}>
            500화가 넘어도 처음 세운 설정 그대로.<br/>Revis와 함께 창작의 비전을 지키세요.
          </p>
        </Reveal>
        <Reveal delay={0.16}>
          <a href="/login" className="btn-coral" style={{
            display:"inline-flex",alignItems:"center",gap:8,
            padding:"15px 36px",borderRadius:13,fontSize:16,fontWeight:600,letterSpacing:.3,textDecoration:"none",color:"#fff"
          }}>
            무료로 시작하기 {I.arrow}
          </a>
        </Reveal>
      </section>

      {/* ══════════ FOOTER ══════════ */}
      <footer style={{padding:"56px 24px 36px",maxWidth:1060,margin:"0 auto",borderTop:`1px solid ${C.borderLight}`}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:36}}>
          <div>
            <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:10}}>
              <div style={{
                width:26,height:26,borderRadius:7,background:C.ink,
                display:"flex",alignItems:"center",justifyContent:"center",
                color:"#fff",fontWeight:700,fontSize:13,fontFamily:"'Libre Bodoni',serif"
              }}>R</div>
              <span className="font-en" style={{fontSize:17,fontWeight:600,color:C.ink}}>Revis</span>
            </div>
            <p style={{fontSize:13,color:C.inkMuted,maxWidth:260,lineHeight:1.6}}>
              Revision + Vision — 퇴고를 넘어, 창작의 비전을 지키다.
            </p>
          </div>
          <div style={{display:"flex",gap:44,flexWrap:"wrap"}}>
            {[
              {t:"제품",ls:["기능","요금제","로드맵","변경 로그"]},
              {t:"지원",ls:["문서","커뮤니티","문의하기"]},
              {t:"법적",ls:["이용약관","개인정보처리방침"]},
            ].map((col,i)=>(
              <div key={i}>
                <div style={{fontSize:12,fontWeight:600,color:C.inkMuted,letterSpacing:1,textTransform:"uppercase",marginBottom:14}}>{col.t}</div>
                <div style={{display:"flex",flexDirection:"column",gap:9}}>
                  {col.ls.map((l,j)=>(
                    <span key={j} style={{fontSize:13,color:C.inkLight,cursor:"pointer",transition:"color .2s"}}
                      onMouseEnter={e => {
                        e.currentTarget.style.color = C.coral;
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.color = C.inkLight;
                      }}>
                      {l}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{
          marginTop:44,paddingTop:20,borderTop:`1px solid ${C.borderLight}`,
          display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12,
          fontSize:12,color:C.inkMuted
        }}>
          <span>&copy; 2026 Revis. All rights reserved.</span>
          <span className="font-mono" style={{fontSize:11}}>Built for Korean web novel writers</span>
        </div>
      </footer>
    </div>
  );
}
