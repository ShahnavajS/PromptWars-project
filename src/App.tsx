// ============================================
// StadiumIQ — Main Application
// Multi-Agent AI Stadium Intelligence Platform
// ============================================

import { useState, useCallback } from 'react';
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
import { useSimulation } from './hooks/useSimulation';
import StadiumMap from './components/StadiumMap';
import StatsGrid from './components/StatsGrid';
import AlertFeed from './components/AlertFeed';
import ActionPanel from './components/ActionPanel';
import EventTrigger from './components/EventTrigger';
import FanPreview from './components/FanPreview';
import IncidentReport from './components/IncidentReport';
import AIChat from './components/AIChat';
import AuthGate from './components/AuthGate';
import DemoWalkthrough from './components/DemoWalkthrough';
import { signOutAdmin } from './services/firebase';

function App() {
  const { state, isRunning, triggerEvent, deployIncentive, toggleSimulation } = useSimulation();
  const [authMode, setAuthMode] = useState<'fan' | 'admin' | null>(null);
  const [showDemo, setShowDemo] = useState(false);

  const handleLogout = useCallback(async () => {
    try {
      await signOutAdmin();
    } catch {
      // Ignore sign-out errors
    }
    setAuthMode(null);
  }, []);

  if (!authMode) {
    return <AuthGate onAuthSuccess={(role) => setAuthMode(role)} />;
  }

  // Pure Fan Mode - No Dashboard, just the Mobile PWA Interface
  if (authMode === 'fan') {
    return (
      <div className="fullscreen-fan">
        <FanPreview
          notifications={state.fanNotifications}
          zones={state.zones}
          queues={state.queues}
          safetyLevel={state.safetyLevel}
          onClose={() => {}} // Disabled close button in standalone
          isStandalone={true}
        />
        <AIChat state={state} />
      </div>
    );
  }

  // Admin Mode
  return (
    <div className="app-layout">
      {/* ── Skip Link (Accessibility) ── */}
      <a href="#main-content" className="skip-link">Skip to main content</a>

      {/* ── Sidebar ─────────────────────────────── */}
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
          {state.agentStatuses.map(agent => (
            <div key={agent.id} className="sidebar-nav-item" style={{ fontSize: '0.73rem' }}>
              <span className={`agent-dot ${agent.status}`} />
              <span style={{ flex: 1 }}>{agent.name}</span>
              {agent.status === 'critical' && <span style={{ fontSize: '0.55rem', color: 'var(--color-danger)', fontWeight: 700 }}>!</span>}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}>
          {/* Demo Trigger */}
          <button
            className="demo-trigger-btn"
            onClick={() => setShowDemo(true)}
            aria-label="Start guided demo walkthrough"
            style={{ marginBottom: '0.75rem' }}
          >
            <Presentation size={14} /> Run Live Demo
          </button>
          <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '1px' }}>System</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Phase</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600, textTransform: 'capitalize' }}>{state.eventPhase.replace('-', ' ')}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Tick</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>#{state.tickCount}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Elapsed</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                {Math.floor(state.elapsedSeconds / 60)}:{(state.elapsedSeconds % 60).toString().padStart(2, '0')}
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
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

      {/* ── Main Content ───────────────────────── */}
      <main className="main-content" id="main-content" role="main" aria-label="Dashboard content">
        {/* Header */}
        <header className="header">
          <h2 className="header-title">
            <span className="text-gradient">Command Interface</span>
          </h2>
          <div className="header-stats">
            <div className="header-stat">
              <Users size={14} />
              <span className="value">{state.totalPopulation.toLocaleString()}</span>
              <span>({state.capacityPercent}%)</span>
            </div>
            <div className="header-stat">
              <Activity size={14} />
              <span className={`safety-badge ${state.safetyLevel}`}>
                {state.safetyLevel}
              </span>
            </div>
            {state.activeScenario && (
              <div className="header-stat" style={{ color: 'var(--color-warning)' }}>
                <Sparkles size={14} />
                <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>
                  {state.activeScenario.replace(/-/g, ' ')}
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

        {/* Content Area */}
        <div className="content-area">
          {/* Center Panel */}
          <div className="center-panel">
            {/* Stadium Map */}
            <StadiumMap zones={state.zones} />

            {/* Gemini AI Incident Report (appears on critical scenarios) */}
            <IncidentReport
              activeScenario={state.activeScenario}
              zones={state.zones}
              alerts={state.alerts}
            />

            {/* Bottom Bar: Stats + Events */}
            <div className="bottom-bar">
              <div style={{ flex: 1 }}>
                <StatsGrid state={state} />
              </div>
              <div style={{ minWidth: '280px' }}>
                <EventTrigger
                  activeScenario={state.activeScenario}
                  onTrigger={triggerEvent}
                />
              </div>
            </div>
          </div>

          {/* Right Panel */}
          <div className="right-panel">
            <AlertFeed alerts={state.alerts} />
            <ActionPanel
              incentives={state.incentives}
              agentStatuses={state.agentStatuses}
              onDeploy={deployIncentive}
            />
          </div>
        </div>
      </main>

      {/* ── AI Chat Assistant (Floating) ──────── */}
      <AIChat state={state} />

      {/* ── Demo Walkthrough (Floating) ──────── */}
      <DemoWalkthrough
        isVisible={showDemo}
        onClose={() => setShowDemo(false)}
        onTriggerEvent={triggerEvent}
      />
    </div>
  );
}

export default App;
