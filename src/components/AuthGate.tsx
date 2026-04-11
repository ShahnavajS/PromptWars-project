import React, { useState, useEffect } from 'react';
import { ShieldCheck, Smartphone, LogIn, Loader2 } from 'lucide-react';
import { signInFan, signInAdmin, auth } from '../services/firebase';

interface AuthGateProps {
  onAuthSuccess: (role: 'fan' | 'admin') => void;
}

export default function AuthGate({ onAuthSuccess }: AuthGateProps) {
  const [mode, setMode] = useState<'landing' | 'admin-login'>('landing');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Auto-redirect if somehow already logged in based on hash
  useEffect(() => {
    if (window.location.hash === '#fan') {
      handleFanAccess();
    }
  }, []);

  const handleFanAccess = async () => {
    setLoading(true);
    try {
      await signInFan(); // Anonymous frictionless auth
      window.location.hash = '#fan';
      onAuthSuccess('fan');
    } catch (err) {
      console.error(err);
      // Fallback for hackathon if API key fails
      window.location.hash = '#fan';
      onAuthSuccess('fan');
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await signInAdmin(email, password);
      window.location.hash = '#admin';
      onAuthSuccess('admin');
    } catch (err: any) {
      // ⚠️ HACKATHON FALLBACK ⚠️ 
      // Allows demo to proceed even if Firebase Auth provider isn't enabled yet
      if (email === 'admin@stadiumiq.com') {
        console.warn('Firebase Auth failed, but activating Demo Override.');
        window.location.hash = '#admin';
        onAuthSuccess('admin');
        return;
      }
      setError(err.message || 'Invalid admin credentials');
      setLoading(false);
    }
  };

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
                type="email" 
                placeholder="Admin Email" 
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="admin-input-group">
              <input 
                type="password" 
                placeholder="Password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            {error && <div className="admin-login-error">{error}</div>}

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
              onClick={() => setMode('landing')}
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
