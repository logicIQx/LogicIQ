import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Bot, Search, AlertTriangle, CheckCircle, UserCheck, Users, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';

const platformColors = {
  twitter: '#1DA1F2',
  instagram: '#E4405F',
  tiktok: '#00F2EA',
  youtube: '#FF0000',
  linkedin: '#0077B5',
  facebook: '#1877F2',
};

const AuthenticityMeter = ({ score }) => {
  const getColor = (score) => {
    if (score >= 80) return '#00FF94';
    if (score >= 60) return '#00F0FF';
    if (score >= 40) return '#FFB800';
    return '#FF2E2E';
  };
  
  const color = getColor(score);
  const percentage = Math.min(100, Math.max(0, score));
  
  return (
    <div className="relative">
      <div className="h-3 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.05)' }}>
        <div 
          className="h-full rounded-full transition-all duration-1000" 
          style={{ width: `${percentage}%`, background: `linear-gradient(90deg, ${color}80, ${color})` }}
        />
      </div>
      <div className="flex justify-between mt-2">
        <span className="text-xs text-white/40">Fake</span>
        <span className="text-sm font-bold mono" style={{ color }}>{score}%</span>
        <span className="text-xs text-white/40">Authentic</span>
      </div>
    </div>
  );
};

const VerdictBadge = ({ verdict }) => {
  const configs = {
    likely_authentic: { color: '#00FF94', bg: 'rgba(0,255,148,0.1)', text: 'Likely Authentic', icon: UserCheck },
    suspicious: { color: '#FFB800', bg: 'rgba(255,184,0,0.1)', text: 'Suspicious', icon: AlertTriangle },
    likely_fake: { color: '#FF2E2E', bg: 'rgba(255,46,46,0.1)', text: 'Likely Fake', icon: Bot },
  };
  
  const config = configs[verdict] || configs.suspicious;
  const Icon = config.icon;
  
  return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-xl" style={{ background: config.bg, border: `1px solid ${config.color}30` }}>
      <Icon className="w-5 h-5" style={{ color: config.color }} />
      <span className="font-semibold" style={{ color: config.color }}>{config.text}</span>
    </div>
  );
};

