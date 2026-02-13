import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Users, Search, CheckCircle, XCircle, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

const platformIcons = {
  twitter: 'X (Twitter)',
  instagram: 'Instagram',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  reddit: 'Reddit',
  pinterest: 'Pinterest',
  facebook: 'Facebook',
  twitch: 'Twitch',
};

const platformColors = {
  twitter: '#1DA1F2',
  instagram: '#E4405F',
  github: '#ffffff',
  linkedin: '#0077B5',
  tiktok: '#00F2EA',
  youtube: '#FF0000',
  reddit: '#FF4500',
  pinterest: '#BD081C',
  facebook: '#1877F2',
  twitch: '#9146FF',
};

export default function SocialScanner() {
  const { authAxios } = useAuth();
  const [username, setUsername] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleScan = async () => {
    if (!username.trim()) { toast.error('Enter a username'); return; }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/social-scan', { username: username.trim() });
      setResults(res.data.results);
      toast.success(`Scanned ${res.data.results.total_platforms} platforms`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Scan failed');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="social-scanner-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(255,184,0,0.1)', border: '1px solid rgba(255,184,0,0.2)' }}>
            <Users className="w-5 h-5" style={{ color: '#FFB800' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Social Media Scanner</h1>
            <p className="text-xs text-white/40">Find profiles across 10+ platforms by username</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="social-input-card">
        <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Username</label>
        <div className="flex gap-3">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="glass-input flex-1"
            placeholder="@username or just username"
            onKeyDown={(e) => e.key === 'Enter' && handleScan()}
            data-testid="social-username-input"
          />
          <button onClick={handleScan} disabled={loading} className="btn-primary flex-shrink-0" data-testid="social-scan-btn">
            {loading ? <><div className="spinner" /> Scanning...</> : <><Search className="w-4 h-4" /> Scan</>}
          </button>
        </div>
      </div>

      {results && (
        <div className="animate-fade-in" data-testid="social-results">
          {/* Summary */}
          <div className="glass-card-static p-5 mb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white/50">Profiles Found</p>
                <p className="text-3xl font-bold" style={{ color: '#FFB800' }}>
                  {results.found_count}<span className="text-lg text-white/30">/{results.total_platforms}</span>
                </p>
              </div>
              <div className="w-16 h-16 rounded-full flex items-center justify-center"
                style={{ background: 'rgba(255,184,0,0.1)', border: '2px solid rgba(255,184,0,0.3)' }}>
                <Users className="w-7 h-7" style={{ color: '#FFB800' }} />
              </div>
            </div>
          </div>

          {/* Platform Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {results.profiles?.map((p, i) => (
              <div
                key={i}
                className={`glass-card p-4 flex items-center gap-4 ${p.found ? '' : 'opacity-50'}`}
                data-testid={`social-platform-${p.platform}`}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: `${platformColors[p.platform]}15`, border: `1px solid ${platformColors[p.platform]}30` }}>
                  <span className="text-xs font-bold" style={{ color: platformColors[p.platform] }}>
                    {platformIcons[p.platform]?.charAt(0) || p.platform.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{platformIcons[p.platform] || p.platform}</p>
                  <p className="text-xs text-white/30 truncate mono">{p.url}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {p.found ? (
                    <>
                      <CheckCircle className="w-4 h-4" style={{ color: '#00FF94' }} />
                      <a href={p.url} target="_blank" rel="noopener noreferrer"
                        className="text-white/30 hover:text-white/60 transition-colors"
                        data-testid={`social-link-${p.platform}`}>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </>
                  ) : (
                    <XCircle className="w-4 h-4" style={{ color: '#FF2E2E' }} />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
