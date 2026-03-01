export function AuthBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Organic blob — coral */}
      <div className="absolute -right-[8%] -top-[5%] h-[480px] w-[480px]">
        <div
          className="h-full w-full blur-[40px]"
          style={{
            borderRadius: "42% 58% 55% 45% / 52% 43% 57% 48%",
            background:
              "radial-gradient(circle at 40% 35%, rgba(240,98,94,0.18) 0%, rgba(240,98,94,0.06) 50%, transparent 75%)",
          }}
        />
      </div>

      {/* Organic blob — blue */}
      <div className="absolute -bottom-[8%] -left-[5%] h-[420px] w-[420px]">
        <div
          className="h-full w-full blur-[40px]"
          style={{
            borderRadius: "55% 45% 42% 58% / 48% 55% 45% 52%",
            background:
              "radial-gradient(circle at 55% 60%, rgba(59,130,246,0.15) 0%, rgba(59,130,246,0.04) 50%, transparent 75%)",
          }}
        />
      </div>

      {/* Small accent blob — purple */}
      <div
        className="absolute left-[60%] top-1/2 h-[240px] w-[240px] blur-[30px]"
        style={{
          borderRadius: "48% 52% 55% 45% / 55% 48% 52% 45%",
          background:
            "radial-gradient(circle, rgba(139,92,246,0.1) 0%, transparent 65%)",
        }}
      />

      {/* Dot grid */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(30,41,59,0.5) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
    </div>
  );
}
