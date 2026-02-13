import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Zap, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) { toast.error('Please fill in all fields'); return; }
    if (password.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      await register(name, email, password);
      toast.success('Account created! Welcome to Logic.IQ');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Registration failed');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative" style={{ background: '#02040A' }}>
      <div className="liquid-bg">
        <div className="liquid-blob blob-cyan" />
        <div className="liquid-blob blob-violet" />
      </div>

      <div className="relative z-10 w-full max-w-md animate-fade-in">
        <Link to="/" className="flex items-center gap-3 justify-center mb-10" data-testid="register-logo">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #00F0FF, #7000FF)' }}>
            <Zap className="w-5 h-5 text-white" />
          </div>
          <span className="text-2xl font-bold" style={{ fontFamily: 'Plus Jakarta Sans' }}>
            Logic<span style={{ color: '#00F0FF' }}>.IQ</span>
          </span>
        </Link>

        <div className="glass-card-static p-8" data-testid="register-form-card">
          <h1 className="text-xl font-bold mb-1" style={{ fontFamily: 'Plus Jakarta Sans' }}>Create your account</h1>
          <p className="text-sm text-white/40 mb-8">Start scanning in seconds</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Full Name</label>
              <input
                type="text" value={name} onChange={(e) => setName(e.target.value)}
                className="glass-input" placeholder="John Doe"
                data-testid="register-name-input"
              />
            </div>
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Email</label>
              <input
                type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="glass-input" placeholder="you@example.com"
                data-testid="register-email-input"
              />
            </div>
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-white/50 mb-2 block">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'} value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="glass-input pr-12" placeholder="Min. 6 characters"
                  data-testid="register-password-input"
                />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60"
                  data-testid="register-toggle-password">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full" data-testid="register-submit-btn">
              {loading ? <><div className="spinner" /> Creating account...</> : <>Create Account <ArrowRight className="w-4 h-4" /></>}
            </button>
          </form>

          <p className="text-center text-sm text-white/40 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="font-medium hover:underline" style={{ color: '#00F0FF' }} data-testid="register-login-link">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
