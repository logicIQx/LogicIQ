import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Skull, Search, AlertTriangle, CheckCircle, Shield, Eye,
  Globe, Mail, User, Link2, Info, AlertCircle,
  Database, Zap
} from 'lucide-react';
import { toast } from 'sonner';

const ThreatBadge = ({ level }) => {
  const configs = {
    low: { color: '#00FF94', bg: 'rgba(0,255,148,0.1)', text: 'Low Risk' },
    medium: { color: '#FFB800', bg: 'rgba(255,184,0,0.1)', text: 'Medium Risk' },
    high: { color: '#FF6B00', bg: 'rgba(255,107,0,0.1)', text: 'High Risk' },
    critical: { color: '#FF2E2E', bg: 'rgba(255,46,46,0.1)', text: 'Critical' },
  };
  
  const config = configs[level] || configs.medium;
  
  return (
    <span className="px-3 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-2"
      style={{ background: config.bg, color: config.color, border: `1px solid ${config.color}30` }}>
      <AlertTriangle className="w-4 h-4" />
      {config.text}
    </span>
  );
};

const TipCard = ({ tip }) => {
  const priorityColors = {
    critical: '#FF2E2E',
    high: '#FF6B00',
    medium: '#FFB800',
  };
  
  return (
    <div className="p-4 rounded-xl" 
      style={{ background: 'rgba(0,240,255,0.03)', border: '1px solid rgba(0,240,255,0.08)' }}>
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: `${priorityColors[tip.priority] || '#00F0FF'}15` }}>
          <Zap className="w-4 h-4" style={{ color: priorityColors[tip.priority] || '#00F0FF' }} />
        </div>
        <div>
          <p className="text-xs text-white/40 uppercase tracking-wider mb-1">{tip.category}</p>
          <p className="text-sm text-white/80">{tip.tip}</p>
        </div>
      </div>
    </div>
  );
};

const BreachCard = ({ breach }) => (
  <div className="flex items-center justify-between p-4 rounded-xl"
    style={{ background: 'rgba(255,46,46,0.03)', border: '1px solid rgba(255,46,46,0.08)' }}>
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center"
        style={{ background: 'rgba(255,46,46,0.1)' }}>
        <Database className="w-5 h-5" style={{ color: '#FF2E2E' }} />
      </div>
      <div>
        <p className="font-medium">{breach.entity}</p>
        <p className="text-xs text-white/40">{breach.data_exposed}</p>
      </div>
    </div>
    <div className="text-right">
      <p className="text-sm font-bold" style={{ color: '#FF2E2E' }}>{breach.records}</p>
      <p className="text-xs text-white/30">{breach.date}</p>
    </div>
  </div>
);

const ForumCard = ({ forum }) => {
  const riskColors = {
    critical: '#FF2E2E',
    high: '#FF6B00',
    'medium-high': '#FFB800',
    medium: '#00F0FF',
  };
  
  return (
    <div className="p-4 rounded-xl" 
      style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
      <div className="flex items-start justify-between mb-2">
        <p className="font-medium">{forum.name}</p>
        <span className="text-xs px-2 py-0.5 rounded-full capitalize"
          style={{ background: `${riskColors[forum.risk] || '#FFB800'}15`, color: riskColors[forum.risk] || '#FFB800' }}>
          {forum.risk}
        </span>
      </div>
      <p className="text-xs text-white/40 mb-2">{forum.type}</p>
      <p className="text-xs text-white/60">{forum.known_for}</p>
    </div>
  );
};

