import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Shield, Search, CheckCircle, XCircle, AlertTriangle, Lock } from 'lucide-react';
import { toast } from 'sonner';

export default function WebsiteSafety() {
  const { authAxios } = useAuth();
  const [url, setUrl] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleScan = async () => {
    if (!url.trim()) { toast.error('Enter a URL'); return; }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/website-safety', { url: url.trim() });
      setResults(res.data.results);
      toast.success('Safety analysis complete');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Scan failed');
    }
    setLoading(false);
  };

  const getRatingColor = (rating) => {
    if (rating === 'Safe') return '#00FF94';
    if (rating === 'Moderate Risk') return '#FFB800';
    return '#FF2E2E';
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="website-safety-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.2)' }}>
            <Shield className="w-5 h-5" style={{ color: '#00F0FF' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Website Safety Scanner</h1>
            <p className="text-xs text-white/40">Audit SSL, security headers, and detect threats</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="safety-input-card">
        <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Website URL</label>
        <div className="flex gap-3">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="glass-input flex-1"
            placeholder="https://example.com"
            onKeyDown={(e) => e.key === 'Enter' && handleScan()}
            data-testid="safety-url-input"
          />
          <button onClick={handleScan} disabled={loading} className="btn-primary flex-shrink-0" data-testid="safety-scan-btn">
            {loading ? <><div className="spinner" /> Scanning...</> : <><Search className="w-4 h-4" /> Scan</>}
          </button>
        </div>
      </div>

      {results && (
        <div className="space-y-4 animate-fade-in" data-testid="safety-results">
          {/* Rating Header */}
          <div className="glass-card-static p-8 text-center">
            <div className="inline-flex items-center gap-3 mb-4">
              <Shield className="w-8 h-8" style={{ color: getRatingColor(results.overall_rating) }} />
              <h2 className="text-2xl font-bold" style={{ color: getRatingColor(results.overall_rating) }}>
                {results.overall_rating}
              </h2>
            </div>
            <div className="w-full max-w-xs mx-auto mb-3">
              <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.05)' }}>
                <div className="h-full rounded-full transition-all duration-1000"
                  style={{
                    width: `${results.safety_score}%`,
                    background: getRatingColor(results.overall_rating)
                  }}
                />
              </div>
              <div className="flex justify-between text-xs text-white/30 mt-1">
                <span>0</span>
                <span className="font-bold mono" style={{ color: getRatingColor(results.overall_rating) }}>
                  {results.safety_score}/100
                </span>
                <span>100</span>
              </div>
            </div>
            <p className="text-xs text-white/30 mono">{results.domain}</p>
          </div>

          {/* Security Checks */}
          <div className="glass-card-static p-5">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ fontFamily: 'Plus Jakarta Sans' }}>
              <Lock className="w-4 h-4" style={{ color: '#00F0FF' }} />
              Security Checks
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { key: 'ssl_valid', label: 'SSL Certificate' },
                { key: 'hsts', label: 'HSTS' },
                { key: 'x_frame', label: 'X-Frame-Options' },
                { key: 'content_type', label: 'Content-Type Protection' },
                { key: 'csp', label: 'Content Security Policy' },
                { key: 'dns_resolves', label: 'DNS Resolution' },
                { key: 'accessible', label: 'Accessible' },
              ].map(({ key, label }) => {
                const val = results.checks?.[key];
                if (val === undefined) return null;
                return (
                  <div key={key} className="flex items-center gap-2 py-1.5 px-3 rounded-lg"
                    style={{ background: 'rgba(255,255,255,0.02)' }}
                    data-testid={`safety-check-${key}`}>
                    {val ? <CheckCircle className="w-4 h-4" style={{ color: '#00FF94' }} />
                      : <XCircle className="w-4 h-4" style={{ color: '#FF2E2E' }} />}
                    <span className="text-xs text-white/60">{label}</span>
                  </div>
                );
              })}
            </div>
            {results.checks?.ip_address && (
              <p className="text-xs text-white/30 mono mt-3">IP: {results.checks.ip_address}</p>
            )}
            {results.checks?.ssl_expiry && (
              <p className="text-xs text-white/30 mono">SSL Expires: {results.checks.ssl_expiry}</p>
            )}
          </div>

          {/* Threats & Safe Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.safe_indicators?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(0,255,148,0.15)' }}>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" style={{ color: '#00FF94' }} />
                  Safe Indicators
                </h3>
                <ul className="space-y-1.5">
                  {results.safe_indicators.map((s, i) => (
                    <li key={i} className="text-xs text-white/50 flex items-start gap-2">
                      <span className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00FF94' }} />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {results.threats?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(255,46,46,0.15)' }}>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" style={{ color: '#FF2E2E' }} />
                  Threats Detected
                </h3>
                <ul className="space-y-1.5">
                  {results.threats.map((t, i) => (
                    <li key={i} className="text-xs text-white/50 flex items-start gap-2">
                      <span className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FF2E2E' }} />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
