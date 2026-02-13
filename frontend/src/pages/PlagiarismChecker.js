import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { FileSearch, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

const ScoreRing = ({ score, label, color, size = 80 }) => {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="score-ring" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="6" />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="6"
            strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1s ease' }} />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold mono">{score}</span>
        </div>
      </div>
      <span className="text-xs text-white/40 uppercase tracking-wider">{label}</span>
    </div>
  );
};

export default function PlagiarismChecker() {
  const { authAxios } = useAuth();
  const [text, setText] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCheck = async () => {
    if (!text.trim() || text.trim().split(/\s+/).length < 10) {
      toast.error('Please enter at least 10 words for analysis');
      return;
    }
    setLoading(true);
    setResults(null);
    try {
      const res = await authAxios('post', '/tools/plagiarism-check', { text }, 120000);
      setResults(res.data.results);
      toast.success('Analysis complete');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Analysis failed');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-6 max-w-4xl" data-testid="plagiarism-checker-page">
      <div className="animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(0,255,148,0.1)', border: '1px solid rgba(0,255,148,0.2)' }}>
            <FileSearch className="w-5 h-5" style={{ color: '#00FF94' }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>AI Plagiarism Checker</h1>
            <p className="text-xs text-white/40">Detect AI-generated content and plagiarism with GPT-5.2</p>
          </div>
        </div>
      </div>

      <div className="glass-card-static p-6 animate-fade-in-delay-1" data-testid="plagiarism-input-card">
        <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">
          Paste your text (min. 10 words)
        </label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="glass-textarea mb-2"
          placeholder="Paste the text you want to analyze for plagiarism and AI content detection..."
          rows={8}
          data-testid="plagiarism-text-input"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/30 mono">{text.trim().split(/\s+/).filter(Boolean).length} words</span>
          <button onClick={handleCheck} disabled={loading} className="btn-primary" data-testid="plagiarism-check-btn">
            {loading ? (
              <><div className="spinner" /> Analyzing with AI...</>
            ) : (
              <><Sparkles className="w-4 h-4" /> Analyze Content</>
            )}
          </button>
        </div>
      </div>

      {results && (
        <div className="space-y-6 animate-fade-in" data-testid="plagiarism-results">
          {/* Score Rings */}
          <div className="glass-card-static p-8">
            <div className="flex items-center justify-center gap-10 flex-wrap">
              <ScoreRing score={results.ai_score || 0} label="AI Detection" color="#FF2E2E" />
              <ScoreRing score={results.originality_score || 0} label="Originality" color="#00FF94" />
              <ScoreRing score={results.quality_score || 0} label="Quality" color="#00F0FF" />
            </div>
            <div className="text-center mt-6">
              <p className="text-xs text-white/30 mono">
                {results.word_count || 0} words analyzed | Reading Level: {results.reading_level || 'N/A'}
              </p>
            </div>
          </div>

          {/* Findings */}
          {results.findings?.length > 0 && (
            <div className="glass-card-static p-6">
              <h3 className="text-sm font-semibold mb-3" style={{ fontFamily: 'Plus Jakarta Sans' }}>Key Findings</h3>
              <ul className="space-y-2">
                {results.findings.map((f, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                    <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#00F0FF' }} />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Suspicious Patterns */}
          {results.suspicious_patterns?.length > 0 && (
            <div className="glass-card-static p-6" style={{ borderColor: 'rgba(255,46,46,0.2)' }}>
              <h3 className="text-sm font-semibold mb-3" style={{ color: '#FF2E2E' }}>Suspicious Patterns</h3>
              <ul className="space-y-2">
                {results.suspicious_patterns.map((p, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-white/60">
                    <span className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: '#FF2E2E' }} />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommendation */}
          {results.recommendation && (
            <div className="glass-card-static p-6" style={{ borderColor: 'rgba(0,240,255,0.15)' }}>
              <h3 className="text-sm font-semibold mb-2" style={{ fontFamily: 'Plus Jakarta Sans' }}>Recommendation</h3>
              <p className="text-sm text-white/60 leading-relaxed">{results.recommendation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
