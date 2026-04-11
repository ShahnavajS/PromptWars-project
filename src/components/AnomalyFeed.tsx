import React from 'react';
import { AlertCircle, Clock, ShieldAlert } from 'lucide-react';

const AnomalyFeed: React.FC = () => {
  return (
    <div className="glass-panel flex-col" style={{ flex: 1, padding: '1.5rem', overflowY: 'auto' }}>
      <div className="flex justify-between items-center" style={{ marginBottom: '1rem' }}>
        <h3 style={{ fontSize: '1.125rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Active Anomalies</h3>
        <span style={{ fontSize: '0.75rem', background: 'rgba(239, 68, 68, 0.2)', color: 'var(--alert-red)', padding: '0.2rem 0.5rem', borderRadius: '12px', fontWeight: 'bold' }}>3 Detected</span>
      </div>

      <div className="flex-col gap-4">
        {/* Anomaly 1 */}
        <div className="animate-slide-in" style={{ padding: '1rem', background: 'var(--bg-dark)', borderRadius: '8px', borderLeft: '3px solid var(--alert-red)' }}>
          <div className="flex justify-between items-center" style={{ marginBottom: '0.5rem' }}>
            <div className="flex items-center gap-2" style={{ color: 'var(--alert-red)', fontWeight: 600, fontSize: '0.875rem' }}>
              <ShieldAlert size={16} />
              Crowd Crush Risk
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Just now</span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>Gate North capacity exceeded by 24%. Recommended immediate dynamic rerouting.</p>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.5rem' }}>
            <span style={{ background: 'var(--bg-panel)', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>Cam_N_01</span>
            <span style={{ background: 'var(--bg-panel)', padding: '0.2rem 0.4rem', borderRadius: '4px' }}>AI Confidence: 94%</span>
          </div>
        </div>

        {/* Anomaly 2 */}
        <div className="animate-slide-in" style={{ padding: '1rem', background: 'var(--bg-dark)', borderRadius: '8px', borderLeft: '3px solid var(--warning-yellow)', animationDelay: '0.1s' }}>
          <div className="flex justify-between items-center" style={{ marginBottom: '0.5rem' }}>
            <div className="flex items-center gap-2" style={{ color: 'var(--warning-yellow)', fontWeight: 600, fontSize: '0.875rem' }}>
              <Clock size={16} />
              Resource Imbalance
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>2 min ago</span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-primary)', marginBottom: '0.5rem' }}>Wait time at East Concessions exceeds 15 mins. South concessions under-utilized (2 min wait).</p>
        </div>
        
        {/* Anomaly 3 */}
        <div className="animate-slide-in" style={{ padding: '1rem', background: 'var(--bg-dark)', borderRadius: '8px', borderLeft: '3px solid var(--accent-blue)', animationDelay: '0.2s' }}>
          <div className="flex justify-between items-center" style={{ marginBottom: '0.5rem' }}>
            <div className="flex items-center gap-2" style={{ color: 'var(--accent-blue)', fontWeight: 600, fontSize: '0.875rem' }}>
              <AlertCircle size={16} />
              Staff Deployment
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>8 min ago</span>
          </div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>Janitorial staff auto-dispatched to Section 112 restrooms based on predictive load.</p>
        </div>
      </div>
    </div>
  );
};

export default AnomalyFeed;
