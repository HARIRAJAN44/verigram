import { useState } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { api, setStoredToken } from '../api';
import { UserSummary } from '../types';

interface Props {
  onClose: () => void;
  onSuccess: (user: UserSummary) => void;
}

export function AuthModal({ onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<'login' | 'register' | 'otp'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [bio, setBio] = useState('');
  const [otp, setOtp] = useState('');
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'login') {
        const res = await api.login({ username, password });
        setStoredToken(res.token);
        onSuccess(res.user);
      } else if (mode === 'register') {
        const res = await api.register({ username, email, password, bio });
        if (res.otp_required) {
          setMode('otp');
          setInfo(res.message || `Verification code sent to ${res.email || email}.`);
        } else if (res.token && res.user) {
          setStoredToken(res.token);
          onSuccess(res.user);
        }
      } else {
        const res = await api.verifyOtp({ email, otp });
        setStoredToken(res.token);
        onSuccess(res.user);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    setError('');
    setInfo('');
    try {
      const res = await api.resendOtp({ email });
      setInfo(res.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {mode === 'login' ? <LogIn size={20} /> : <UserPlus size={20} />}
            <h2 style={{ fontSize: '1.1rem' }}>
              {mode === 'login'
                ? 'Sign In to VeriGram'
                : mode === 'register'
                  ? 'Create VeriGram Account'
                  : 'Verify Your Email'}
            </h2>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {info && <div className="alert alert-info">{info}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'otp' ? (
            <>
              <div className="form-group">
                <label>6-Digit Verification Code</label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  maxLength={6}
                  required
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginBottom: 10 }}
                disabled={loading}
              >
                {loading ? 'Verifying...' : 'Verify & Create Account'}
              </button>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: 8 }}>
                <button
                  type="button"
                  style={{ color: '#818cf8', fontWeight: 600 }}
                  disabled={loading}
                  onClick={handleResend}
                >
                  Resend OTP
                </button>
                <button
                  type="button"
                  style={{ color: 'var(--text-muted)' }}
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setInfo('');
                  }}
                >
                  Back to Register
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="form-group">
                <label>{mode === 'login' ? 'Email or Username' : 'Username'}</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={mode === 'login' ? 'e.g. alex_dev or admin@gmail.com' : 'e.g. alex_dev'}
                  required
                />
              </div>

              {mode === 'register' && (
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    required
                  />
                </div>
              )}

              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 4 characters"
                  required
                />
              </div>

              {mode === 'register' && (
                <div className="form-group">
                  <label>Bio (optional)</label>
                  <input
                    type="text"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Photographer, AI researcher..."
                  />
                </div>
              )}

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginBottom: 12 }}
                disabled={loading}
              >
                {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Send Verification OTP'}
              </button>
            </>
          )}
        </form>

        {mode !== 'otp' && (
          <div style={{ textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  style={{ color: '#818cf8', fontWeight: 600 }}
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setInfo('');
                  }}
                >
                  Register
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  style={{ color: '#818cf8', fontWeight: 600 }}
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfo('');
                  }}
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

