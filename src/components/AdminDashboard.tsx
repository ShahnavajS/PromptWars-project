// ============================================
// StadiumIQ — Admin Dashboard
// Extracted from App.tsx for clean separation
// Uses Zustand selectors for surgical re-renders
// ============================================

import React, { useCallback, useState } from 'react';
import {
  LayoutDashboard,
  Radio,
  Users,
  Sparkles,
  Play,
  Pause,
  Activity,
  Brain,
  LogOut,
  Presentation,
} from 'lucide-react';
import { useSimulationStore, useZones, useAlerts, useAgentStatuses, useIncentives, useActiveScenario } from '../store/simulationStore';
import StadiumMap from './StadiumMap';
import StatsGrid from './StatsGrid';
import AlertFeed from './AlertFeed';
import ActionPanel from './ActionPanel';
import EventTrigger from './EventTrigger';
import IncidentReport from './IncidentReport';
import AIChat from './AIChat';
import DemoWalkthrough from './DemoWalkthrough';
import { signOutAdmin } from '../services/firebase';
import type { ScenarioEvent } from '../types';

interface AdminDashboardProps {
  onLogout: () => void;
  triggerEvent: (event: ScenarioEvent) => void;
  deployIncentive: (id: string) => void;
  toggleSimulation: () => void;
  isRunning: boolean;
}

// ── Sidebar component (subscribes to agentStatuses, metrics) ──
const Sidebar: React.FC<{ onLogout: () => void; onShowDemo: () => void }> = React.memo(({ onLogout, onShowDemo }) => {
  const agentStatuses = useAgentStatuses();
  const eventPhase = useSimulationStore((s) => s.eventPhase);
  const tickCount = useSimulationStore((s) => s.tickCount);
  const elapsedSeconds = useSimulationStore((s) => s.elapsedSeconds);

  return (
    <aside className="sidebar" role="navigation" aria-label="Main navigation">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">
          <Radio size={18} color="white" />
        </div>
        <div>
          <h1>StadiumIQ</h1>
          <span>AI Command Center</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-nav-item active">
          <LayoutDashboard size={15} /> Live Operations
        </div>
      </nav>

      <div className="sidebar-section-title">AI Agents</div>
      <div className="sidebar-nav">
        {agentStatuses.map(agent => (
          <div key={agent.id} className="sidebar-nav-item" style={{ fontSize: '0.73rem' }}>
            <span className={`agent-dot ${agent.status}`} />
            <span style={{ flex: 1 }}>{agent.name}</span>
            {agent.status === 'critical' && <span style={{ fontSize: '0.55rem', color: 'var(--color-danger)', fontWeight: 700 }}>!</span>}
          </div>
        ))}
      </div>

      <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
        <button
          className="demo-trigger-btn"
          onClick={onShowDemo}
          aria-label="Start guided demo walkthrough"
          style={{ marginBottom: '0.75rem' }}
        >
          <Presentation size={14} /> Run Live Demo
        </button>
        <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '1px' }}>System</div>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Phase</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600, textTransform: 'capitalize' }}>{eventPhase.replace('-', ' ')}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Tick</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>#{tickCount}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Elapsed</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              {Math.floor(elapsedSeconds / 60)}:{(elapsedSeconds % 60).toString().padStart(2, '0')}
            </span>
          </div>
        </div>
        <button
          onClick={onLogout}
          style={{
            marginTop: '0.75rem',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            padding: '0.5rem',
            fontSize: '0.7rem',
            color: 'var(--text-secondary)',
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          aria-label="Sign out of admin panel"
        >
          <LogOut size={12} /> Sign Out
        </button>
      </div>
    </aside>
  );
});
Sidebar.displayName = 'Sidebar';

// ── Header (subscribes to population, safety, scenario) ──
const DashHeader: React.FC<{ isRunning: boolean; toggleSimulation: () => void }> = React.memo(({ isRunning, toggleSimulation }) => {
  const totalPopulation = useSimulationStore((s) => s.totalPopulation);
  const capacityPercent = useSimulationStore((s) => s.capacityPercent);
  const safetyLevel = useSimulationStore((s) => s.safetyLevel);
  const activeScenario = useActiveScenario();

  return (
    <header className="header">
      <h2 className="header-title">
        <span className="text-gradient">Command Interface</span>
      </h2>
      <div className="header-stats">
        <div className="header-stat">
          <Users size={14} />
          <span className="value">{totalPopulation.toLocaleString()}</span>
          <span>({capacityPercent}%)</span>
        </div>
        <div className="header-stat">
          <Activity size={14} />
          <span className={`safety-badge ${safetyLevel}`}>
            {safetyLevel}
          </span>
        </div>
        {activeScenario && (
          <div className="header-stat" style={{ color: 'var(--color-warning)' }}>
            <Sparkles size={14} />
            <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>
              {activeScenario.replace(/-/g, ' ')}
            </span>
          </div>
        )}
        <div className="header-stat" style={{ opacity: 0.7 }}>
          <Brain size={14} color="#8b5cf6" />
          <span style={{ fontSize: '0.7rem', color: '#a78bfa', fontWeight: 600 }}>Gemini AI</span>
        </div>
        <button className="sim-toggle" onClick={toggleSimulation}>
          {isRunning ? <Pause size={12} /> : <Play size={12} />}
          {isRunning ? 'Pause' : 'Resume'}
        </button>
      </div>
    </header>
  );
});
DashHeader.displayName = 'DashHeader';

// ── Main Dashboard ───────────────────────────
const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onLogout,
  triggerEvent,
  deployIncentive,
  toggleSimulation,
  isRunning,
}) => {
  const [showDemo, setShowDemo] = useState(false);

  // Zustand selectors — each component subscribes to its own slice
  const zones = useZones();
  const alerts = useAlerts();
  const incentives = useIncentives();
  const agentStatuses = useAgentStatuses();
  const activeScenario = useActiveScenario();

  const handleLogout = useCallback(async () => {
    try {
      await signOutAdmin();
    } catch {
      // Ignore sign-out errors
    }
    onLogout();
  }, [onLogout]);

  return (
    <div className="app-layout">
      {/* Skip Link (Accessibility) */}
      <a href="#main-content" className="skip-link">Skip to main content</a>

      <Sidebar onLogout={handleLogout} onShowDemo={() => setShowDemo(true)} />

      <main className="main-content" id="main-content" role="main" aria-label="Dashboard content">
        <DashHeader isRunning={isRunning} toggleSimulation={toggleSimulation} />

        <div className="content-area">
          {/* Center Panel */}
          <div className="center-panel">
            <StadiumMap zones={zones} />

            <IncidentReport
              activeScenario={activeScenario}
              zones={zones}
              alerts={alerts}
            />

            <div className="bottom-bar">
              <div style={{ flex: 1 }}>
                <StatsGrid />
              </div>
              <div style={{ minWidth: '280px' }}>
                <EventTrigger
                  activeScenario={activeScenario}
                  onTrigger={triggerEvent}
                />
              </div>
            </div>
          </div>

          {/* Right Panel */}
          <div className="right-panel">
            <AlertFeed alerts={alerts} />
            <ActionPanel
              incentives={incentives}
              agentStatuses={agentStatuses}
              onDeploy={deployIncentive}
            />
          </div>
        </div>
      </main>

      <AIChat />
      <DemoWalkthrough
        isVisible={showDemo}
        onClose={() => setShowDemo(false)}
        onTriggerEvent={triggerEvent}
      />
    </div>
  );
};

export default AdminDashboard;
