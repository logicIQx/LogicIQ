import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Building2, Search, CheckCircle, XCircle, ExternalLink, Shield, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

const directoryColors = {
  Alibaba: '#FF6A00',
  DHgate: '#FF4444',
  'Made-in-China': '#E53935',
  'Global Sources': '#1976D2',
  ThomasNet: '#2E7D32',
};

const TrustScore = ({ score }) => {
  const getColor = (score) => {
    if (score >= 80) return '#00FF94';
    if (score >= 60) return '#00F0FF';
    if (score >= 40) return '#FFB800';
    return '#FF2E2E';
  };
  
  const color = getColor(score);
  
  return (
    <div className="relative w-20 h-20">
      <svg className="w-full h-full transform -rotate-90">
        <circle cx="40" cy="40" r="35" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="6" />
        <circle cx="40" cy="40" r="35" fill="none" stroke={color} strokeWidth="6"
          strokeDasharray={220} strokeDashoffset={220 - (score / 100) * 220}
          strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease' }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-lg font-bold mono" style={{ color }}>{Math.round(score)}</span>
      </div>
    </div>
  );
};

const VerdictBadge = ({ verdict }) => {
  const configs = {
    recommended: { color: '#00FF94', bg: 'rgba(0,255,148,0.1)', text: 'Recommended' },
    proceed_with_caution: { color: '#FFB800', bg: 'rgba(255,184,0,0.1)', text: 'Proceed with Caution' },
    avoid: { color: '#FF2E2E', bg: 'rgba(255,46,46,0.1)', text: 'Avoid' },
  };
  
  const config = configs[verdict] || configs.proceed_with_caution;
  
  return (
    <span className="px-3 py-1.5 rounded-lg text-sm font-semibold"
      style={{ background: config.bg, color: config.color, border: `1px solid ${config.color}30` }}>
      {config.text}
    </span>
  );
};