export default function DarkWebDashboard() {
  const { authAxios } = useAuth();
  const [activeTab, setActiveTab] = useState('scanner');
  const [query, setQuery] = useState('');
  const [checkType, setCheckType] = useState('url');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Dashboard data
  const [tips, setTips] = useState([]);
  const [breaches, setBreaches] = useState([]);
  const [forums, setForums] = useState([]);
  const [stats, setStats] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [tipsRes, breachesRes, forumsRes, statsRes] = await Promise.all([
          authAxios('get', '/darkweb/tips'),
          authAxios('get', '/darkweb/recent-breaches'),
          authAxios('get', '/darkweb/suspicious-forums'),
          authAxios('get', '/darkweb/stats'),
        ]);
        setTips(tipsRes.data.tips || []);
        setBreaches(breachesRes.data.breaches || []);
        setForums(forumsRes.data.forums || []);
        setStats(statsRes.data);
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      }
      setDashboardLoading(false);
    };
    fetchDashboardData();
  }, [authAxios]);

  const handleScan = async () => {
    if (!query.trim()) {
      toast.error('Enter a query to scan');
      return;
    }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/darkweb-check', { 
        query: query.trim(), 
        check_type: checkType 
      }, 60000);
      setResults(res.data.results);
      toast.success('Scan complete');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Scan failed');
    }
    setLoading(false);
  };

  const checkTypeIcons = {
    url: Globe,
    email: Mail,
    username: User,
    domain: Link2,
  };

  return (
    <div className="space-y-6" data-testid="darkweb-dashboard-page">
      {/* Header */}
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(255,46,46,0.1)', border: '1px solid rgba(255,46,46,0.2)' }}>
            <Skull className="w-5 h-5" style={{ color: '#FF2E2E' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Dark Web Intelligence</h1>
            <p className="text-xs text-white/40">Heuristic scam checks and safety tips. This is not a live dark-web crawl.</p>
          </div>
        </div>
      </div>

      {/* Tips Banner */}
      <div className="glass-card p-4 animate-fade-in" style={{ borderColor: 'rgba(0,240,255,0.15)' }}>
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4" style={{ color: '#00F0FF' }} />
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#00F0FF' }}>Security Tips</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {tips.slice(0, 3).map((tip, i) => (
            <TipCard key={i} tip={tip} />
          ))}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-fade-in-delay-1">
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <Eye className="w-4 h-4" style={{ color: '#FF2E2E' }} />
            <span className="text-xs text-white/40">Your Scans</span>
          </div>
          <p className="text-2xl font-bold">{dashboardLoading ? '-' : stats?.total_scans || 0}</p>
        </div>
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="w-4 h-4" style={{ color: '#FFB800' }} />
            <span className="text-xs text-white/40">Known Forums</span>
          </div>
          <p className="text-2xl font-bold">{dashboardLoading ? '-' : stats?.known_forums || 0}</p>
        </div>
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <Database className="w-4 h-4" style={{ color: '#FF6B00' }} />
            <span className="text-xs text-white/40">Breach Feed</span>
          </div>
          <p className="text-2xl font-bold">{dashboardLoading ? '-' : stats?.recent_breaches || 0}</p>
        </div>
        <div className="glass-card p-4">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="w-4 h-4" style={{ color: '#00F0FF' }} />
            <span className="text-xs text-white/40">Tips Available</span>
          </div>
          <p className="text-2xl font-bold">{dashboardLoading ? '-' : stats?.tips_count || 0}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/5 pb-2 animate-fade-in-delay-1">
        {[
          { id: 'scanner', label: 'Threat Scanner', icon: Search },
          { id: 'breaches', label: 'Recent Breaches', icon: Database },
          { id: 'forums', label: 'Suspicious Forums', icon: AlertCircle },
          { id: 'tips', label: 'All Tips', icon: Info },
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-all ${
                activeTab === tab.id 
                  ? 'bg-white/5 text-white' 
                  : 'text-white/40 hover:text-white/60 hover:bg-white/[0.02]'
              }`}
              data-testid={`tab-${tab.id}`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'scanner' && (
        <div className="space-y-6 animate-fade-in">
          {/* Scanner Input */}
          <div className="glass-card-static p-6" data-testid="darkweb-scanner-card">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div className="md:col-span-3">
                <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Query</label>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="glass-input w-full"
                  placeholder={
                    checkType === 'url' ? 'Enter URL to check for scams...' :
                    checkType === 'email' ? 'Enter email address...' :
                    checkType === 'username' ? 'Enter username to search...' :
                    'Enter domain to analyze...'
                  }
                  onKeyDown={(e) => e.key === 'Enter' && handleScan()}
                  data-testid="darkweb-query-input"
                />
              </div>
              <div>
                <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Check Type</label>
                <select
                  value={checkType}
                  onChange={(e) => setCheckType(e.target.value)}
                  className="glass-input w-full"
                  data-testid="darkweb-type-select"
                >
                  <option value="url">URL / Website</option>
                  <option value="email">Email Address</option>
                  <option value="username">Username</option>
                  <option value="domain">Domain</option>
                </select>
              </div>
            </div>
            
            {/* Quick Check Type Buttons */}
            <div className="flex flex-wrap gap-2 mb-4">
              {Object.entries(checkTypeIcons).map(([type, Icon]) => (
                <button
                  key={type}
                  onClick={() => setCheckType(type)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all ${
                    checkType === type 
                      ? 'bg-white/10 text-white' 
                      : 'bg-white/[0.02] text-white/40 hover:text-white/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </button>
              ))}
            </div>

            <button onClick={handleScan} disabled={loading} className="btn-primary w-full md:w-auto" data-testid="darkweb-scan-btn">
              {loading ? <><div className="spinner" /> Analyzing...</> : <><Shield className="w-4 h-4" /> Run Threat Analysis</>}
            </button>
          </div>

          {/* Scan Results */}
          {results && (
            <div className="space-y-4 animate-fade-in" data-testid="darkweb-results">
              {/* Threat Overview */}
              <div className="glass-card-static p-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
                  <div>
                    <p className="text-xs text-white/40 uppercase tracking-wider mb-1">Query Analyzed</p>
                    <p className="font-mono text-sm break-all">{results.query}</p>
                  </div>
                  <ThreatBadge level={results.threat_level} />
                </div>

                {/* Threat Score Bar */}
                <div className="mb-6">
                  <div className="flex justify-between mb-2">
                    <span className="text-xs text-white/40">Threat Score</span>
                    <span className="text-sm font-bold mono" style={{ 
                      color: results.threat_score < 25 ? '#00FF94' :
                             results.threat_score < 50 ? '#FFB800' :
                             results.threat_score < 75 ? '#FF6B00' : '#FF2E2E'
                    }}>
                      {results.threat_score}/100
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.05)' }}>
                    <div 
                      className="h-full rounded-full transition-all duration-1000" 
                      style={{ 
                        width: `${results.threat_score}%`,
                        background: results.threat_score < 25 ? '#00FF94' :
                                   results.threat_score < 50 ? '#FFB800' :
                                   results.threat_score < 75 ? '#FF6B00' : '#FF2E2E'
                      }}
                    />
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-3 rounded-xl text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <p className="text-xs text-white/40 mb-1">SSL Status</p>
                    <p className="font-semibold" style={{ color: results.has_ssl ? '#00FF94' : '#FF2E2E' }}>
                      {results.has_ssl ? 'Secure' : 'Insecure'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <p className="text-xs text-white/40 mb-1">Accessible</p>
                    <p className="font-semibold" style={{ color: results.site_accessible ? '#00FF94' : '#FFB800' }}>
                      {results.site_accessible ? 'Yes' : 'No'}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <p className="text-xs text-white/40 mb-1">Scam Indicators</p>
                    <p className="font-semibold" style={{ color: results.scam_indicators?.length > 0 ? '#FF2E2E' : '#00FF94' }}>
                      {results.scam_indicators?.length || 0}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <p className="text-xs text-white/40 mb-1">Safe Indicators</p>
                    <p className="font-semibold" style={{ color: '#00FF94' }}>
                      {results.legitimate_indicators?.length || 0}
                    </p>
                  </div>
                </div>
              </div>

              {/* Scam & Legitimate Indicators */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.scam_indicators?.length > 0 && (
                  <div className="glass-card-static p-5" style={{ borderColor: 'rgba(255,46,46,0.2)' }}>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#FF2E2E' }}>
                      <AlertTriangle className="w-4 h-4" /> Scam Indicators
                    </h4>
                    <ul className="space-y-2">
                      {results.scam_indicators.map((indicator, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                          <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FF2E2E' }} />
                          {indicator}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {results.legitimate_indicators?.length > 0 && (
                  <div className="glass-card-static p-5" style={{ borderColor: 'rgba(0,255,148,0.2)' }}>
                    <h4 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#00FF94' }}>
                      <CheckCircle className="w-4 h-4" /> Legitimate Indicators
                    </h4>
                    <ul className="space-y-2">
                      {results.legitimate_indicators.map((indicator, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                          <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00FF94' }} />
                          {indicator}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* AI Analysis */}
              {results.ai_analysis && (
                <div className="glass-card-static p-6">
                  <h4 className="text-sm font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>AI Threat Intelligence</h4>
                  
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                    <div className="p-4 rounded-xl" style={{ background: 'rgba(0,240,255,0.05)' }}>
                      <p className="text-xs text-white/40 mb-1">Assessment</p>
                      <p className="font-semibold capitalize" style={{ 
                        color: results.ai_analysis.threat_assessment === 'safe' ? '#00FF94' :
                               results.ai_analysis.threat_assessment === 'suspicious' ? '#FFB800' : '#FF2E2E'
                      }}>
                        {results.ai_analysis.threat_assessment || 'Unknown'}
                      </p>
                    </div>
                    <div className="p-4 rounded-xl" style={{ background: 'rgba(0,240,255,0.05)' }}>
                      <p className="text-xs text-white/40 mb-1">Confidence</p>
                      <p className="font-semibold">{results.ai_analysis.confidence || 0}%</p>
                    </div>
                    {results.ai_analysis.threat_categories?.length > 0 && (
                      <div className="p-4 rounded-xl md:col-span-1" style={{ background: 'rgba(0,240,255,0.05)' }}>
                        <p className="text-xs text-white/40 mb-1">Categories</p>
                        <p className="text-sm">{results.ai_analysis.threat_categories.join(', ')}</p>
                      </div>
                    )}
                  </div>

                  {results.ai_analysis.protection_steps?.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs text-white/40 uppercase tracking-wider mb-3">Protection Steps</p>
                      <div className="space-y-2">
                        {results.ai_analysis.protection_steps.map((step, i) => (
                          <div key={i} className="flex items-start gap-3 p-3 rounded-xl"
                            style={{ background: 'rgba(0,255,148,0.03)' }}>
                            <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold"
                              style={{ background: 'rgba(0,255,148,0.15)', color: '#00FF94' }}>
                              {i + 1}
                            </div>
                            <p className="text-sm text-white/70">{step}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {results.ai_analysis.resources_to_check?.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs text-white/40 uppercase tracking-wider mb-2">Resources to Check</p>
                      <div className="flex flex-wrap gap-2">
                        {results.ai_analysis.resources_to_check.map((resource, i) => (
                          <span key={i} className="px-3 py-1 rounded-full text-xs"
                            style={{ background: 'rgba(0,240,255,0.1)', border: '1px solid rgba(0,240,255,0.2)', color: '#00F0FF' }}>
                            {resource}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {results.ai_analysis.summary && (
                    <div className="pt-4 border-t border-white/5">
                      <p className="text-sm text-white/60 leading-relaxed">{results.ai_analysis.summary}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Related Threats */}
              {results.related_threats?.length > 0 && (
                <div className="glass-card-static p-5">
                  <h4 className="text-sm font-semibold mb-3" style={{ fontFamily: 'Plus Jakarta Sans' }}>Related Known Threats</h4>
                  <div className="space-y-2">
                    {results.related_threats.map((threat, i) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-xl"
                        style={{ background: 'rgba(255,255,255,0.02)' }}>
                        <div>
                          <p className="font-medium text-sm">{threat.name}</p>
                          <p className="text-xs text-white/40">{threat.known_for}</p>
                        </div>
                        <span className="text-xs px-2 py-1 rounded-full capitalize"
                          style={{ 
                            background: threat.risk === 'critical' ? 'rgba(255,46,46,0.1)' : 'rgba(255,107,0,0.1)',
                            color: threat.risk === 'critical' ? '#FF2E2E' : '#FF6B00'
                          }}>
                          {threat.risk}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Breaches Tab */}
      {activeTab === 'breaches' && (
        <div className="space-y-4 animate-fade-in">
          <div className="glass-card-static p-5">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Breach Feed</h4>
              <span className="text-xs px-2 py-1 rounded-full" style={{ background: 'rgba(255,46,46,0.1)', color: '#FF2E2E' }}>
                {breaches.length} items
              </span>
            </div>
            {breaches.length === 0 ? (
              <p className="text-sm text-white/50">
                Logic.IQ does not currently ingest a live breach feed. Check HaveIBeenPwned.com to see whether an email address appears in known breaches.
              </p>
            ) : (
              <div className="space-y-3">
                {breaches.map((breach, i) => (
                  <BreachCard key={i} breach={breach} />
                ))}
              </div>
            )}
          </div>
          
          <div className="glass-card p-4" style={{ borderColor: 'rgba(255,184,0,0.15)' }}>
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#FFB800' }} />
              <div>
                <p className="text-sm font-medium mb-1">Protect Yourself</p>
                <p className="text-xs text-white/60">Check if your email was in any breach at <a href="https://haveibeenpwned.com" target="_blank" rel="noopener noreferrer" className="underline" style={{ color: '#00F0FF' }}>HaveIBeenPwned.com</a></p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Forums Tab */}
      {activeTab === 'forums' && (
        <div className="space-y-4 animate-fade-in">
          <div className="glass-card-static p-5">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Clearweb Sites That Should Be Dark</h4>
              <span className="text-xs px-2 py-1 rounded-full" style={{ background: 'rgba(255,107,0,0.1)', color: '#FF6B00' }}>
                {forums.length} forums tracked
              </span>
            </div>
            <p className="text-xs text-white/40 mb-4">
              These are clearweb sites known for illegal activities, data trading, and cybercrime. Avoid interaction.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {forums.map((forum, i) => (
                <ForumCard key={i} forum={forum} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* All Tips Tab */}
      {activeTab === 'tips' && (
        <div className="space-y-4 animate-fade-in">
          <div className="glass-card-static p-5">
            <h4 className="text-sm font-semibold mb-4" style={{ fontFamily: 'Plus Jakarta Sans' }}>Security Best Practices</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {tips.map((tip, i) => (
                <TipCard key={i} tip={tip} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