export default function SocialAuthenticity() {
  const { authAxios } = useAuth();
  const [profileUrl, setProfileUrl] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCheck = async () => {
    if (!profileUrl.trim()) {
      toast.error('Enter a profile URL');
      return;
    }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/social-authenticity', { profile_url: profileUrl.trim(), platform: 'auto' }, 60000);
      setResults(res.data.results);
      toast.success('Analysis complete');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Analysis failed');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="social-authenticity-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(255,46,46,0.1)', border: '1px solid rgba(255,46,46,0.2)' }}>
            <Bot className="w-5 h-5" style={{ color: '#FF2E2E' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>Social Authenticity Checker</h1>
            <p className="text-xs text-white/40">Detect bot followers and fake engagement with AI analysis</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="authenticity-input-card">
        <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Profile URL</label>
        <div className="flex gap-3">
          <input
            value={profileUrl}
            onChange={(e) => setProfileUrl(e.target.value)}
            className="glass-input flex-1"
            placeholder="https://instagram.com/username or https://x.com/username"
            onKeyDown={(e) => e.key === 'Enter' && handleCheck()}
            data-testid="authenticity-url-input"
          />
          <button onClick={handleCheck} disabled={loading} className="btn-primary flex-shrink-0" data-testid="authenticity-check-btn">
            {loading ? <><div className="spinner" /> Analyzing...</> : <><Search className="w-4 h-4" /> Analyze</>}
          </button>
        </div>
        <p className="text-xs text-white/30 mt-2">Supports: Instagram, Twitter/X, TikTok, YouTube, LinkedIn, Facebook</p>
      </div>

      {results && (
        <div className="space-y-4 animate-fade-in" data-testid="authenticity-results">
          {/* Overview Card */}
          <div className="glass-card-static p-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs px-2 py-1 rounded-full font-medium capitalize"
                    style={{ 
                      background: (platformColors[results.platform] || '#00F0FF') + '20',
                      color: platformColors[results.platform] || '#00F0FF',
                      border: `1px solid ${platformColors[results.platform] || '#00F0FF'}40`
                    }}>
                    {results.platform}
                  </span>
                  {results.accessible ? (
                    <span className="flex items-center gap-1 text-xs" style={{ color: '#00FF94' }}>
                      <CheckCircle className="w-3 h-3" /> Accessible
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-xs" style={{ color: '#FF2E2E' }}>
                      <AlertTriangle className="w-3 h-3" /> Not Accessible
                    </span>
                  )}
                </div>
                <p className="text-sm text-white/50 mono truncate max-w-md">{results.profile_url}</p>
              </div>
              {results.ai_analysis?.verdict && (
                <VerdictBadge verdict={results.ai_analysis.verdict} />
              )}
            </div>

            <h4 className="text-sm font-semibold mb-3">Authenticity Score</h4>
            <AuthenticityMeter score={results.authenticity_score || 50} />
          </div>

          {/* AI Analysis Stats */}
          {results.ai_analysis && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass-card p-4 text-center">
                <Bot className="w-5 h-5 mx-auto mb-2" style={{ color: '#FF2E2E' }} />
                <p className="text-xl font-bold mono">{results.ai_analysis.bot_likelihood || 0}%</p>
                <p className="text-xs text-white/40">Bot Likelihood</p>
              </div>
              <div className="glass-card p-4 text-center">
                <Users className="w-5 h-5 mx-auto mb-2" style={{ color: '#FFB800' }} />
                <p className="text-xl font-bold mono">{results.ai_analysis.fake_follower_estimate || 'N/A'}</p>
                <p className="text-xs text-white/40">Fake Followers</p>
              </div>
              <div className="glass-card p-4 text-center">
                <TrendingUp className="w-5 h-5 mx-auto mb-2" style={{ color: '#00F0FF' }} />
                <p className="text-sm font-bold capitalize">{results.ai_analysis.engagement_quality || 'N/A'}</p>
                <p className="text-xs text-white/40">Engagement</p>
              </div>
              <div className="glass-card p-4 text-center">
                <UserCheck className="w-5 h-5 mx-auto mb-2" style={{ color: '#00FF94' }} />
                <p className="text-sm font-bold capitalize">{results.ai_analysis.account_age_estimate || 'N/A'}</p>
                <p className="text-xs text-white/40">Account Age</p>
              </div>
            </div>
          )}

          {/* Bot Indicators & Genuine Indicators */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.bot_indicators?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(255,46,46,0.2)' }}>
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#FF2E2E' }}>
                  <Bot className="w-4 h-4" /> Bot Indicators
                </h4>
                <ul className="space-y-2">
                  {results.bot_indicators.map((indicator, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                      <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FF2E2E' }} />
                      {indicator}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {results.genuine_indicators?.length > 0 && (
              <div className="glass-card-static p-5" style={{ borderColor: 'rgba(0,255,148,0.2)' }}>
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#00FF94' }}>
                  <UserCheck className="w-4 h-4" /> Genuine Indicators
                </h4>
                <ul className="space-y-2">
                  {results.genuine_indicators.map((indicator, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                      <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00FF94' }} />
                      {indicator}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Red Flags */}
          {results.ai_analysis?.red_flags?.length > 0 && (
            <div className="glass-card-static p-5" style={{ borderColor: 'rgba(255,107,0,0.2)' }}>
              <h4 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ color: '#FF6B00' }}>
                <AlertTriangle className="w-4 h-4" /> Red Flags
              </h4>
              <ul className="space-y-2">
                {results.ai_analysis.red_flags.map((flag, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                    <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FF6B00' }} />
                    {flag}
                  </li>
                ))}
              </ul>
            </div>
          )}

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

          {/* Summary */}
          {results.ai_analysis?.summary && (
            <div className="glass-card-static p-5" style={{ borderColor: 'rgba(0,240,255,0.15)' }}>
              <h4 className="text-sm font-semibold mb-2" style={{ fontFamily: 'Plus Jakarta Sans' }}>Analysis Summary</h4>
              <p className="text-sm text-white/60 leading-relaxed">{results.ai_analysis.summary}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
