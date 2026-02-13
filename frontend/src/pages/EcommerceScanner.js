import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ShoppingCart, Search, CheckCircle, XCircle, AlertTriangle, Shield } from 'lucide-react';
import { toast } from 'sonner';

export default function EcommerceScanner() {
  const { authAxios } = useAuth();
  const [url, setUrl] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleScan = async () => {
    if (!url.trim()) { toast.error('Enter a URL'); return; }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/ecommerce-scan', { url: url.trim() });
      setResults(res.data.results);
      toast.success('Supplier analysis complete');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Scan failed');
    }
    setLoading(false);
  };

  const getScoreColor = (score) => {
    if (score >= 70) return '#00FF94';
    if (score >= 40) return '#FFB800';
    return '#FF2E2E';
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="ecommerce-scanner-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(255,46,46,0.1)', border: '1px solid rgba(255,46,46,0.2)' }}>
            <ShoppingCart className="w-5 h-5" style={{ color: '#FF2E2E' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>E-Commerce Supplier Scanner</h1>
            <p className="text-xs text-white/40">Assess supplier trust before making a purchase</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="ecommerce-input-card">
        <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Supplier URL</label>
        <div className="flex gap-3">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="glass-input flex-1"
            placeholder="https://example-shop.com"
            onKeyDown={(e) => e.key === 'Enter' && handleScan()}
            data-testid="ecommerce-url-input"
          />
          <button onClick={handleScan} disabled={loading} className="btn-primary flex-shrink-0" data-testid="ecommerce-scan-btn">
            {loading ? <><div className="spinner" /> Scanning...</> : <><Search className="w-4 h-4" /> Scan</>}
          </button>
        </div>
      </div>

      {results && (
        <div className="space-y-4 animate-fade-in" data-testid="ecommerce-results">
          {/* Trust Score */}
          <div className="glass-card-static p-8 text-center">
            <p className="text-xs text-white/40 uppercase tracking-wider mb-3">Trust Score</p>
            <div className="relative inline-flex items-center justify-center mb-4">
              <svg width="120" height="120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                <circle cx="60" cy="60" r="52" fill="none"
                  stroke={getScoreColor(results.trust_score)}
                  strokeWidth="8"
                  strokeDasharray={2 * Math.PI * 52}
                  strokeDashoffset={2 * Math.PI * 52 * (1 - results.trust_score / 100)}
                  strokeLinecap="round"
                  style={{ transform: 'rotate(-90deg)', transformOrigin: 'center', transition: 'stroke-dashoffset 1s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center flex-col">
                <span className="text-3xl font-bold" style={{ color: getScoreColor(results.trust_score) }}>
                  {results.trust_score}
                </span>
                <span className="text-xs text-white/30">/100</span>
              </div>
            </div>
            <p className="text-sm font-medium" style={{ color: getScoreColor(results.trust_score) }}>
              {results.trust_score >= 70 ? 'Trustworthy' : results.trust_score >= 40 ? 'Moderate Risk' : 'High Risk'}
            </p>
            <p className="text-xs text-white/30 mono mt-1">{results.domain}</p>
          </div>

          {/* Checks Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Object.entries(results.checks || {}).map(([key, val]) => (
              <div key={key} className="glass-card p-4 flex items-center gap-3" data-testid={`ecommerce-check-${key}`}>
                {val === true ? <CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#00FF94' }} />
                  : val === false ? <XCircle className="w-4 h-4 flex-shrink-0" style={{ color: '#FF2E2E' }} />
                  : <Shield className="w-4 h-4 flex-shrink-0 text-white/30" />}
                <span className="text-xs text-white/60 capitalize">{key.replace(/_/g, ' ')}</span>
              </div>
            ))}
          </div>

          {/* Flags */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.green_flags?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(0,255,148,0.15)' }}>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" style={{ color: '#00FF94' }} />
                  Trust Indicators
                </h3>
                <ul className="space-y-1.5">
                  {results.green_flags.map((f, i) => (
                    <li key={i} className="text-xs text-white/50 flex items-start gap-2">
                      <span className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00FF94' }} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {results.red_flags?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(255,46,46,0.15)' }}>
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" style={{ color: '#FF2E2E' }} />
                  Red Flags
                </h3>
                <ul className="space-y-1.5">
                  {results.red_flags.map((f, i) => (
                    <li key={i} className="text-xs text-white/50 flex items-start gap-2">
                      <span className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FF2E2E' }} />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Recommendation */}
          {results.recommendation && (
            <div className="glass-card-static p-5">
              <h3 className="text-sm font-semibold mb-2" style={{ fontFamily: 'Plus Jakarta Sans' }}>Recommendation</h3>
              <p className="text-sm text-white/50">{results.recommendation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
