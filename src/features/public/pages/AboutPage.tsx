import { ArrowRight, ArrowUpRight, BarChart3, Eye, Globe2, Layers3, ShieldCheck, Users, Target } from "lucide-react";
import { Link } from "react-router-dom";

const features = [
  [Layers3, "Account Management", "Create and manage multiple accounts with real-time balance."],
  [ArrowRight, "Transaction Management", "Deposit, withdrawal, transfer and complete transaction history."],
  [Globe2, "Multi-Currency Support", "Operate with multiple currencies and real-time exchange rates."],
  [ShieldCheck, "Fraud Monitoring", "AI-powered fraud detection and risk assessment."],
  [BarChart3, "Financial Reporting", "Insights, audit logs and compliance-ready reports."],
  [Users, "Role-Based Access", "Secure and controlled access for Customer, Admin, Support and Auditor."],
] as const;

export function AboutPage() {
  return <div className="about-page">
    <section className="about-hero">
      <div className="hero-text"><span className="section-pill">Portfolio project · Not a real bank</span><h1>A full-stack <em>banking demo</em></h1><p>Built to show how online banking works. Everything here is pretend: no real money, no real accounts, no real customers. Try it with the ready-made demo accounts; there is no need to enter any real personal details.</p><div className="hero-actions"><Link className="primary-action" to="/login">Try the demo <ArrowRight size={16}/></Link><a className="secondary-action" href="#guide">Watch the guide</a></div></div>
      <div className="hero-visual" aria-hidden="true"><div className="hero-glow"></div><div className="hero-bank"><LandmarkIllustration/><strong>BANK</strong></div><div className="hero-shield"><ShieldCheck size={46}/></div><div className="hero-gold"><span/><span/><span/></div></div>
    </section>
    <section id="guide" className="usage-guide">
      <div className="section-heading"><h2>Application Usage Guideline</h2><span/></div>
      <p>A short tour (about 3.5 minutes) with voice-over: the six roles, the main features, how to use them, and how the app keeps money safe.</p>
      <video controls preload="none" playsInline poster="/videos/usage-guide-poster.jpg" aria-label="Application usage guideline video">
        <source src="/videos/usage-guide.mp4" type="video/mp4"/>
        <track kind="captions" src="/videos/usage-guide.en.vtt" srcLang="en" label="English" default/>
        Your browser cannot play this video. <a href="/videos/usage-guide.mp4">Download it</a> instead.
      </video>
    </section>
    <section className="about-intro">
      <div className="building-photo"><div className="building-sky"></div><div className="building"><div className="building-sign"><LandmarkIllustration/> Demo Project</div><div className="building-windows"></div></div><div className="building-green"></div></div>
      <div className="intro-copy"><h2>About this project</h2><p>This is a software portfolio project. It shows how a banking system could handle accounts, several currencies, transfers, fraud checks and staff approvals, with a separate screen for each role. It is not connected to any real bank or payment network.</p></div>
      <article className="purpose-card"><Target/><h3>What it shows</h3><p>Real-world engineering: secure sign-in, audit logs, approvals and a fraud model.</p></article>
      <article className="purpose-card"><Eye/><h3>What it is not</h3><p>A bank. Never enter a real password, card number or ID here.</p></article>
    </section>
    <section id="features" className="features-section"><div className="section-heading"><h2>Core Features</h2><span/></div><div className="feature-grid">{features.map(([Icon,title,description])=><article className="feature-card" key={title}><Icon/><div><h3>{title}</h3><p>{description}</p></div></article>)}</div></section>
    <section id="security" className="security-strip"><div className="security-emblem"><ShieldCheck size={54}/></div><div className="security-copy"><h2>Security &amp; Reliability</h2><p>The demo follows the same security practices a real system would need.</p><div className="security-points">{["JWT Authentication","Input Validation","Rate Limiting","Audit Logging","Idempotency"].map(x=><span key={x}><ShieldCheck size={13}/>{x}</span>)}</div></div></section>
    <section className="technology-section"><div className="section-heading"><h2>Technology Stack</h2><span/></div><div className="tech-grid">{[[ "React","Frontend", "⚛" ],["Node.js","Backend","⬡"],["Prisma","ORM","◈"],["PostgreSQL","Database","🐘"],["Redis","Caching","▰"],["Docker","Deployment","🐳"],["AWS","Cloud, Planned","aws"]].map(([name,sub,mark])=><div className="tech-card" key={name}><strong className={`tech-mark tech-${name.toLowerCase()}`}>{mark}</strong><b>{name}</b><small>({sub})</small></div>)}</div></section>
    <section id="contact" className="about-cta"><div><h2>Want to look around?</h2><p>Sign in with one of the demo accounts. No sign-up needed.</p></div><Link className="primary-action" to="/login">Open the demo <ArrowUpRight size={16}/></Link></section>
  </div>;
}
function LandmarkIllustration(){return <svg viewBox="0 0 150 110"><path d="M8 32 75 5l67 27H8Z" fill="currentColor"/><path d="M17 38h116v8H17zM26 49h13v45H26zM56 49h13v45H56zM86 49h13v45H86zM116 49h13v45h-13zM12 96h126v9H12z" fill="currentColor"/></svg>}
