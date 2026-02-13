import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Wallet, Search, AlertTriangle, CheckCircle, ExternalLink, Copy } from 'lucide-react';
import { toast } from 'sonner';

const chainColors = {
  bitcoin: '#F7931A',
  ethereum: '#627EEA',
  solana: '#9945FF',
  litecoin: '#BFBBBB',
  tron: '#FF0013',
  ripple: '#23292F',
  dogecoin: '#C2A633',
};

const chainLabels = {
  bitcoin: 'Bitcoin (BTC)',
  ethereum: 'Ethereum (ETH)',
  solana: 'Solana (SOL)',
  litecoin: 'Litecoin (LTC)',
  tron: 'TRON (TRX)',
  ripple: 'Ripple (XRP)',
  dogecoin: 'Dogecoin (DOGE)',
};

const RiskGauge = ({ score, level }) => {
  const colors = {
    low: '#00FF94',
    medium: '#FFB800',
    high: '#FF6B00',
    critical: '#FF2E2E',
  };
  const color = colors[level] || colors.medium;
  
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-24 h-24">
        <svg className="w-full h-full transform -rotate-90">
          <circle cx="48" cy="48" r="40" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
          <circle cx="48" cy="48" r="40" fill="none" stroke={color} strokeWidth="8"
            strokeDasharray={251.2} strokeDashoffset={251.2 - (score / 100) * 251.2}
            strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease' }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center flex-col">
          <span className="text-xl font-bold mono">{score}</span>
          <span className="text-[10px] uppercase tracking-wider" style={{ color }}>{level}</span>
        </div>
      </div>
    </div>
  );
};

export default function CryptoChecker() {
  const { authAxios } = useAuth();
  const [address, setAddress] = useState('');
  const [chain, setChain] = useState('auto');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCheck = async () => {
    if (!address.trim()) {
      toast.error('Enter a crypto address');
      return;
    }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/crypto-check', { address: address.trim(), chain });
      setResults(res.data.results);
      toast.success('Address analyzed');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Analysis failed');
    }
    setLoading(false);
  };

  const copyAddress = () => {
    navigator.clipboard.writeText(address);
    toast.success('Address copied');
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="crypto-checker-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(247,147,26,0.1)', border: '1px solid rgba(247,147,26,0.2)' }}>
            <Wallet className="w-5 h-5" style={{ color: '#F7931A' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Crypto Address Checker</h1>
            <p className="text-xs text-white/40">Verify wallet addresses and analyze risk with AI</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="crypto-input-card">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div className="md:col-span-3">
            <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Wallet Address</label>
            <div className="relative">
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="glass-input w-full pr-10"
                placeholder="Enter BTC, ETH, SOL, or other crypto address..."
                onKeyDown={(e) => e.key === 'Enter' && handleCheck()}
                data-testid="crypto-address-input"
              />
              {address && (
                <button onClick={copyAddress} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60">
                  <Copy className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Chain</label>
            <select
              value={chain}
              onChange={(e) => setChain(e.target.value)}
              className="glass-input w-full"
              data-testid="crypto-chain-select"
            >
              <option value="auto">Auto-detect</option>
              <option value="bitcoin">Bitcoin</option>
              <option value="ethereum">Ethereum</option>
              <option value="solana">Solana</option>
              <option value="litecoin">Litecoin</option>
              <option value="tron">TRON</option>
              <option value="ripple">Ripple</option>
            </select>
          </div>
        </div>
        <button onClick={handleCheck} disabled={loading} className="btn-primary w-full md:w-auto" data-testid="crypto-check-btn">
          {loading ? <><div className="spinner" /> Analyzing...</> : <><Search className="w-4 h-4" /> Analyze Address</>}
        </button>
      </div>

      {results && (
        <div className="space-y-4 animate-fade-in" data-testid="crypto-results">
          {/* Address Info Card */}
          <div className="glass-card-static p-6">
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs px-2 py-1 rounded-full font-medium"
                    style={{ 
                      background: chainColors[results.chain] + '20',
                      color: chainColors[results.chain] || '#00F0FF',
                      border: `1px solid ${chainColors[results.chain] || '#00F0FF'}40`
                    }}>
                    {chainLabels[results.chain] || results.chain?.toUpperCase() || 'Unknown'}
                  </span>
                  {results.valid_format ? (
                    <span className="flex items-center gap-1 text-xs" style={{ color: '#00FF94' }}>
                      <CheckCircle className="w-3 h-3" /> Valid Format
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs" style={{ color: '#FF2E2E' }}>
                      <AlertTriangle className="w-3 h-3" /> Invalid Format
                    </span>
                  )}
                </div>
                <p className="text-sm text-white/60 mono break-all">{results.address}</p>
                {results.explorer_url && (
                  <a href={results.explorer_url} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs mt-2 hover:underline" style={{ color: '#00F0FF' }}
                    data-testid="crypto-explorer-link">
                    View on Explorer <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              {results.balance_formatted && (
                <div className="text-right">
                  <p className="text-xs text-white/40 uppercase tracking-wider mb-1">Balance</p>
                  <p className="text-xl font-bold mono" style={{ color: chainColors[results.chain] || '#00F0FF' }}>
                    {results.balance_formatted}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* AI Risk Analysis */}
          {results.ai_analysis && (
            <div className="glass-card-static p-6">
              <h3 className="text-sm font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>AI Risk Assessment</h3>
              <div className="flex flex-col md:flex-row items-center gap-6">
                <RiskGauge 
                  score={results.ai_analysis.risk_score || 0} 
                  level={results.ai_analysis.risk_level || 'unknown'} 
                />
                <div className="flex-1 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-white/40 mb-1">Wallet Type</p>
                      <p className="text-sm font-medium capitalize">{results.ai_analysis.wallet_type_guess || 'Unknown'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-white/40 mb-1">Risk Level</p>
                      <p className="text-sm font-medium capitalize" style={{
                        color: results.ai_analysis.risk_level === 'low' ? '#00FF94' :
                               results.ai_analysis.risk_level === 'medium' ? '#FFB800' :
                               results.ai_analysis.risk_level === 'high' ? '#FF6B00' : '#FF2E2E'
                      }}>
                        {results.ai_analysis.risk_level || 'Unknown'}
                      </p>
                    </div>
                  </div>
                  {results.ai_analysis.summary && (
                    <p className="text-sm text-white/60">{results.ai_analysis.summary}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Red Flags & Green Flags */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.ai_analysis?.red_flags?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(255,46,46,0.2)' }}>
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#FF2E2E' }}>
                  <AlertTriangle className="w-4 h-4" /> Red Flags
                </h4>
                <ul className="space-y-2">
                  {results.ai_analysis.red_flags.map((flag, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                      <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FF2E2E' }} />
                      {flag}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {results.ai_analysis?.green_flags?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(0,255,148,0.2)' }}>
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#00FF94' }}>
                  <CheckCircle className="w-4 h-4" /> Positive Indicators
                </h4>
                <ul className="space-y-2">
                  {results.ai_analysis.green_flags.map((flag, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                      <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00FF94' }} />
                      {flag}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Recommendations */}
          {results.ai_analysis?.recommendations?.length > 0 && (
            <div className="glass-card-static p-5">
              <h4 className="text-sm font-semibold mb-3" style={{ fontFamily: 'Plus Jakarta Sans' }}>Recommendations</h4>
              <ul className="space-y-2">
                {results.ai_analysis.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                    <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00F0FF' }} />
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
