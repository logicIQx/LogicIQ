import { Link } from 'react-router-dom';
import { Globe, Mail, FileSearch, Users, ShoppingCart, Shield, Zap, ArrowRight, CheckCircle } from 'lucide-react';

const tools = [
  { icon: Globe, title: 'Domain Checker', desc: 'Verify DNS, SSL, and HTTP health for any domain in bulk', color: '#00F0FF' },
  { icon: Mail, title: 'Email Verifier', desc: 'Validate emails with MX records and disposable detection', color: '#7000FF' },
  { icon: FileSearch, title: 'AI Plagiarism Checker', desc: 'Optional AI-assisted content analysis when an LLM key is configured', color: '#00FF94' },
  { icon: Users, title: 'Social Scanner', desc: 'Look up a username on a fixed list of public profile URLs', color: '#FFB800' },
  { icon: ShoppingCart, title: 'Supplier Scanner', desc: 'Assess e-commerce trust before you buy', color: '#FF2E2E' },
  { icon: Shield, title: 'Website Safety', desc: 'Audit security headers, SSL, and threat indicators', color: '#00F0FF' },
];

const stats = [
  { value: '11', label: 'Scanning Tools' },
  { value: 'Batch', label: 'Domain & Email Checks' },
  { value: 'JWT', label: 'Account Auth' },
  { value: 'History', label: 'Saved Scans' },
];

export default function Landing() {
  return (
    <div className="min-h-screen relative" style={{ background: '#02040A' }}>
      {/* Liquid Background */}
      <div className="liquid-bg">
        <div className="liquid-blob blob-cyan" />
        <div className="liquid-blob blob-violet" />
        <div className="liquid-blob blob-teal" />
      </div>

      {/* Nav */}
      <nav className="relative z-20 flex items-center justify-between px-6 md:px-12 lg:px-24 py-5" data-testid="landing-nav">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #00F0FF, #7000FF)' }}>
            <Zap className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight" style={{ fontFamily: 'Plus Jakarta Sans' }}>
            Logic<span style={{ color: '#00F0FF' }}>.IQ</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="btn-secondary text-sm !h-10 !px-4 sm:!px-6 whitespace-nowrap" data-testid="landing-login-btn">
            Sign In
          </Link>
          <Link to="/register" className="btn-primary text-sm !h-10 !px-4 sm:!px-6 whitespace-nowrap" data-testid="landing-register-btn">
            Get Started
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 px-6 md:px-12 lg:px-24 pt-16 pb-20 md:pt-24 md:pb-32" data-testid="hero-section">
        <div className="max-w-4xl">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-8 animate-fade-in"
            style={{ background: 'rgba(0,240,255,0.08)', border: '1px solid rgba(0,240,255,0.2)', color: '#00F0FF' }}>
            <Zap className="w-3.5 h-3.5" />
            AI-Powered Intelligence Toolkit
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] mb-6 animate-fade-in"
            style={{ fontFamily: 'Plus Jakarta Sans' }}>
            Verify. Scan. Protect.
            <br />
            <span className="gradient-text">All in One Platform.</span>
          </h1>

          <p className="text-base md:text-lg text-white/50 max-w-2xl mb-10 leading-relaxed animate-fade-in-delay-1">
            Domain checks, email verification, website safety scans, social profile lookups,
            and e-commerce trust analysis. Optional AI analysis is available when an LLM key is configured.
          </p>

          <div className="flex flex-wrap gap-4 animate-fade-in-delay-2">
            <Link to="/register" className="btn-primary" data-testid="hero-get-started-btn">
              Start Scanning Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#features" className="btn-secondary" data-testid="hero-learn-more-btn">
              Explore Tools
            </a>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-20 animate-fade-in-delay-3">
          {stats.map((s, i) => (
            <div key={i} className="glass-card p-5 text-center">
              <p className="text-2xl font-bold mb-1" style={{ color: '#00F0FF' }}>{s.value}</p>
              <p className="text-xs text-white/40 uppercase tracking-wider">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 px-6 md:px-12 lg:px-24 py-20" data-testid="features-section">
        <div className="text-center mb-16">
          <p className="text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#7000FF' }}>
            Powerful Tools
          </p>
          <h2 className="text-base md:text-lg font-semibold text-white/90">
            Everything you need to verify, validate, and protect
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 stagger-children">
          {tools.map((tool, i) => {
            const Icon = tool.icon;
            return (
              <div key={i} className="glass-card p-7 group cursor-default" data-testid={`feature-card-${i}`}>
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-5 transition-transform group-hover:scale-110"
                  style={{ background: `${tool.color}15`, border: `1px solid ${tool.color}30` }}>
                  <Icon className="w-6 h-6" style={{ color: tool.color }} />
                </div>
                <h3 className="text-lg font-semibold mb-2" style={{ fontFamily: 'Plus Jakarta Sans' }}>{tool.title}</h3>
                <p className="text-sm text-white/40 leading-relaxed">{tool.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="relative z-10 px-6 md:px-12 lg:px-24 py-20" data-testid="how-it-works-section">
        <div className="text-center mb-16">
          <p className="text-xs font-medium uppercase tracking-widest mb-3" style={{ color: '#00F0FF' }}>
            How It Works
          </p>
          <h2 className="text-base md:text-lg font-semibold text-white/90">
            Three steps to smarter online intelligence
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          {[
            { step: '01', title: 'Choose Your Tool', desc: 'Select from domain, email, plagiarism, social, or e-commerce scanners' },
            { step: '02', title: 'Enter Your Data', desc: 'Input domains, emails, text, or URLs. Batch processing supported.' },
            { step: '03', title: 'Get Instant Results', desc: 'Receive detailed analysis with scores, flags, and recommendations' },
          ].map((s, i) => (
            <div key={i} className="text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-5"
                style={{ background: 'rgba(0,240,255,0.08)', border: '1px solid rgba(0,240,255,0.15)' }}>
                <span className="text-lg font-bold mono" style={{ color: '#00F0FF' }}>{s.step}</span>
              </div>
              <h3 className="text-base font-semibold mb-2">{s.title}</h3>
              <p className="text-sm text-white/40">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 px-6 md:px-12 lg:px-24 py-20 pb-32" data-testid="cta-section">
        <div className="glass-card-static p-10 md:p-16 text-center max-w-3xl mx-auto"
          style={{ background: 'rgba(0,240,255,0.03)', border: '1px solid rgba(0,240,255,0.15)' }}>
          <h2 className="text-base md:text-lg font-bold mb-4">Ready to scan smarter?</h2>
          <p className="text-sm text-white/40 mb-8 max-w-md mx-auto">
            Join Logic.IQ and start verifying, scanning, and protecting your online presence today.
          </p>
          <Link to="/register" className="btn-primary" data-testid="cta-get-started-btn">
            Create Free Account
            <ArrowRight className="w-4 h-4" />
          </Link>
          <div className="flex items-center justify-center gap-6 mt-8 text-xs text-white/30">
            <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" style={{ color: '#00FF94' }} /> Free to start</span>
            <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" style={{ color: '#00FF94' }} /> No credit card</span>
            <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5" style={{ color: '#00FF94' }} /> Instant access</span>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 px-6 md:px-12 lg:px-24 py-8 border-t border-white/5">
        <div className="flex items-center justify-between text-xs text-white/30">
          <span>Logic.IQ - AI Intelligence Toolkit</span>
          <span>Open-source verification toolkit</span>
        </div>
      </footer>
    </div>
  );
}
