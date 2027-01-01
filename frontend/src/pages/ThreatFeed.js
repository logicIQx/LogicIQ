import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Radio, AlertTriangle, Database, Shield, Lightbulb, 
  RefreshCw, Flag, Award, Trophy
} from 'lucide-react';
import { toast } from 'sonner';

const severityColors = {
  high: '#FF2E2E',
  medium: '#FFB800',
  low: '#00F0FF',
  info: '#7000FF',
};

const typeIcons = {
  breach: Database,
  scam_report: AlertTriangle,
  tip: Lightbulb,
};

const FeedItem = ({ item }) => {
  const Icon = typeIcons[item.type] || AlertTriangle;
  const color = severityColors[item.severity] || '#00F0FF';
  
  return (
    <div className="glass-card-static p-4 flex items-start gap-4">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="font-medium">{item.title}</p>
          <span className="text-xs px-2 py-0.5 rounded-full capitalize"
            style={{ background: `${color}15`, color }}>
            {item.severity}
          </span>
        </div>
        <p className="text-sm text-white/60 mb-2">{item.description}</p>
        <div className="flex items-center gap-3 text-xs text-white/40">
          <span>{item.date || 'Recent'}</span>
          <span className="capitalize">{item.source}</span>
        </div>
      </div>
    </div>
  );
};

const BadgeCard = ({ badge }) => (
  <div className="p-3 rounded-xl text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
    <span className="text-2xl">{badge.icon}</span>
    <p className="text-sm font-medium mt-1">{badge.name}</p>
    <p className="text-xs text-white/40">{badge.description}</p>
  </div>
);

