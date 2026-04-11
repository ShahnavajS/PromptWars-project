// ============================================
// StadiumIQ — Action Panel (Incentives + Agent Status)
// Bottom portion of right panel
// ============================================

import React from 'react';
import { Zap, Send, CheckCircle, Activity } from 'lucide-react';
import type { FlashIncentive, AgentStatus } from '../types';

interface ActionPanelProps {
  incentives: FlashIncentive[];
  agentStatuses: AgentStatus[];
  onDeploy: (id: string) => void;
}

const ActionPanel: React.FC<ActionPanelProps> = ({ incentives, agentStatuses, onDeploy }) => {
  return (
    <div className="panel-section" style={{ flex: 1 }}>
      <div className="panel-section-header">
        <h3>
          <Activity size={14} />
          Agent Actions
        </h3>
      </div>
      <div className="panel-section-body">
        {/* Agent Status Compact */}
        <div style={{ marginBottom: '0.5rem' }}>
          <div style={{ fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-dim)', padding: '0.25rem 0.5rem', marginBottom: '0.25rem' }}>
            Agent Status
          </div>
          {agentStatuses.map(agent => (
            <div key={agent.id} style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.3rem 0.5rem',
              fontSize: '0.7rem'
            }}>
              <span
                className={`agent-dot ${agent.status}`}
                style={{ '--glow-color': agent.color } as React.CSSProperties}
              />
              <span style={{ color: 'var(--text-secondary)', flex: 1, fontSize: '0.68rem' }}>{agent.name}</span>
              <span style={{ color: 'var(--text-dim)', fontSize: '0.6rem', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {agent.lastAction}
              </span>
            </div>
          ))}
        </div>

        {/* Flash Incentives */}
        {incentives.length > 0 && (
          <>
            <div style={{ fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-dim)', padding: '0.25rem 0.5rem', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Zap size={10} /> Flash Incentives
            </div>
            {incentives.slice(0, 3).map(inc => (
              <div key={inc.id} className="incentive-card">
                <div className="incentive-header">
                  <span className="incentive-title">{inc.discount}% Off Redirect</span>
                  <span style={{ fontSize: '0.6rem', color: inc.deployed ? 'var(--color-success)' : 'var(--accent-purple)' }}>
                    {inc.deployed ? '● Active' : '○ Ready'}
                  </span>
                </div>
                <div className="incentive-body">
                  Redirect from <strong>{inc.sourceQueue}</strong> → <strong>{inc.targetQueue}</strong>
                  {inc.deployed && inc.fanResponse > 0 && (
                    <div style={{ color: 'var(--color-success)', marginTop: '0.2rem', fontWeight: 600 }}>
                      ✓ {inc.fanResponse} fans redirected
                    </div>
                  )}
                </div>
                <button
                  className={`deploy-btn ${inc.deployed ? 'deployed' : 'ready'}`}
                  onClick={() => !inc.deployed && onDeploy(inc.id)}
                  disabled={inc.deployed}
                >
                  {inc.deployed ? (
                    <><CheckCircle size={12} /> Broadcast Active</>
                  ) : (
                    <><Send size={12} /> Deploy to Fans</>
                  )}
                </button>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};

export default ActionPanel;
