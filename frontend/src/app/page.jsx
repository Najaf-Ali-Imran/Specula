import Link from "next/link";
import { ArrowRight } from "lucide-react";
import SpeculaLogo from "../components/SpeculaLogo";

export default function HomePage() {
  const stats = [
    { val: "90.89%", lbl: "UCI HAPT Accuracy" },
    { val: "12 Classes", lbl: "Postures & Transitions" },
    { val: "6 Models", lbl: "Local CPU + GPU Bridge" },
  ];

  return (
    <section className="hero-stage">
      <div style={{ marginBottom: "18px" }}>
        <SpeculaLogo size={54} />
      </div>
      <span className="badge">Multimodal Posture &amp; Audio Intelligence</span>

      <h1 className="hero-title">
        Specula<span className="hero-dot">.</span>
      </h1>
      <p className="hero-sub">Watchtower AI in a Virtual Mobile Workspace.</p>

      <p className="hero-desc">
        Specula tracks 12 human postures locally via UCI HAPT and bridges to
        private GPU models for Voicewatch, speaker counting, and acoustic threat detection.
      </p>

      <div className="hero-ctas">
        <Link href="/dashboard" className="btn btn-red btn-cta">
          Launch Workspace
          <ArrowRight size={18} />
        </Link>
        <Link href="/register" className="btn btn-cta" style={{ borderWidth: "1.5px" }}>
          Create Account
        </Link>
      </div>

      <div className="spec-strip">
        {stats.map((s) => (
          <div key={s.lbl} className="spec-item">
            <span className="spec-val">{s.val}</span>
            <span className="spec-lbl">{s.lbl}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