export default function ThreatFeed() {
  const { authAxios } = useAuth();
  const [feed, setFeed] = useState([]);
  const [leaderboard, setLeaderboard] = useState(null);
  const [recentReports, setRecentReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('feed');
  
  // Report scam form
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportData, setReportData] = useState({ url: '', scam_type: 'phishing', description: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [feedRes, leaderboardRes, reportsRes] = await Promise.all([
        authAxios('get', '/threat-feed'),
        authAxios('get', '/leaderboard'),
        authAxios('get', '/reports/scam/recent')
      ]);
      setFeed(feedRes.data.feed);
      setLeaderboard(leaderboardRes.data);
      setRecentReports(reportsRes.data.reports);
    } catch (err) {
      console.error('Failed to fetch threat feed', err);
    }
    setLoading(false);
  }, [authAxios]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const refreshFeed = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
    toast.success('Feed updated');
  };

  const submitReport = async () => {
    if (!reportData.url.trim()) {
      toast.error('Enter a URL to report');
      return;
    }
    setSubmitting(true);
    try {
      await authAxios('post', '/reports/scam', reportData);
      toast.success('Thank you for reporting! Our team will review this.');
      setShowReportForm(false);
      setReportData({ url: '', scam_type: 'phishing', description: '' });
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to submit report');
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6" data-testid="threat-feed-page">
      {/* Header */}
      <div className="animate-fade-in">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center relative"
              style={{ background: 'rgba(255,46,46,0.1)', border: '1px solid rgba(255,46,46,0.2)' }}>
              <Radio className="w-5 h-5" style={{ color: '#FF2E2E' }} />
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full animate-pulse"
                style={{ background: '#FF2E2E' }} />
            </div>
            <div>
              <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Threat Feed</h1>
              <p className="text-xs text-white/40">Curated safety tips and community scam reports</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={refreshFeed}
              disabled={refreshing}
              className="p-2 rounded-lg text-white/40 hover:text-cyan-400 hover:bg-cyan-500/10 transition-all"
            >
              <RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setShowReportForm(true)}
              className="btn-primary text-sm px-4 py-2"
              data-testid="report-scam-btn"
            >
              <Flag className="w-4 h-4" /> Report Scam
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-white/5 pb-2 animate-fade-in-delay-1">
        {[
          { id: 'feed', label: 'Feed', icon: Radio },
          { id: 'community', label: 'Community Reports', icon: Flag },
          { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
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
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Report Modal */}
      {showReportForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.8)' }}>
          <div className="glass-card-static p-6 w-full max-w-md animate-fade-in">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Flag className="w-5 h-5" style={{ color: '#FF2E2E' }} />
              Report a Scam
            </h2>
            
            <div className="space-y-4">
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Scam URL</label>
                <input
                  value={reportData.url}
                  onChange={(e) => setReportData({ ...reportData, url: e.target.value })}
                  className="glass-input w-full"
                  placeholder="https://suspicious-site.com"
                />
              </div>
              
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Scam Type</label>
                <select
                  value={reportData.scam_type}
                  onChange={(e) => setReportData({ ...reportData, scam_type: e.target.value })}
                  className="glass-input w-full"
                >
                  <option value="phishing">Phishing</option>
                  <option value="fake_shop">Fake Online Store</option>
                  <option value="crypto_scam">Crypto Scam</option>
                  <option value="malware">Malware Distribution</option>
                  <option value="other">Other</option>
                </select>
              </div>
              
              <div>
                <label className="text-xs text-white/50 uppercase tracking-wider mb-2 block">Description (Optional)</label>
                <textarea
                  value={reportData.description}
                  onChange={(e) => setReportData({ ...reportData, description: e.target.value })}
                  className="glass-input w-full"
                  rows={3}
                  placeholder="Describe what happened or why this is suspicious..."
                />
              </div>
            </div>
            
            <div className="flex gap-3 mt-6">
              <button 
                onClick={() => setShowReportForm(false)}
                className="flex-1 py-2 rounded-xl text-sm bg-white/5 hover:bg-white/10"
              >
                Cancel
              </button>
              <button 
                onClick={submitReport}
                disabled={submitting}
                className="flex-1 btn-primary py-2 text-sm"
              >
                {submitting ? <div className="spinner" /> : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Feed Tab */}
      {activeTab === 'feed' && (
        <div className="space-y-3 animate-fade-in">
          {feed.length === 0 ? (
            <div className="glass-card-static p-8 text-center">
              <Radio className="w-12 h-12 mx-auto mb-4" style={{ color: '#FF2E2E', opacity: 0.3 }} />
              <p className="text-white/50">No threats detected. Stay vigilant!</p>
            </div>
          ) : (
            feed.map((item, i) => <FeedItem key={i} item={item} />)
          )}
        </div>
      )}

      {/* Community Reports Tab */}
      {activeTab === 'community' && (
        <div className="space-y-3 animate-fade-in">
          {recentReports.length === 0 ? (
            <div className="glass-card-static p-8 text-center">
              <Flag className="w-12 h-12 mx-auto mb-4" style={{ color: '#FFB800', opacity: 0.3 }} />
              <p className="text-white/50 mb-4">No community reports yet.</p>
              <button 
                onClick={() => setShowReportForm(true)}
                className="btn-primary text-sm px-6"
              >
                Be the first to report
              </button>
            </div>
          ) : (
            recentReports.map((report, i) => (
              <div key={i} className="glass-card-static p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-medium text-sm truncate" style={{ maxWidth: 300 }}>{report.url}</p>
                    <span className="text-xs px-2 py-0.5 rounded-full capitalize"
                      style={{ background: 'rgba(255,46,46,0.1)', color: '#FF2E2E' }}>
                      {report.scam_type?.replace('_', ' ')}
                    </span>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full"
                    style={{ 
                      background: report.status === 'verified' ? 'rgba(0,255,148,0.1)' : 'rgba(255,184,0,0.1)',
                      color: report.status === 'verified' ? '#00FF94' : '#FFB800'
                    }}>
                    {report.status}
                  </span>
                </div>
                {report.description && (
                  <p className="text-sm text-white/50">{report.description}</p>
                )}
                <p className="text-xs text-white/30 mt-2">
                  Reported: {new Date(report.created_at).toLocaleDateString()}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Leaderboard Tab */}
      {activeTab === 'leaderboard' && leaderboard && (
        <div className="space-y-4 animate-fade-in">
          {/* Your Stats */}
          <div className="glass-card-static p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Award className="w-4 h-4" style={{ color: '#FFB800' }} />
              Your Contributions
            </h3>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="p-4 rounded-xl text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <p className="text-3xl font-bold" style={{ color: '#00F0FF' }}>{leaderboard.your_reports}</p>
                <p className="text-xs text-white/40">Verified Reports</p>
              </div>
              <div className="p-4 rounded-xl text-center" style={{ background: 'rgba(255,255,255,0.02)' }}>
                <p className="text-3xl font-bold" style={{ color: '#7000FF' }}>{leaderboard.badges?.length || 0}</p>
                <p className="text-xs text-white/40">Badges Earned</p>
              </div>
            </div>
            
            {leaderboard.badges?.length > 0 && (
              <div>
                <p className="text-xs text-white/40 uppercase tracking-wider mb-3">Your Badges</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {leaderboard.badges.map((badge, i) => (
                    <BadgeCard key={i} badge={badge} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Top Reporters */}
          <div className="glass-card-static p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Trophy className="w-4 h-4" style={{ color: '#FFB800' }} />
              Top Reporters
            </h3>
            {leaderboard.top_reporters?.length === 0 ? (
              <p className="text-sm text-white/40 text-center py-4">No reporters yet. Be the first!</p>
            ) : (
              <div className="space-y-2">
                {leaderboard.top_reporters.map((reporter, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-xl"
                    style={{ background: 'rgba(255,255,255,0.02)' }}>
                    <div className="flex items-center gap-3">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                        i === 0 ? 'bg-yellow-500 text-black' :
                        i === 1 ? 'bg-gray-400 text-black' :
                        i === 2 ? 'bg-amber-600 text-black' :
                        'bg-white/10'
                      }`}>
                        {i + 1}
                      </span>
                      <span className="font-medium">{reporter.name}</span>
                    </div>
                    <span className="text-sm text-white/60">{reporter.reports} reports</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Earn More Badges */}
          <div className="glass-card p-4" style={{ borderColor: 'rgba(112,0,255,0.15)' }}>
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5" style={{ color: '#7000FF' }} />
              <div>
                <p className="text-sm font-medium">Help Protect the Community</p>
                <p className="text-xs text-white/40">Report scams to earn badges and climb the leaderboard</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
