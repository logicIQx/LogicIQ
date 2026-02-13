import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { History, Globe, Mail, FileSearch, Users, ShoppingCart, Shield, ChevronDown, Search } from 'lucide-react';
import { toast } from 'sonner';

const typeConfig = {
  domain_check: { label: 'Domain Check', icon: Globe, color: '#00F0FF' },
  email_verify: { label: 'Email Verify', icon: Mail, color: '#7000FF' },
  plagiarism_check: { label: 'Plagiarism Check', icon: FileSearch, color: '#00FF94' },
  social_scan: { label: 'Social Scan', icon: Users, color: '#FFB800' },
  ecommerce_scan: { label: 'Supplier Scan', icon: ShoppingCart, color: '#FF2E2E' },
  website_safety: { label: 'Safety Scan', icon: Shield, color: '#00F0FF' },
};

export default function ScanHistory() {
  const { authAxios } = useAuth();
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await authAxios('get', '/scans/history');
        setScans(res.data.scans || []);
      } catch {
        toast.error('Failed to load history');
      }
      setLoading(false);
    };
    fetchHistory();
  }, [authAxios]);

  const filtered = filter === 'all' ? scans : scans.filter(s => s.type === filter);

  const getSummary = (scan) => {
    const t = scan.type;
    if (t === 'domain_check') return `${scan.input?.length || 0} domain(s) checked`;
    if (t === 'email_verify') return `${scan.input?.length || 0} email(s) verified`;
    if (t === 'plagiarism_check') return `${scan.input?.word_count || 0} words analyzed`;
    if (t === 'social_scan') return `@${scan.input?.username || 'unknown'}`;
    if (t === 'ecommerce_scan') return scan.input?.url || 'URL scanned';
    if (t === 'website_safety') return scan.input?.url || 'URL scanned';
    return 'Scan completed';
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="scan-history-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.2)' }}>
            <History className="w-5 h-5" style={{ color: '#00F0FF' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Scan History</h1>
            <p className="text-xs text-white/40">All your past scans and results</p>
          </div>
        </div>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap gap-2 animate-fade-in-delay-1" data-testid="history-filters">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
            filter === 'all'
              ? 'text-black'
              : 'text-white/50 hover:text-white/80'
          }`}
          style={filter === 'all' ? { background: '#00F0FF' } : { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
          data-testid="filter-all"
        >
          All ({scans.length})
        </button>
        {Object.entries(typeConfig).map(([key, cfg]) => {
          const count = scans.filter(s => s.type === key).length;
          if (!count) return null;
          return (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                filter === key ? 'text-black' : 'text-white/50 hover:text-white/80'
              }`}
              style={filter === key ? { background: cfg.color } : { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}
              data-testid={`filter-${key}`}
            >
              {cfg.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Scan List */}
      <div className="space-y-2 animate-fade-in-delay-2" data-testid="history-list">
        {loading ? (
          <div className="glass-card-static p-10 text-center">
            <div className="spinner mx-auto mb-3" />
            <p className="text-sm text-white/40">Loading history...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card-static p-10 text-center">
            <Search className="w-8 h-8 text-white/20 mx-auto mb-3" />
            <p className="text-sm text-white/40">No scans found</p>
            <p className="text-xs text-white/20 mt-1">Start scanning to build your history</p>
          </div>
        ) : (
          filtered.map((scan) => {
            const cfg = typeConfig[scan.type] || { label: scan.type, icon: Globe, color: '#00F0FF' };
            const Icon = cfg.icon;
            const isExpanded = expanded === scan.id;

            return (
              <div key={scan.id} className="glass-card overflow-hidden" data-testid={`history-item-${scan.id}`}>
                <button
                  onClick={() => setExpanded(isExpanded ? null : scan.id)}
                  className="w-full flex items-center gap-4 p-4 text-left hover:bg-white/[0.02] transition-colors"
                  data-testid={`history-toggle-${scan.id}`}
                >
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${cfg.color}12`, border: `1px solid ${cfg.color}25` }}>
                    <Icon className="w-4 h-4" style={{ color: cfg.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{cfg.label}</p>
                    <p className="text-xs text-white/30 truncate">{getSummary(scan)}</p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs text-white/20 mono hidden sm:block">
                      {new Date(scan.created_at).toLocaleString()}
                    </span>
                    <ChevronDown className={`w-4 h-4 text-white/30 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 border-t border-white/5 pt-3">
                    <pre className="text-xs text-white/40 mono overflow-auto max-h-60 p-3 rounded-lg"
                      style={{ background: 'rgba(0,0,0,0.3)' }}>
                      {JSON.stringify(scan.results, null, 2)}
                    </pre>
                    <p className="text-xs text-white/20 mono mt-2">ID: {scan.id}</p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
