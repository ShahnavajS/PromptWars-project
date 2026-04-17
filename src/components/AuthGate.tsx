import React, { useState, useEffect } from 'react';
import { ShieldCheck, Smartphone, Loader2 } from 'lucide-react';
import { signInFan, signInAdmin, auth } from '../services/firebase';
import { onAuthStateChanged } from 'firebase/auth';

interface AuthGateProps {
  onAuthSuccess: (role: 'fan' | 'admin') => void;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AuthGate({ onAuthSuccess }: AuthGateProps) {
  const [mode, setMode] = useState<'landing' | 'admin-login'>('landing');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(true); // Start true to check existing session
  const [error, setError] = useState('');

  // Check for existing authenticated session on mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // User already authenticated — determine role from custom claims
        user.getIdTokenResult().then((tokenResult) => {
          if (tokenResult.claims.admin) {
            onAuthSuccess('admin');
          } else if (user.isAnonymous) {
            onAuthSuccess('fan');
          } else {
            // Signed in but not admin — treat as fan
            onAuthSuccess('fan');
          }
        }).catch(() => {
          // Token check failed, stay on landing
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [onAuthSuccess]);

  const handleFanAccess = async () => {
    setLoading(true);
    setError('');
    try {
      await signInFan(); // Anonymous frictionless auth
      onAuthSuccess('fan');
    } catch (err: unknown) {
      console.error('[AuthGate] Fan sign-in failed:', err);
      setError('Could not connect. Please try again.');
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await signInAdmin(email, password);
      onAuthSuccess('admin');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Invalid admin credentials'));
      setLoading(false);
    }
  };

  // Show loading spinner while checking existing session
  if (loading && mode === 'landing' && !email) {
    return (
      <div className="auth-landing-wrapper">
        <div className="auth-landing-card" style={{ textAlign: 'center', padding: '3rem' }}>
          <Loader2 size={32} className="spin" color="var(--accent-blue)" />
          <p style={{ color: 'var(--text-secondary)', marginTop: '1rem', fontSize: '0.85rem' }}>
            Checking session...
          </p>
        </div>
      </div>
    );
  }

  if (mode === 'admin-login') {
    return (
      <div className="auth-landing-wrapper">
        <div className="auth-landing-card">
          <div style={{ textAlign: 'center' }}>
            <ShieldCheck size={36} color="var(--accent-blue)" style={{ margin: '0 auto 0.5rem' }} />
            <h2 style={{ fontFamily: 'Space Grotesk', fontSize: '1.5rem', color: 'var(--text-primary)' }}>Admin Access</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Secure command center login</p>
          </div>

          <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div className="admin-input-group">
              <input
                id="admin-email"
                type="email"
                placeholder="Admin Email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
                aria-label="Admin email address"
              />
            </div>
            <div className="admin-input-group">
              <input
                id="admin-password"
                type="password"
                placeholder="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                aria-label="Admin password"
              />
            </div>

            {error && <div className="admin-login-error" role="alert">{error}</div>}

            <button
              type="submit"
              className="auth-landing-btn"
              style={{ background: 'linear-gradient(135deg, var(--accent-blue), var(--accent-purple))', marginTop: '1rem' }}
              disabled={loading}
            >
              {loading ? <Loader2 size={18} className="spin" /> : 'Authenticate'}
            </button>
            <button
              type="button"
              className="auth-landing-btn admin"
              onClick={() => { setMode('landing'); setError(''); }}
              style={{ marginTop: '0.5rem', padding: '0.5rem', fontSize: '0.8rem' }}
            >
              Back
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-landing-wrapper">
      <div className="auth-landing-card">
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'Space Grotesk', fontSize: '2rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>StadiumIQ</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Select your experience to continue</p>
        </div>

        {error && <div className="admin-login-error" role="alert">{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <button className="auth-landing-btn fan" onClick={handleFanAccess} disabled={loading}>
            {loading ? <Loader2 size={18} className="spin" /> : <><Smartphone size={18} /> Enter Fan Mode</>}
          </button>

          <button className="auth-landing-btn admin" onClick={() => setMode('admin-login')} disabled={loading}>
            <ShieldCheck size={18} /> Admin Login
          </button>
        </div>
      </div>
    </div>
  );
}
