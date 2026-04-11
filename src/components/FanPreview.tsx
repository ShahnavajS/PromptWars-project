// ============================================
// StadiumIQ — Fan Preview (Mobile PWA)
// Real-time data via Firebase listeners (not local sim)
// ============================================

import React, { useState, useEffect } from 'react';
import { MapPin, Navigation, Shield, Star } from 'lucide-react';
import type { FanNotification, Zone, QueuePoint } from '../types';
import { subscribeLiveZones, subscribeLiveIncentives, subscribeFanNotifications } from '../services/firebase';

interface FanPreviewProps {
  notifications: FanNotification[];
  zones: Zone[];
  queues: QueuePoint[];
  safetyLevel: string;
  onClose?: () => void;
  isStandalone?: boolean;
}

function notifColor(type: string): string {
  switch (type) {
    case 'safety': return 'var(--color-danger)';
    case 'incentive': return 'var(--color-warning)';
    case 'route': return 'var(--accent-purple)';
    default: return 'var(--color-info)';
  }
}

function notifTypeLabel(type: string): string {
  switch (type) {
    case 'safety': return '🛡 Safety Alert';
    case 'incentive': return '🎯 Smart Deal';
    case 'route': return '🧭 Route Update';
    default: return '📱 Update';
  }
}

function miniDensityColor(d: number): string {
  if (d < 0.3) return 'rgba(16, 185, 129, 0.5)';
  if (d < 0.5) return 'rgba(34, 197, 94, 0.5)';
  if (d < 0.65) return 'rgba(234, 179, 8, 0.55)';
  if (d < 0.78) return 'rgba(249, 115, 22, 0.6)';
  if (d < 0.88) return 'rgba(239, 68, 68, 0.6)';
  return 'rgba(220, 38, 38, 0.75)';
}

interface LiveZoneData {
  id: string;
  name?: string;
  density: number;
  trend: string;
  lockdown: boolean;
}