export default function SupplierDirectory() {
  const { authAxios } = useAuth();
  const [supplierName, setSupplierName] = useState('');
  const [platform, setPlatform] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleScan = async () => {
    if (!supplierName.trim()) {
      toast.error('Enter a supplier name');
      return;
    }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/supplier-directory', { 
        supplier_name: supplierName.trim(), 
        platform: platform || null 
      }, 60000);
      setResults(res.data.results);
      toast.success(`Scanned ${res.data.results.directories_checked?.length || 0} directories`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Scan failed');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="supplier-directory-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(112,0,255,0.1)', border: '1px solid rgba(112,0,255,0.2)' }}>
            <Building2 className="w-5 h-5" style={{ color: '#7000FF' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Supplier Directory Scanner</h1>
            <p className="text-xs text-white/40">Verify suppliers across major B2B directories</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="supplier-input-card">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="md:col-span-2">
            <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Supplier Name</label>
            <input
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              className="glass-input w-full"
              placeholder="e.g., Shenzhen Electronics Co."
              onKeyDown={(e) => e.key === 'Enter' && handleScan()}
              data-testid="supplier-name-input"
            />
          </div>
          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Platform (Optional)</label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="glass-input w-full"
              data-testid="supplier-platform-select"
            >
              <option value="">All Platforms</option>
              <option value="alibaba">Alibaba</option>
              <option value="dhgate">DHgate</option>
              <option value="made_in_china">Made-in-China</option>
              <option value="global_sources">Global Sources</option>
              <option value="thomasnet">ThomasNet</option>
            </select>
          </div>
        </div>
        <button onClick={handleScan} disabled={loading} className="btn-primary w-full md:w-auto" data-testid="supplier-scan-btn">
          {loading ? <><div className="spinner" /> Scanning...</> : <><Search className="w-4 h-4" /> Scan Directories</>}
        </button>
      </div>

      {results && (
        <div className="space-y-4 animate-fade-in" data-testid="supplier-results">
          {/* Overview Card */}
          <div className="glass-card-static p-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                {results.trust_analysis?.overall_trust && (
                  <TrustScore score={results.trust_analysis.overall_trust} />
                )}
                <div>
                  <h3 className="font-semibold mb-1">{results.supplier}</h3>
                  <p className="text-sm text-white/40">
                    Found on <span style={{ color: '#00F0FF' }}>{results.found_on?.length || 0}</span> of {results.directories_checked?.length || 0} directories
                  </p>
                  {results.trust_analysis?.verified_on > 0 && (
                    <p className="text-xs mt-1 flex items-center gap-1" style={{ color: '#00FF94' }}>
                      <CheckCircle className="w-3 h-3" />
                      Verified on {results.trust_analysis.verified_on} platform(s)
                    </p>
                  )}
                </div>
              </div>
              {results.ai_assessment?.verdict && (
                <VerdictBadge verdict={results.ai_assessment.verdict} />
              )}
            </div>
          </div>

          {/* Directory Results */}
          <div className="glass-card-static p-5">
            <h4 className="text-sm font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>Directory Presence</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {results.directories_checked?.map((dir, i) => (
                <div key={i} className={`flex items-center justify-between p-4 rounded-xl ${dir.found ? '' : 'opacity-50'}`}
                  style={{ background: 'rgba(255,255,255,0.02)' }} data-testid={`directory-${dir.directory}`}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center"
                      style={{ background: `${directoryColors[dir.directory] || '#00F0FF'}15` }}>
                      <Building2 className="w-4 h-4" style={{ color: directoryColors[dir.directory] || '#00F0FF' }} />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{dir.directory}</p>
                      {dir.details?.verified_badge && (
                        <p className="text-xs flex items-center gap-1" style={{ color: '#00FF94' }}>
                          <Shield className="w-3 h-3" /> Verified
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {dir.found ? (
                      <>
                        <CheckCircle className="w-4 h-4" style={{ color: '#00FF94' }} />
                        <a href={dir.search_url} target="_blank" rel="noopener noreferrer"
                          className="text-white/30 hover:text-white/60">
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

          {/* AI Assessment */}
          {results.ai_assessment && (
            <div className="glass-card-static p-6">
              <h4 className="text-sm font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>AI Legitimacy Assessment</h4>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="p-4 rounded-xl text-center" style={{ background: 'rgba(0,240,255,0.05)' }}>
                  <p className="text-2xl font-bold" style={{ color: '#00F0FF' }}>{results.ai_assessment.legitimacy_score || 0}</p>
                  <p className="text-xs text-white/40">Legitimacy Score</p>
                </div>
                <div className="p-4 rounded-xl text-center" style={{ 
                  background: results.ai_assessment.risk_level === 'low' ? 'rgba(0,255,148,0.05)' :
                             results.ai_assessment.risk_level === 'medium' ? 'rgba(255,184,0,0.05)' :
                             'rgba(255,46,46,0.05)'
                }}>
                  <p className="text-lg font-bold capitalize" style={{ 
                    color: results.ai_assessment.risk_level === 'low' ? '#00FF94' :
                           results.ai_assessment.risk_level === 'medium' ? '#FFB800' : '#FF2E2E'
                  }}>
                    {results.ai_assessment.risk_level || 'Unknown'}
                  </p>
                  <p className="text-xs text-white/40">Risk Level</p>
                </div>
              </div>

              {/* Red Flags & Positive Signals */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                {results.ai_assessment.red_flags?.length > 0 && (
                  <div className="p-4 rounded-xl" style={{ background: 'rgba(255,46,46,0.05)', border: '1px solid rgba(255,46,46,0.1)' }}>
                    <h5 className="text-sm font-semibold mb-2 flex items-center gap-2" style={{ color: '#FF2E2E' }}>
                      <AlertTriangle className="w-4 h-4" /> Red Flags
                    </h5>
                    <ul className="space-y-1">
                      {results.ai_assessment.red_flags.map((flag, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                          <span className="w-1 h-1 rounded-full mt-2 flex-shrink-0" style={{ background: '#FF2E2E' }} />
                          {flag}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {results.ai_assessment.positive_signals?.length > 0 && (
                  <div className="p-4 rounded-xl" style={{ background: 'rgba(0,255,148,0.05)', border: '1px solid rgba(0,255,148,0.1)' }}>
                    <h5 className="text-sm font-semibold mb-2 flex items-center gap-2" style={{ color: '#00FF94' }}>
                      <CheckCircle className="w-4 h-4" /> Positive Signals
                    </h5>
                    <ul className="space-y-1">
                      {results.ai_assessment.positive_signals.map((signal, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                          <span className="w-1 h-1 rounded-full mt-2 flex-shrink-0" style={{ background: '#00FF94' }} />
                          {signal}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Verification & Payment Tips */}
              {results.ai_assessment.verification_steps?.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Verification Steps</p>
                  <ul className="space-y-2">
                    {results.ai_assessment.verification_steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                        <span className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold"
                          style={{ background: 'rgba(0,240,255,0.1)', color: '#00F0FF' }}>
                          {i + 1}
                        </span>
                        {step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.ai_assessment.payment_recommendations?.length > 0 && (
                <div className="p-4 rounded-xl" style={{ background: 'rgba(255,184,0,0.05)', border: '1px solid rgba(255,184,0,0.1)' }}>
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Payment Recommendations</p>
                  <ul className="space-y-1">
                    {results.ai_assessment.payment_recommendations.map((rec, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                        <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FFB800' }} />
                        {rec}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.ai_assessment.summary && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <p className="text-sm text-white/60">{results.ai_assessment.summary}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
