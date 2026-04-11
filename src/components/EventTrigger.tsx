// ============================================
// StadiumIQ — Event Trigger Panel
// Simulate real-world scenarios
// ============================================

import React from 'react';
import { Zap, ShieldAlert, Users, Swords, CloudRain, RotateCcw } from 'lucide-react';
import type { ScenarioEvent } from '../types';

interface EventTriggerProps {
  activeScenario: ScenarioEvent | null;
  onTrigger: (event: ScenarioEvent) => void;
}

const EVENTS: { id: ScenarioEvent; label: string; icon: React.ReactNode; danger?: boolean }[] = [
  { id: 'halftime-surge', label: 'Halftime Surge', icon: <Users size={12} /> },
  { id: 'medical-emergency', label: 'Medical Emergency', icon: <ShieldAlert size={12} />, danger: true },
  { id: 'post-game-exodus', label: 'Post-Game Exodus', icon: <Zap size={12} /> },
  { id: 'crowd-fight', label: 'Crowd Fight', icon: <Swords size={12} />, danger: true },
  { id: 'weather-delay', label: 'Weather Delay', icon: <CloudRain size={12} /> },
  { id: 'reset', label: 'Reset', icon: <RotateCcw size={12} /> },
];

const EventTrigger: React.FC<EventTriggerProps> = ({ activeScenario, onTrigger }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
      <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-dim)' }}>
        Scenario Triggers
      </div>
      <div className="event-triggers">
        {EVENTS.map(evt => (
          <button
            key={evt.id}
            className={`event-btn ${evt.danger ? 'danger' : ''} ${activeScenario === evt.id ? 'active' : ''}`}
            onClick={() => onTrigger(evt.id)}
          >
            {evt.icon} {evt.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export default EventTrigger;
