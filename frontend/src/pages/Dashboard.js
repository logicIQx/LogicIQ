import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  Globe, Mail, FileSearch, Users, ShoppingCart, Shield,
  ArrowRight, Activity, TrendingUp, Clock, Zap, Wallet, Bot,
  DollarSign, Building2, Skull
} from 'lucide-react';
import { toast } from 'sonner';

const toolCards = [
  { path: '/tools/domain', icon: Globe, title: 'Domain Checker', desc: 'Verify DNS, SSL & HTTP', color: '#00F0FF', key: 'domain_check' },
  { path: '/tools/email', icon: Mail, title: 'Email Verifier', desc: 'Validate emails in batch', color: '#7000FF', key: 'email_verify' },
  { path: '/tools/crypto', icon: Wallet, title: 'Crypto Checker', desc: 'Verify wallet addresses', color: '#F7931A', key: 'crypto_check' },
  { path: '/tools/plagiarism', icon: FileSearch, title: 'Plagiarism Checker', desc: 'AI content detection', color: '#00FF94', key: 'plagiarism_check' },
  { path: '/tools/authenticity', icon: Bot, title: 'Bot Detector', desc: 'Optional AI profile review', color: '#FF2E2E', key: 'social_authenticity' },
  { path: '/tools/social', icon: Users, title: 'Social Scanner', desc: 'Look up public profile URLs', color: '#FFB800', key: 'social_scan' },
  { path: '/tools/ecommerce', icon: ShoppingCart, title: 'Supplier Scanner', desc: 'E-commerce trust score', color: '#FF6B00', key: 'ecommerce_scan' },
  { path: '/tools/supplier', icon: Building2, title: 'Directory Scanner', desc: 'B2B supplier verification', color: '#7000FF', key: 'supplier_directory' },
  { path: '/tools/price', icon: DollarSign, title: 'Price Checker', desc: 'Compare product prices', color: '#00FF94', key: 'price_check' },
  { path: '/tools/safety', icon: Shield, title: 'Website Safety', desc: 'Security audit & threats', color: '#00F0FF', key: 'website_safety' },
  { path: '/tools/darkweb', icon: Skull, title: 'Threat Checks', desc: 'Heuristic scam and URL checks', color: '#FF2E2E', key: 'darkweb_check', highlight: true },
];

const typeLabels = {
  domain_check: 'Domain Check',
  email_verify: 'Email Verify',
  plagiarism_check: 'Plagiarism',
  social_scan: 'Social Scan',
  ecommerce_scan: 'Supplier Scan',
  website_safety: 'Safety Scan',
  crypto_check: 'Crypto Check',
  social_authenticity: 'Bot Detection',
  price_check: 'Price Check',
  supplier_directory: 'Directory Scan',
  darkweb_check: 'Dark Web',
};

export default function Dashboard() {
  const { user, authAxios } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await authAxios('get', '/dashboard/stats');
        setStats(res.data);
      } catch {
        toast.error('Failed to load dashboard');
      }
      setLoading(false);
    };
    fetchStats();
  }, [authAxios]);

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      {/* Header */}
      <div className="animate-fade-in">
        <h1 className="text-2xl md:text-3xl font-bold mb-1" style={{ fontFamily: 'Plus Jakarta Sans' }}>
          Welcome back, <span style={{ color: '#00F0FF' }}>{user?.name?.split(' ')[0] || 'User'}</span>
        </h1>
        <p className="text-sm text-white/40">Your intelligence hub is ready. Pick a tool to start scanning.</p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in-delay-1">
        {[
          { icon: Activity, label: 'Total Scans', value: stats?.total_scans || 0, color: '#00F0FF' },
          { icon: TrendingUp, label: 'Tools Used', value: Object.keys(stats?.scan_types || {}).length, color: '#7000FF' },
          { icon: Clock, label: 'Recent Activity', value: stats?.recent_scans?.length || 0, color: '#00FF94' },
          { icon: Zap, label: 'AI Analyses', value: stats?.scan_types?.plagiarism_check || 0, color: '#FFB800' },
        ].map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="glass-card p-5" data-testid={`stat-card-${i}`}>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ background: `${s.color}12`, border: `1px solid ${s.color}25` }}>
                  <Icon className="w-4 h-4" style={{ color: s.color }} />
                </div>
              </div>
              <p className="text-2xl font-bold mb-0.5">{loading ? '-' : s.value}</p>
              <p className="text-xs text-white/40 uppercase tracking-wider">{s.label}</p>
            </div>
          );
        })}
      </div>

      {/* Tool Grid */}
      <div className="animate-fade-in-delay-2">
        <h2 className="text-base md:text-lg font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>
          Quick Launch
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 stagger-children">
          {toolCards.map((tool) => {
            const Icon = tool.icon;
            const count = stats?.scan_types?.[tool.key] || 0;
            return (
              <Link
                key={tool.path}
                to={tool.path}
                className={`glass-card p-5 group flex flex-col ${tool.highlight ? 'ring-1 ring-[#FF2E2E]/20' : ''}`}
                data-testid={`tool-card-${tool.key}`}
                style={tool.highlight ? { background: 'rgba(255,46,46,0.03)' } : {}}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110"
                    style={{ background: `${tool.color}12`, border: `1px solid ${tool.color}25` }}>
                    <Icon className="w-5 h-5" style={{ color: tool.color }} />
                  </div>
                  <ArrowRight className="w-4 h-4 text-white/20 group-hover:text-white/50 transition-all group-hover:translate-x-1" />
                </div>
                <h3 className="text-sm font-semibold mb-1">{tool.title}</h3>
                <p className="text-xs text-white/40 mb-2">{tool.desc}</p>
                <p className="text-xs text-white/20 mt-auto mono">{count} scans</p>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent Scans */}
      {stats?.recent_scans?.length > 0 && (
        <div className="animate-fade-in-delay-3">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base md:text-lg font-semibold" style={{ fontFamily: 'Plus Jakarta Sans' }}>
              Recent Activity
            </h2>
            <Link to="/history" className="text-xs hover:underline" style={{ color: '#00F0FF' }} data-testid="view-all-history-link">
              View All
            </Link>
          </div>
          <div className="glass-card-static overflow-hidden">
            <div className="divide-y divide-white/5">
              {stats.recent_scans.map((scan) => (
                <div key={scan.id} className="flex items-center justify-between px-5 py-4 hover:bg-white/[0.02] transition-colors" data-testid={`recent-scan-${scan.id}`}>
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{ background: 'rgba(0,240,255,0.08)' }}>
                      <Activity className="w-4 h-4" style={{ color: '#00F0FF' }} />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{typeLabels[scan.type] || scan.type}</p>
                      <p className="text-xs text-white/30 mono">{scan.id?.slice(0, 8)}...</p>
                    </div>
                  </div>
                  <p className="text-xs text-white/30 mono">
                    {new Date(scan.created_at).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
