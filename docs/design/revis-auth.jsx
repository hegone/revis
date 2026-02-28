import { useState, useEffect } from "react";

/* ── Tokens ── */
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
};

/* ── Icons ── */
const I = {
  google: <svg width="18" height="18" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.42 3.44 1.18 4.93l3.66-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>,
  kakao: <svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 3C6.48 3 2 6.58 2 10.94c0 2.8 1.86 5.27 4.66 6.68l-1.18 4.37c-.1.36.31.65.62.44l5.2-3.46c.23.02.46.03.7.03 5.52 0 10-3.58 10-7.94S17.52 3 12 3z" fill="#3C1E1E"/></svg>,
  eye: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>,
  eyeOff: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499A10.75 10.75 0 0 1 2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.168-5.078"/><line x1="2" x2="22" y1="2" y2="22"/></svg>,
  arrow: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>,
  check: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  mail: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>,
  lock: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  user: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
};

/* ── Floating Label Input ── */
function FloatInput({ icon, label, type = "text", value, onChange, right }) {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;
  return (
    <div style={{
      position: "relative", marginBottom: 14,
      borderRadius: 12, overflow: "hidden",
      background: focused ? "rgba(255,255,255,0.9)" : C.bgAlt,
      border: `1.5px solid ${focused ? C.coral : "transparent"}`,
      boxShadow: focused ? "0 0 0 3px rgba(240,98,94,0.06)" : "none",
      transition: "all .25s cubic-bezier(.16,1,.3,1)",
    }}>
      <span style={{
        position: "absolute", left: 15, top: "50%", transform: "translateY(-50%)",
        color: focused ? C.coral : C.inkMuted,
        transition: "color .2s", pointerEvents: "none", zIndex: 2,
        display: "flex",
      }}>{icon}</span>
      <label style={{
        position: "absolute", left: 44,
        top: active ? 8 : "50%",
        transform: active ? "translateY(0)" : "translateY(-50%)",
        fontSize: active ? 10 : 14,
        fontWeight: active ? 500 : 300,
        color: focused ? C.coral : C.inkMuted,
        pointerEvents: "none",
        transition: "all .2s cubic-bezier(.16,1,.3,1)",
        fontFamily: "'Noto Sans KR', sans-serif", zIndex: 2,
      }}>{label}</label>
      <input
        type={type} value={value} onChange={onChange}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        style={{
          width: "100%",
          padding: active ? "22px 42px 8px 44px" : "16px 42px 16px 44px",
          background: "transparent", border: "none", outline: "none",
          fontSize: 14, fontWeight: 400, color: C.ink,
          fontFamily: "'Noto Sans KR', sans-serif",
          position: "relative", zIndex: 1, transition: "padding .2s",
        }}
      />
      {right && (
        <span style={{
          position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)",
          color: C.inkMuted, cursor: "pointer", zIndex: 3,
          display: "flex", transition: "color .15s",
        }}>{right}</span>
      )}
    </div>
  );
}

