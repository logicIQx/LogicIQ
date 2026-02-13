import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Globe, Search, CheckCircle, XCircle, Lock, Wifi } from 'lucide-react';
import { toast } from 'sonner';

export default function DomainChecker() {
  const { authAxios } = useAuth();
  const [input, setInput] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCheck = async () => {
    const domains = input.split(/[\n,]+/).map(d => d.trim()).filter(Boolean);
    if (!domains.length) { toast.error('Enter at least one domain'); return; }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/domain-check', { domains });
      setResults(res.data.results);
      toast.success(`Checked ${res.data.results.length} domain(s)`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Domain check failed');
    }
    setLoading(false);
  };

  const StatusIcon = ({ ok }) => ok
    ? <CheckCircle className="w-4 h-4" style={{ color: '#00FF94' }} />
    : <XCircle className="w-4 h-4" style={{ color: '#FF2E2E' }} />;

  return (
    <div className="space-y-6 max-w-4xl" data-testid="domain-checker-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.2)' }}>
            <Globe className="w-5 h-5" style={{ color: '#00F0FF' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Domain Checker</h1>
            <p className="text-xs text-white/40">Verify DNS, SSL, and HTTP for any domain</p>
          </div>
        </div>
      </div>

      {/* Input */}
      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="domain-input-card">
        <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">
          Enter domains (one per line or comma-separated, max 20)
        </label>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="glass-textarea mb-4"
          placeholder="google.com&#10;github.com&#10;example.com"
          rows={4}
          data-testid="domain-input-textarea"
        />
        <button
          onClick={handleCheck}
          disabled={loading}
          className="btn-primary"
          data-testid="domain-check-btn"
        >
          {loading ? <><div className="spinner" /> Scanning...</> : <><Search className="w-4 h-4" /> Check Domains</>}
        </button>
      </div>

      {/* Results */}
      {results && (
        <div className="space-y-3 animate-fade-in" data-testid="domain-results">
          <h2 className="text-base font-semibold" style={{ fontFamily: 'Plus Jakarta Sans' }}>
            Results ({results.length})
          </h2>
          {results.map((r, i) => (
            <div key={i} className="glass-card p-5" data-testid={`domain-result-${i}`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-semibold mono">{r.domain}</h3>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  r.status === 'active' ? 'badge-low' : 'badge-high'
                }`}>
                  {r.status}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <Wifi className="w-4 h-4 text-white/30" />
                  <span className="text-white/50">DNS</span>
                  <StatusIcon ok={r.dns} />
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Lock className="w-4 h-4 text-white/30" />
                  <span className="text-white/50">SSL</span>
                  <StatusIcon ok={r.ssl} />
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Globe className="w-4 h-4 text-white/30" />
                  <span className="text-white/50">HTTP</span>
                  <StatusIcon ok={r.http} />
                </div>
              </div>
              {r.details?.ip && (
                <p className="text-xs text-white/30 mt-3 mono">IP: {r.details.ip}</p>
              )}
              {r.details?.ssl_expiry && (
                <p className="text-xs text-white/30 mono">SSL Expires: {r.details.ssl_expiry}</p>
              )}
              {r.details?.http_status && (
                <p className="text-xs text-white/30 mono">HTTP Status: {r.details.http_status}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
