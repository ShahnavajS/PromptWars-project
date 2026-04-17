// ============================================
// StadiumIQ — Main Application
// Thin auth router — delegates to AdminDashboard / Fan mode
// ============================================

import { useState, useCallback } from 'react';
import { useSimulation } from './hooks/useSimulation';
import { useSimulationStore, useZones, useQueues, useFanNotifications, useSafetyLevel } from './store/simulationStore';
import FanPreview from './components/FanPreview';
import AIChat from './components/AIChat';
import AuthGate from './components/AuthGate';
import AdminDashboard from './components/AdminDashboard';
import { signOutAdmin } from './services/firebase';

function FanMode() {
  const notifications = useFanNotifications();
  const zones = useZones();
  const queues = useQueues();
  const safetyLevel = useSafetyLevel();

  return (
    <div className="fullscreen-fan">
      <FanPreview
        notifications={notifications}
        zones={zones}
        queues={queues}
        safetyLevel={safetyLevel}
        onClose={() => {}}
        isStandalone={true}
      />
      <AIChat />
    </div>
  );
}

function App() {
  // Initialize simulation engine (writes to Zustand store)
  const { isRunning, triggerEvent, deployIncentive, toggleSimulation } = useSimulation();
  const [authMode, setAuthMode] = useState<'fan' | 'admin' | null>(null);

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

  if (authMode === 'fan') {
    return <FanMode />;
  }

  return (
    <AdminDashboard
      onLogout={handleLogout}
      triggerEvent={triggerEvent}
      deployIncentive={deployIncentive}
      toggleSimulation={toggleSimulation}
      isRunning={isRunning}
    />
  );
}

export default App;
