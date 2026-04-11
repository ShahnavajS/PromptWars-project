// ============================================
// StadiumIQ — Alert Feed (Right Panel)
// Scrolling feed of agent-generated alerts
// ============================================

import React from 'react';
import { ShieldAlert, Bell } from 'lucide-react';
import type { AgentAlert } from '../types';

interface AlertFeedProps {
  alerts: AgentAlert[];
}

function timeAgo(timestamp: number): string {
  const seconds = Math.round((Date.now() - timestamp) / 1000);
  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  return `${Math.floor(seconds / 60)}m ago`;
}

const AGENT_LABELS: Record<string, string> = {
  crowd: 'Crowd Agent',
  queue: 'Queue Agent',
  safety: 'Safety Agent',
  navigation: 'Nav Agent',
  experience: 'Experience Agent',
};

const AlertFeed: React.FC<AlertFeedProps> = ({ alerts }) => {
  const criticalCount = alerts.filter(a => a.severity === 'critical').length;
  const warningCount = alerts.filter(a => a.severity === 'warning').length;

  // Latest critical alert for screen reader announcement
  const latestCritical = alerts.find(a => a.severity === 'critical');

  return (
    <div className="panel-section" style={{ flex: 2 }}>
      <div className="panel-section-header">
        <h3>
          <Bell size={14} />
          Intelligence Feed
        </h3>
        <div style={{ display: 'flex', gap: '0.3rem' }}>
          {criticalCount > 0 && <span className="count-badge danger">{criticalCount} critical</span>}
          {warningCount > 0 && <span className="count-badge warning">{warningCount} warnings</span>}
          {criticalCount === 0 && warningCount === 0 && <span className="count-badge info">nominal</span>}
        </div>
      </div>

      {/* Screen reader announcements for critical alerts */}
      {latestCritical && (
        <div
          role="alert"
          aria-live="assertive"
          className="sr-only"
          style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0,0,0,0)' }}
        >
          Critical alert: {latestCritical.title}. {latestCritical.message}
        </div>
      )}

      <div className="panel-section-body" role="feed" aria-label="Agent intelligence alerts">
        {alerts.length === 0 && (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.75rem' }}>
            Agents initializing...
          </div>
        )}
        {alerts.map((alert, idx) => (
          <div
            key={alert.id}
            className={`alert-item ${alert.severity}`}
            style={{ animationDelay: `${idx * 0.05}s` }}
            role="article"
            aria-label={`${alert.severity} alert: ${alert.title}`}
          >
            <div className="alert-header">
              <span className="alert-title" style={{
                color: alert.severity === 'critical' ? 'var(--color-danger)' :
                       alert.severity === 'warning' ? 'var(--color-warning)' : 'var(--text-secondary)'
              }}>
                {alert.severity === 'critical' && <ShieldAlert size={12} style={{ marginRight: 4, verticalAlign: 'middle' }} />}
                {alert.title}
              </span>
              <span className="alert-time">{timeAgo(alert.timestamp)}</span>
            </div>
            <div className="alert-message">{alert.message}</div>
            <span className="alert-agent">{AGENT_LABELS[alert.agent] || alert.agent}</span>
            {alert.actionable && alert.action && (
              <button className="alert-action-btn" style={{ marginLeft: '0.4rem' }} aria-label={`Action: ${alert.action.label}`}>
                {alert.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default AlertFeed;
