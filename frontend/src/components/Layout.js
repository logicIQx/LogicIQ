import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  LayoutDashboard, Globe, Mail, FileSearch, Users, ShoppingCart,
  Shield, History, LogOut, Menu, X, ChevronRight, Zap, Wallet, Bot,
  DollarSign, Building2, Skull, Eye, Radio, Settings, Crown
} from 'lucide-react';

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { type: 'divider', label: 'Verification Tools' },
  { path: '/tools/domain', label: 'Domain Checker', icon: Globe },
  { path: '/tools/email', label: 'Email Verifier', icon: Mail },
  { path: '/tools/crypto', label: 'Crypto Address', icon: Wallet },
  { type: 'divider', label: 'AI Analysis' },
  { path: '/tools/plagiarism', label: 'Plagiarism Checker', icon: FileSearch },
  { path: '/tools/authenticity', label: 'Bot Detector', icon: Bot },
  { type: 'divider', label: 'Commerce & Safety' },
  { path: '/tools/social', label: 'Social Scanner', icon: Users },
  { path: '/tools/ecommerce', label: 'Supplier Scanner', icon: ShoppingCart },
  { path: '/tools/supplier', label: 'Directory Scanner', icon: Building2 },
  { path: '/tools/price', label: 'Price Checker', icon: DollarSign },
  { path: '/tools/safety', label: 'Website Safety', icon: Shield },
  { type: 'divider', label: 'Intelligence' },
  { path: '/tools/darkweb', label: 'Dark Web Intel', icon: Skull, highlight: true },
  { path: '/threat-feed', label: 'Threat Feed', icon: Radio, badge: 'LIVE' },
  { path: '/watchlist', label: 'Watchlist', icon: Eye },
  { path: '/history', label: 'Scan History', icon: History },
  { type: 'divider', label: 'Account' },
  { path: '/settings', label: 'Settings', icon: Settings },
];

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex" style={{ background: '#02040A' }}>
      {/* Liquid Background */}
      <div className="liquid-bg">
        <div className="liquid-blob blob-cyan" />
        <div className="liquid-blob blob-violet" />
        <div className="liquid-blob blob-teal" />
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen w-[260px] z-40 flex flex-col
          transition-transform duration-300 lg:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
        style={{
          background: 'rgba(2, 4, 10, 0.85)',
          backdropFilter: 'blur(30px)',
          borderRight: '1px solid rgba(255,255,255,0.06)',
        }}
        data-testid="sidebar"
      >
        {/* Logo */}
        <div className="p-6 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #00F0FF, #7000FF)' }}>
            <Zap className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight" style={{ fontFamily: 'Plus Jakarta Sans' }}>
            Logic<span style={{ color: '#00F0FF' }}>.IQ</span>
          </span>
          <button
            className="ml-auto lg:hidden text-white/50 hover:text-white"
            onClick={() => setSidebarOpen(false)}
            data-testid="sidebar-close-btn"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto" data-testid="sidebar-nav">
          {navItems.map((item, idx) => {
            if (item.type === 'divider') {
              return (
                <div key={idx} className="pt-4 pb-2 px-3">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-white/20">
                    {item.label}
                  </span>
                </div>
              );
            }
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`sidebar-link ${isActive ? 'active' : ''} ${item.highlight ? 'highlight-link' : ''}`}
                onClick={() => setSidebarOpen(false)}
                data-testid={`nav-${item.path.replace(/\//g, '-').slice(1)}`}
                style={item.highlight && !isActive ? { 
                  background: 'rgba(255,46,46,0.05)', 
                  borderColor: 'rgba(255,46,46,0.15)' 
                } : {}}
              >
                <Icon className="w-[18px] h-[18px]" style={item.highlight ? { color: '#FF2E2E' } : {}} />
                <span style={item.highlight ? { color: '#FF2E2E' } : {}} className="flex-1">{item.label}</span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold animate-pulse"
                    style={{ background: 'rgba(255,46,46,0.2)', color: '#FF2E2E' }}>
                    {item.badge}
                  </span>
                )}
                {isActive && !item.badge && <ChevronRight className="w-4 h-4 ml-auto opacity-50" />}
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="p-4 border-t border-white/5">
          <Link to="/settings" className="flex items-center gap-3 mb-3 px-2 py-2 rounded-lg hover:bg-white/5 transition-colors">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: 'linear-gradient(135deg, #00F0FF, #7000FF)', color: '#000' }}>
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-white truncate">{user?.name || 'User'}</p>
                {user?.tier && user.tier !== 'free' && (
                  <Crown className="w-3 h-3" style={{ color: user.tier === 'pro' ? '#7000FF' : '#FFB800' }} />
                )}
              </div>
              <p className="text-xs text-white/40 truncate capitalize">
                {user?.tier || 'Free'} Plan
              </p>
            </div>
          </Link>
          <button
            onClick={handleLogout}
            className="sidebar-link w-full hover:!text-[#FF2E2E] hover:!bg-[#FF2E2E]/10"
            data-testid="logout-btn"
          >
            <LogOut className="w-[18px] h-[18px]" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 relative z-10 min-h-screen">
        {/* Mobile header */}
        <div className="lg:hidden sticky top-0 z-20 flex items-center gap-3 px-4 py-3"
          style={{ background: 'rgba(2,4,10,0.8)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <button onClick={() => setSidebarOpen(true)} data-testid="mobile-menu-btn">
            <Menu className="w-6 h-6 text-white/70" />
          </button>
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5" style={{ color: '#00F0FF' }} />
            <span className="font-bold text-sm">Logic.IQ</span>
          </div>
        </div>

        <div className="p-4 md:p-8 lg:p-10 max-w-[1400px]">
          {children}
        </div>
      </main>
    </div>
  );
}