/* ════════════ MAIN ════════════ */
export default function RevisAuth() {
  const [mode, setMode] = useState("login");
  const [showPw, setShowPw] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState("");
  const [animKey, setAnimKey] = useState(0);
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });

  const switchMode = (m) => {
    setMode(m); setShowPw(false); setPw(""); setAnimKey(k => k + 1);
  };

  useEffect(() => {
    const fn = (e) => setMouse({
      x: e.clientX / window.innerWidth,
      y: e.clientY / window.innerHeight,
    });
    window.addEventListener("mousemove", fn, { passive: true });
    return () => window.removeEventListener("mousemove", fn);
  }, []);

  const pwS = pw.length >= 12 && /[A-Z]/.test(pw) && /\d/.test(pw) ? 4
    : pw.length >= 10 && /\d/.test(pw) ? 3
    : pw.length >= 8 ? 2 : pw.length > 0 ? 1 : 0;
  const pwC = ["transparent", "#EF4444", "#F59E0B", "#3B82F6", "#10B981"][pwS];
  const pwL = ["", "더 길게 입력해주세요", "좋아요, 조금 더 길면 안전해요", "거의 완벽해요", "매우 안전합니다"][pwS];

  return (
    <div style={{
      fontFamily: "'Noto Sans KR', sans-serif", background: C.bg, color: C.ink,
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      position: "relative", overflow: "hidden", padding: "40px 20px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Libre+Bodoni:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Noto+Sans+KR:wght@300;400;500;600;700&family=Noto+Serif+KR:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
        *,*::before,*::after{margin:0;padding:0;box-sizing:border-box}
        ::selection{background:rgba(240,98,94,0.15);color:${C.ink}}
        .font-display{font-family:'Noto Serif KR','Libre Bodoni',serif}
        .font-en{font-family:'Libre Bodoni',serif}
        .font-mono{font-family:'JetBrains Mono',monospace}

        @keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes float1{0%,100%{transform:translate(0,0) rotate(0deg)}33%{transform:translate(30px,-25px) rotate(2deg)}66%{transform:translate(-15px,20px) rotate(-1deg)}}
        @keyframes float2{0%,100%{transform:translate(0,0) rotate(0deg)}33%{transform:translate(-25px,30px) rotate(-2deg)}66%{transform:translate(20px,-15px) rotate(1deg)}}
        @keyframes float3{0%,100%{transform:translate(0,0)}50%{transform:translate(12px,-18px)}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}

        .btn-primary{
          width:100%;padding:14px 0;border:none;border-radius:12px;
          background:${C.coral};color:#fff;
          font-family:'Noto Sans KR',sans-serif;font-size:15px;font-weight:600;
          cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;
          transition:all .3s cubic-bezier(.16,1,.3,1);
          position:relative;overflow:hidden;
        }
        .btn-primary:hover{background:${C.coralDark};transform:translateY(-2px);box-shadow:0 8px 28px rgba(240,98,94,0.22)}
        .btn-primary:active{transform:translateY(0);box-shadow:none}
        .btn-primary::after{
          content:'';position:absolute;inset:0;
          background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,0.12) 50%,transparent 60%);
          background-size:200% 100%;animation:shimmer 3s ease-in-out infinite;pointer-events:none;
        }

        .btn-social{
          flex:1;padding:12px 0;border-radius:12px;
          background:${C.bgAlt};border:none;
          cursor:pointer;font-family:'Noto Sans KR',sans-serif;
          font-size:13px;font-weight:500;color:${C.ink};
          display:flex;align-items:center;justify-content:center;gap:8px;
          transition:all .2s cubic-bezier(.16,1,.3,1);
        }
        .btn-social:hover{background:${C.border};transform:translateY(-1px)}
        .btn-social:active{transform:translateY(0)}

        .link{color:${C.coral};cursor:pointer;font-weight:500;text-decoration:none;
          transition:all .2s;background:linear-gradient(${C.coral},${C.coral}) no-repeat 0 100%/0 1px;padding-bottom:1px}
        .link:hover{background-size:100% 1px;color:${C.coralDark}}

        .cb{
          width:18px;height:18px;border-radius:5px;border:1.5px solid ${C.border};
          background:${C.surface};cursor:pointer;display:flex;align-items:center;justify-content:center;
          transition:all .2s cubic-bezier(.16,1,.3,1);flex-shrink:0;
        }
        .cb.on{background:${C.coral};border-color:${C.coral};transform:scale(1.08)}

        .tab{
          background:none;border:none;cursor:pointer;
          font-family:'Noto Sans KR',sans-serif;
          font-size:14px;padding:10px 0;border-radius:10px;
          transition:all .25s cubic-bezier(.16,1,.3,1);
          color:${C.inkMuted};font-weight:400;flex:1;
        }
        .tab.active{background:${C.surface};color:${C.ink};font-weight:600;
          box-shadow:0 1px 6px rgba(30,41,59,0.05)}

        @media(max-width:480px){.card-main{padding:28px 22px!important;margin:0 8px!important}}
        @media(prefers-reduced-motion:reduce){*{animation-duration:.01ms!important;transition-duration:.01ms!important}}
      `}</style>

      {/* ═══ Background ═══ */}
      <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
        {/* Organic blob — coral */}
        <div style={{
          position: "absolute", top: "-5%", right: "-8%",
          width: 480, height: 480,
          borderRadius: "42% 58% 55% 45% / 52% 43% 57% 48%",
          background: "radial-gradient(circle at 40% 35%, rgba(240,98,94,0.18) 0%, rgba(240,98,94,0.06) 50%, transparent 75%)",
          animation: "float1 22s ease-in-out infinite",
          filter: "blur(40px)",
          transform: `translate(${(mouse.x - 0.5) * -18}px, ${(mouse.y - 0.5) * -18}px)`,
        }} />

        {/* Organic blob — blue */}
        <div style={{
          position: "absolute", bottom: "-8%", left: "-5%",
          width: 420, height: 420,
          borderRadius: "55% 45% 42% 58% / 48% 55% 45% 52%",
          background: "radial-gradient(circle at 55% 60%, rgba(59,130,246,0.15) 0%, rgba(59,130,246,0.04) 50%, transparent 75%)",
          animation: "float2 26s ease-in-out infinite",
          filter: "blur(40px)",
          transform: `translate(${(mouse.x - 0.5) * 14}px, ${(mouse.y - 0.5) * 14}px)`,
        }} />

        {/* Small accent blob — purple */}
        <div style={{
          position: "absolute", top: "50%", left: "60%",
          width: 240, height: 240,
          borderRadius: "48% 52% 55% 45% / 55% 48% 52% 45%",
          background: "radial-gradient(circle, rgba(139,92,246,0.1) 0%, transparent 65%)",
          animation: "float3 16s ease-in-out infinite",
          filter: "blur(30px)",
        }} />

        {/* Dot grid */}
        <div style={{
          position: "absolute", inset: 0, opacity: 0.045,
          backgroundImage: "radial-gradient(rgba(30,41,59,0.5) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }} />
      </div>

      {/* ═══ Card ═══ */}
      <div className="card-main" style={{
        position: "relative", zIndex: 1, width: 400,
        background: "rgba(255,255,255,0.65)",
        backdropFilter: "blur(48px) saturate(1.5)",
        WebkitBackdropFilter: "blur(48px) saturate(1.5)",
        border: "1px solid rgba(255,255,255,0.55)",
        borderRadius: 24,
        padding: "36px 36px 32px",
        boxShadow: `
          0 24px 80px rgba(30,41,59,0.05),
          0 8px 24px rgba(30,41,59,0.03),
          inset 0 0 0 0.5px rgba(255,255,255,0.4)
        `,
      }}>

        {/* Logo */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "center",
          gap: 9, marginBottom: 28,
        }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: C.ink,
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#fff", fontWeight: 700, fontSize: 15,
            fontFamily: "'Libre Bodoni', serif",
          }}>R</div>
          <span className="font-en" style={{ fontSize: 21, fontWeight: 600, color: C.ink, letterSpacing: .3 }}>
            Revis
          </span>
        </div>

        {/* Tab switcher — pill style */}
        {mode !== "forgot" && (
          <div style={{
            display: "flex", gap: 4,
            background: C.bgAlt, borderRadius: 12, padding: 4,
            marginBottom: 26,
          }}>
            {[{ key: "login", label: "로그인" }, { key: "signup", label: "회원가입" }].map(t => (
              <button key={t.key}
                className={`tab ${mode === t.key ? "active" : ""}`}
                onClick={() => switchMode(t.key)}
              >{t.label}</button>
            ))}
          </div>
        )}

        {/* ── LOGIN ── */}
        {mode === "login" && (
          <div key={`l-${animKey}`} style={{ animation: "fadeIn .35s ease both" }}>
            <div style={{ textAlign: "center", marginBottom: 26 }}>
              <h1 className="font-display" style={{
                fontSize: 21, fontWeight: 700, color: C.ink,
                marginBottom: 5, letterSpacing: -0.3,
              }}>다시 돌아오셨군요</h1>
              <p style={{ fontSize: 13, color: C.inkMuted, fontWeight: 300 }}>
                당신의 세계관이 기다리고 있습니다.
              </p>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 22 }}>
              <button className="btn-social">{I.google} Google</button>
              <button className="btn-social" style={{ background: "#FEE500", color: "#3C1E1E" }}>
                {I.kakao} Kakao
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
              <div style={{ flex: 1, height: 1, background: C.borderLight }} />
              <span className="font-mono" style={{ fontSize: 10, color: C.inkMuted, letterSpacing: 1.5 }}>OR</span>
              <div style={{ flex: 1, height: 1, background: C.borderLight }} />
            </div>

            <FloatInput icon={I.mail} label="이메일 주소" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <FloatInput icon={I.lock} label="비밀번호" type={showPw ? "text" : "password"} value={pw} onChange={e => setPw(e.target.value)}
              right={<span onClick={() => setShowPw(!showPw)} style={{ display: "flex" }}>{showPw ? I.eyeOff : I.eye}</span>}
            />

            <div style={{ textAlign: "right", marginTop: -6, marginBottom: 22 }}>
              <span className="link" style={{ fontSize: 12 }} onClick={() => switchMode("forgot")}>
                비밀번호를 잊으셨나요?
              </span>
            </div>

            <button className="btn-primary">로그인 {I.arrow}</button>

            <p style={{ textAlign: "center", fontSize: 13, color: C.inkMuted, marginTop: 22, fontWeight: 300 }}>
              아직 계정이 없으신가요?{" "}
              <span className="link" style={{ fontSize: 13 }} onClick={() => switchMode("signup")}>회원가입</span>
            </p>
          </div>
        )}

        {/* ── SIGNUP ── */}
        {mode === "signup" && (
          <div key={`s-${animKey}`} style={{ animation: "fadeIn .35s ease both" }}>
            <div style={{ textAlign: "center", marginBottom: 26 }}>
              <h1 className="font-display" style={{
                fontSize: 21, fontWeight: 700, color: C.ink,
                marginBottom: 5, letterSpacing: -0.3,
              }}>창작의 여정을 시작하세요</h1>
              <p style={{ fontSize: 13, color: C.inkMuted, fontWeight: 300 }}>
                무료로 시작하고, 필요할 때 업그레이드하세요.
              </p>
            </div>

            <div style={{ display: "flex", gap: 8, marginBottom: 22 }}>
              <button className="btn-social">{I.google} Google로 시작</button>
              <button className="btn-social" style={{ background: "#FEE500", color: "#3C1E1E" }}>
                {I.kakao} Kakao
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 22 }}>
              <div style={{ flex: 1, height: 1, background: C.borderLight }} />
              <span className="font-mono" style={{ fontSize: 10, color: C.inkMuted, letterSpacing: 1.5 }}>OR</span>
              <div style={{ flex: 1, height: 1, background: C.borderLight }} />
            </div>

            <FloatInput icon={I.user} label="필명 또는 닉네임" value={name} onChange={e => setName(e.target.value)} />
            <FloatInput icon={I.mail} label="이메일 주소" type="email" value={email} onChange={e => setEmail(e.target.value)} />
            <FloatInput icon={I.lock} label="비밀번호 (8자 이상)" type={showPw ? "text" : "password"} value={pw} onChange={e => setPw(e.target.value)}
              right={<span onClick={() => setShowPw(!showPw)} style={{ display: "flex" }}>{showPw ? I.eyeOff : I.eye}</span>}
            />

            {pw.length > 0 && (
              <div style={{ marginTop: -6, marginBottom: 14, animation: "fadeIn .2s ease both" }}>
                <div style={{ display: "flex", gap: 3, marginBottom: 5 }}>
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} style={{
                      flex: 1, height: 3, borderRadius: 2,
                      background: i <= pwS ? pwC : C.borderLight,
                      transition: "all .3s cubic-bezier(.16,1,.3,1)",
                    }} />
                  ))}
                </div>
                <span style={{ fontSize: 11, color: pwC, fontWeight: 500 }}>{pwL}</span>
              </div>
            )}

            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 22 }}>
              <div className={`cb ${agreed ? "on" : ""}`} onClick={() => setAgreed(!agreed)} style={{ marginTop: 1 }}>
                {agreed && <span style={{ color: "#fff", display: "flex" }}>{I.check}</span>}
              </div>
              <span style={{ fontSize: 12, color: C.inkLight, lineHeight: 1.6, fontWeight: 300 }}>
                <span className="link" style={{ fontSize: 12 }}>이용약관</span>과{" "}
                <span className="link" style={{ fontSize: 12 }}>개인정보처리방침</span>에 동의합니다.
              </span>
            </div>

            <button className="btn-primary" style={{
              opacity: agreed ? 1 : 0.4, pointerEvents: agreed ? "auto" : "none", transition: "opacity .3s",
            }}>
              무료로 시작하기 {I.arrow}
            </button>

            <p style={{ textAlign: "center", fontSize: 13, color: C.inkMuted, marginTop: 22, fontWeight: 300 }}>
              이미 계정이 있으신가요?{" "}
              <span className="link" style={{ fontSize: 13 }} onClick={() => switchMode("login")}>로그인</span>
            </p>
          </div>
        )}

        {/* ── FORGOT ── */}
        {mode === "forgot" && (
          <div key={`f-${animKey}`} style={{ animation: "fadeIn .35s ease both" }}>
            <div style={{ textAlign: "center", marginBottom: 26 }}>
              <h1 className="font-display" style={{
                fontSize: 21, fontWeight: 700, color: C.ink,
                marginBottom: 5, letterSpacing: -0.3,
              }}>비밀번호 재설정</h1>
              <p style={{ fontSize: 13, color: C.inkMuted, fontWeight: 300, lineHeight: 1.7 }}>
                가입한 이메일 주소를 입력하시면<br/>재설정 링크를 보내드립니다.
              </p>
            </div>

            <FloatInput icon={I.mail} label="이메일 주소" type="email" value={email} onChange={e => setEmail(e.target.value)} />

            <div style={{ marginTop: 6 }}>
              <button className="btn-primary">재설정 링크 보내기</button>
            </div>

            <p style={{ textAlign: "center", fontSize: 13, color: C.inkMuted, marginTop: 22, fontWeight: 300 }}>
              <span className="link" style={{ fontSize: 13 }} onClick={() => switchMode("login")}>
                ← 로그인으로 돌아가기
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{
        position: "absolute", bottom: 20, left: 0, right: 0,
        textAlign: "center", fontSize: 11, color: C.inkMuted, zIndex: 1,
      }}>
        &copy; 2026 Revis &middot;{" "}
        <span className="font-mono" style={{ fontSize: 10, letterSpacing: 1 }}>Revision + Vision</span>
      </div>
    </div>
  );
}
