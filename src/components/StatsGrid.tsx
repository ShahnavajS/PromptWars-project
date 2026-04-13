// ============================================
// StadiumIQ — Stats Grid + Queue Monitor
// Key metrics at a glance
// ============================================

import React, { useMemo } from 'react';
import { Users, Clock, AlertTriangle, Zap } from 'lucide-react';
import type { SimulationState } from '../types';

interface StatsGridProps {
  state: SimulationState;
}

function trendArrow(trend: string) {
  if (trend === 'rising') return <span className="trend-arrow rising">▲</span>;
  if (trend === 'falling') return <span className="trend-arrow falling">▼</span>;
  return <span className="trend-arrow stable">—</span>;
}

function waitClass(mins: number): string {
  if (mins < 5) return 'good';
  if (mins < 10) return 'ok';
  return 'bad';
}

const StatsGrid: React.FC<StatsGridProps> = React.memo(({ state }) => {
  const avgWait = useMemo(() => state.queues.reduce((s, q) => s + q.waitTimeMinutes, 0) / state.queues.length, [state.queues]);
  const maxWait = useMemo(() => Math.max(...state.queues.map(q => q.waitTimeMinutes)), [state.queues]);
  const criticalZones = useMemo(() => state.zones.filter(z => z.density > 0.85).length, [state.zones]);
  const activeAlerts = useMemo(() => state.alerts.filter(a => a.severity !== 'info').length, [state.alerts]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {/* Metric Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label"><Users size={11} style={{ marginRight: 4, opacity: 0.5 }} />Population</div>
          <div className="stat-value">{state.totalPopulation.toLocaleString()}</div>
          <div className="stat-sub">{state.capacityPercent}% of {state.totalCapacity.toLocaleString()}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label"><Clock size={11} style={{ marginRight: 4, opacity: 0.5 }} />Avg Wait</div>
          <div className="stat-value" style={{ color: avgWait > 10 ? 'var(--color-danger)' : avgWait > 6 ? 'var(--color-warning)' : 'var(--color-success)' }}>
            {avgWait.toFixed(1)}<span style={{ fontSize: '0.7rem', fontWeight: 400 }}> min</span>
          </div>
          <div className="stat-sub">Peak: {maxWait.toFixed(0)} min</div>
        </div>
        <div className="stat-card">
          <div className="stat-label"><AlertTriangle size={11} style={{ marginRight: 4, opacity: 0.5 }} />Active Alerts</div>
          <div className="stat-value" style={{ color: activeAlerts > 3 ? 'var(--color-danger)' : activeAlerts > 0 ? 'var(--color-warning)' : 'var(--color-success)' }}>
            {activeAlerts}
          </div>
          <div className="stat-sub">{criticalZones} critical zone{criticalZones !== 1 ? 's' : ''}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label"><Zap size={11} style={{ marginRight: 4, opacity: 0.5 }} />Incentives</div>
          <div className="stat-value" style={{ color: 'var(--accent-purple)' }}>
            {state.incentives.filter(i => i.deployed).length}<span style={{ fontSize: '0.7rem', fontWeight: 400 }}> / {state.incentives.length}</span>
          </div>
          <div className="stat-sub">deployed / suggested</div>
        </div>
      </div>

      {/* Queue Monitor */}
      <div className="glass-card" style={{ padding: '0.6rem 0.75rem' }}>
        <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-dim)', marginBottom: '0.35rem' }}>
          Queue Monitor
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0' }}>
          {state.queues.map(q => (
            <div key={q.id} className="queue-mini">
              <span className="queue-name">{q.name}</span>
              <span className={`queue-wait ${waitClass(q.waitTimeMinutes)}`}>
                {Math.round(q.waitTimeMinutes)}m {trendArrow(q.trend)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

export default StatsGrid;