const FanPreview: React.FC<FanPreviewProps> = ({ notifications: propNotifications, zones: propZones, queues, safetyLevel }) => {
  // ── Live Firebase data (overrides props when available) ──
  const [liveZones, setLiveZones] = useState<LiveZoneData[] | null>(null);
  const [liveNotifications, setLiveNotifications] = useState<FanNotification[]>([]);
  const [liveIncentive, setLiveIncentive] = useState<{ discount: number; message: string; targetQueue: string } | null>(null);

  useEffect(() => {
    // Subscribe to live zone data from Firebase
    const unsubZones = subscribeLiveZones((zones) => {
      setLiveZones(zones);
    });

    // Subscribe to live incentives from Firebase
    const unsubIncentives = subscribeLiveIncentives((incentive) => {
      setLiveIncentive(incentive);
    });

    // Subscribe to fan notifications from Firebase
    const unsubNotifs = subscribeFanNotifications((notif) => {
      setLiveNotifications(prev => {
        // Dedup by id
        if (prev.some(n => n.id === notif.id)) return prev;
        return [notif, ...prev].slice(0, 10);
      });
    });

    return () => {
      unsubZones();
      unsubIncentives();
      unsubNotifs();
    };
  }, []);

  // Merge: prefer live Firebase data, fall back to props
  const displayZones = liveZones
    ? propZones.map(z => {
        const live = liveZones.find(lz => lz.id === z.id);
        if (live) {
          return { ...z, density: live.density, trend: live.trend as Zone['trend'], lockdown: live.lockdown };
        }
        return z;
      })
    : propZones;

  // Merge notifications: live Firebase + prop notifications, deduped
  const allNotifications = (() => {
    const merged = [...liveNotifications];
    for (const n of propNotifications) {
      if (!merged.some(m => m.id === n.id)) {
        merged.push(n);
      }
    }
    return merged.slice(0, 10);
  })();

  // Inject live incentive as notification if present
  if (liveIncentive && !allNotifications.some(n => n.title.includes(String(liveIncentive.discount)))) {
    allNotifications.unshift({
      id: `live-incentive-${Date.now()}`,
      timestamp: Date.now(),
      type: 'incentive',
      title: `🎯 ${liveIncentive.discount}% Off Flash Deal!`,
      message: liveIncentive.message,
      cta: 'Redeem Now',
    });
  }

  const fastestFood = [...queues].filter(q => q.type === 'food').sort((a, b) => a.waitTimeMinutes - b.waitTimeMinutes)[0];
  const fastestRestroom = [...queues].filter(q => q.type === 'restroom').sort((a, b) => a.waitTimeMinutes - b.waitTimeMinutes)[0];
  const optimalExit = [...displayZones].filter(z => z.type === 'gate').sort((a, b) => a.density - b.density)[0];

  const hasLockdown = displayZones.some(z => z.lockdown);

  return (
    <div className="standalone-fan-app" role="main" aria-label="Fan stadium companion">
      {/* App Header */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '1.5rem', paddingTop: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
          <Navigation size={22} color="var(--accent-blue)" />
          <h2 className="text-gradient" style={{ fontSize: '1.75rem', margin: 0 }}>StadiumIQ</h2>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.25rem' }}>Your intelligent stadium companion</p>
        {liveZones && (
          <span style={{ fontSize: '0.65rem', color: 'var(--color-success)', marginTop: '0.25rem' }}>● Connected to live data</span>
        )}
      </div>

      {/* Safety Banner */}
      {(safetyLevel === 'critical' || hasLockdown) && (
        <div
          role="alert"
          aria-live="assertive"
          style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: 'var(--radius-sm)',
            padding: '1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            marginBottom: '1.5rem',
            animation: 'slideInUp 0.3s ease-out',
          }}
        >
          <Shield size={20} color="var(--color-danger)" />
          <span style={{ fontSize: '0.95rem', color: 'var(--color-danger)', fontWeight: 600 }}>
            Safety alert active — your route has been updated
          </span>
        </div>
      )}

      {/* Live Mini Heatmap */}
      <div style={{
        background: 'rgba(15, 23, 42, 0.5)',
        borderRadius: 'var(--radius-md)',
        padding: '1rem',
        marginBottom: '1.5rem',
        border: '1px solid var(--border-subtle)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <MapPin size={16} color="var(--accent-blue)" />
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Section 204, Row K</span>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '1px' }}>Live View</span>
        </div>
        <svg viewBox="0 0 200 120" width="100%" height="auto" style={{ maxHeight: '240px' }} role="img" aria-label="Live stadium density heatmap">
          {/* Stadium outline */}
          <rect x="5" y="5" width="190" height="110" rx="18" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          {/* Field */}
          <ellipse cx="100" cy="60" rx="45" ry="28" fill="rgba(16,185,129,0.04)" stroke="rgba(16,185,129,0.12)" strokeWidth="0.5" />
          {/* North stand */}
          <rect x="40" y="8" width="120" height="18" rx="3" fill={miniDensityColor(displayZones.find(z => z.id === 'north-stand')?.density || 0)} opacity={displayZones.find(z => z.id === 'north-stand')?.lockdown ? 0.3 : 1} />
          {displayZones.find(z => z.id === 'north-stand')?.lockdown && (
            <text x="100" y="20" textAnchor="middle" fill="#ef4444" fontSize="7" fontWeight="700">⚠ CLOSED</text>
          )}
          {/* South stand */}
          <rect x="40" y="94" width="120" height="18" rx="3" fill={miniDensityColor(displayZones.find(z => z.id === 'south-stand')?.density || 0)} />
          {/* East stand */}
          <rect x="165" y="28" width="25" height="64" rx="3" fill={miniDensityColor(displayZones.find(z => z.id === 'east-stand')?.density || 0)} />
          {/* West stand */}
          <rect x="10" y="28" width="25" height="64" rx="3" fill={miniDensityColor(displayZones.find(z => z.id === 'west-stand')?.density || 0)} />
          {/* Your position dot */}
          <circle cx="140" cy="32" r="4" fill="var(--accent-blue)">
            <animate attributeName="r" values="3;5;3" dur="2s" repeatCount="indefinite" />
          </circle>
          {/* Optimal exit indicator */}
          {optimalExit && (
            <>
              <path d="M140 32 L155 52 L175 55" stroke="var(--accent-blue)" strokeWidth="1.5" strokeDasharray="4,3" fill="none" opacity="0.6" />
              <circle cx="175" cy="55" r="3" fill="var(--color-success)" opacity="0.8" />
            </>
          )}
        </svg>
      </div>

      {/* Smart Insights row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginBottom: '2rem' }}>
        {fastestFood && (
          <div style={{
            background: 'rgba(30, 41, 59, 0.6)',
            borderRadius: 'var(--radius-sm)',
            padding: '1rem 0.5rem',
            textAlign: 'center',
            border: '1px solid var(--border-subtle)',
          }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: '0.35rem' }}>🍔 Food</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {Math.round(fastestFood.waitTimeMinutes)}m
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              {fastestFood.name.replace('Food Court ', '')}
            </div>
          </div>
        )}
        {fastestRestroom && (
          <div style={{
            background: 'rgba(30, 41, 59, 0.6)',
            borderRadius: 'var(--radius-sm)',
            padding: '1rem 0.5rem',
            textAlign: 'center',
            border: '1px solid var(--border-subtle)',
          }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: '0.35rem' }}>🚻 WC</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {Math.round(fastestRestroom.waitTimeMinutes)}m
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              {fastestRestroom.name.replace('Restroom Block ', 'Block ')}
            </div>
          </div>
        )}
        {optimalExit && (
          <div style={{
            background: 'rgba(30, 41, 59, 0.6)',
            borderRadius: 'var(--radius-sm)',
            padding: '1rem 0.5rem',
            textAlign: 'center',
            border: '1px solid var(--border-subtle)',
          }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: '0.35rem' }}>🚪 Exit</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--color-success)' }}>
              {Math.round(optimalExit.density * 100)}%
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
              {optimalExit.name.replace('Gate ', '')}
            </div>
          </div>
        )}
      </div>

      {/* Notifications */}
      {allNotifications.length === 0 && (
        <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-dim)' }}>
          <Star size={32} color="var(--text-dim)" style={{ marginBottom: '0.75rem', display: 'inline-block' }} />
          <br />
          <span style={{ fontSize: '1rem' }}>You're all set!</span>
          <p style={{ marginTop: '0.5rem', fontSize: '0.85rem', opacity: 0.8 }}>We'll notify you when we can save you time.</p>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} role="feed" aria-label="Fan notifications">
        {allNotifications.slice(0, 4).map((notif) => (
          <div key={notif.id} className="fan-notif-card" style={{ padding: '1.25rem' }} role="article">
            <div className="notif-type" style={{ color: notifColor(notif.type), fontSize: '0.85rem', marginBottom: '0.5rem' }}>
              {notifTypeLabel(notif.type)}
            </div>
            <h4 style={{ fontSize: '1.1rem', marginBottom: '0.4rem' }}>{notif.title}</h4>
            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5, fontSize: '0.95rem' }}>{notif.message}</p>
            {notif.cta && (
              <button className="fan-cta-btn" style={{ padding: '0.85rem', fontSize: '0.9rem', marginTop: '1rem' }}>
                {notif.cta}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default FanPreview;
