import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Mail, Search, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

export default function EmailVerifier() {
  const { authAxios } = useAuth();
  const [input, setInput] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    const emails = input.split(/[\n,]+/).map(e => e.trim()).filter(Boolean);
    if (!emails.length) { toast.error('Enter at least one email'); return; }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/email-verify', { emails });
      setResults(res.data.results);
      toast.success(`Verified ${res.data.results.length} email(s)`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Verification failed');
    }
    setLoading(false);
  };

  const getRiskBadge = (risk) => {
    const map = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high' };
    return map[risk] || 'badge-medium';
  };

  const getRiskIcon = (risk) => {
    if (risk === 'low') return <CheckCircle className="w-4 h-4" style={{ color: '#00FF94' }} />;
    if (risk === 'medium') return <AlertTriangle className="w-4 h-4" style={{ color: '#FFB800' }} />;
    return <XCircle className="w-4 h-4" style={{ color: '#FF2E2E' }} />;
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="email-verifier-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(112,0,255,0.1)', border: '1px solid rgba(112,0,255,0.2)' }}>
            <Mail className="w-5 h-5" style={{ color: '#7000FF' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Email Verifier</h1>
            <p className="text-xs text-white/40">Validate format, MX records, and detect disposable emails</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="email-input-card">
        <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">
          Enter emails (one per line or comma-separated, max 50)
        </label>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="glass-textarea mb-4"
          placeholder="john@example.com&#10;jane@gmail.com&#10;test@tempmail.com"
          rows={4}
          data-testid="email-input-textarea"
        />
        <button onClick={handleVerify} disabled={loading} className="btn-primary" data-testid="email-verify-btn">
          {loading ? <><div className="spinner" /> Verifying...</> : <><Search className="w-4 h-4" /> Verify Emails</>}
        </button>
      </div>

      {results && (
        <div className="space-y-3 animate-fade-in" data-testid="email-results">
          <h2 className="text-base font-semibold" style={{ fontFamily: 'Plus Jakarta Sans' }}>
            Results ({results.length})
          </h2>
          {results.map((r, i) => (
            <div key={i} className="glass-card p-5" data-testid={`email-result-${i}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  {getRiskIcon(r.risk)}
                  <h3 className="text-sm font-medium mono">{r.email}</h3>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${getRiskBadge(r.risk)}`}>
                  {r.risk} risk
                </span>
              </div>

              {/* Score bar */}
              <div className="mb-3">
                <div className="flex items-center justify-between text-xs text-white/40 mb-1">
                  <span>Validity Score</span>
                  <span className="mono">{r.score}/100</span>
                </div>
                <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.05)' }}>
                  <div className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${r.score}%`,
                      background: r.score >= 80 ? '#00FF94' : r.score >= 50 ? '#FFB800' : '#FF2E2E'
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${r.valid_format ? 'bg-[#00FF94]' : 'bg-[#FF2E2E]'}`} />
                  <span className="text-white/50">Format</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${r.mx_records ? 'bg-[#00FF94]' : 'bg-[#FF2E2E]'}`} />
                  <span className="text-white/50">MX Records</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${!r.disposable ? 'bg-[#00FF94]' : 'bg-[#FF2E2E]'}`} />
                  <span className="text-white/50">{r.disposable ? 'Disposable' : 'Not Disposable'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${r.free_provider ? 'bg-[#FFB800]' : 'bg-[#00F0FF]'}`} />
                  <span className="text-white/50">{r.free_provider ? 'Free Provider' : 'Custom Domain'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
