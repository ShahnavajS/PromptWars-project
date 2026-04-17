// ============================================
// StadiumIQ — Zustand Atomic State Store
// Eliminates monolithic useState re-render cascade
// Components subscribe ONLY to their slice
// ============================================

import { create } from 'zustand';
import type {
  Zone,
  QueuePoint,
  AgentAlert,
  AgentStatus,
  FlashIncentive,
  FanNotification,
  EventPhase,
  SafetyLevel,
  ScenarioEvent,
} from '../types';

// ── Store Shape ──────────────────────────────
interface SimulationStore {
  // Atomic slices — each component subscribes to only what it needs
  zones: Zone[];
  queues: QueuePoint[];
  alerts: AgentAlert[];
  agentStatuses: AgentStatus[];
  incentives: FlashIncentive[];
  fanNotifications: FanNotification[];

  // Scalar metrics
  totalPopulation: number;
  totalCapacity: number;
  capacityPercent: number;
  eventPhase: EventPhase;
  elapsedSeconds: number;
  safetyLevel: SafetyLevel;
  activeScenario: ScenarioEvent | null;
  tickCount: number;

  // Simulation control
  isRunning: boolean;

  // ── Granular setters (trigger re-render ONLY in subscribers) ──
  setZones: (zones: Zone[]) => void;
  setQueues: (queues: QueuePoint[]) => void;
  setAlerts: (alerts: AgentAlert[]) => void;
  setAgentStatuses: (statuses: AgentStatus[]) => void;
  setIncentives: (incentives: FlashIncentive[]) => void;
  setFanNotifications: (notifs: FanNotification[]) => void;
  setMetrics: (metrics: {
    totalPopulation: number;
    totalCapacity: number;
    capacityPercent: number;
    eventPhase: EventPhase;
    elapsedSeconds: number;
    safetyLevel: SafetyLevel;
    activeScenario: ScenarioEvent | null;
    tickCount: number;
  }) => void;
  setIsRunning: (running: boolean) => void;
}

// ── Default agent statuses ───────────────────
const DEFAULT_AGENT_STATUSES: AgentStatus[] = [
  { id: 'crowd', name: 'Crowd Flow Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#3b82f6' },
  { id: 'queue', name: 'Queue Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#f59e0b' },
  { id: 'safety', name: 'Safety Agent', status: 'idle', lastAction: 'Standby', decisionsCount: 0, color: '#ef4444' },
  { id: 'navigation', name: 'Navigation Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#8b5cf6' },
  { id: 'experience', name: 'Experience Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#10b981' },
];

// ── Create Store ─────────────────────────────
export const useSimulationStore = create<SimulationStore>((set) => ({
  // Initial state
  zones: [],
  queues: [],
  alerts: [],
  agentStatuses: DEFAULT_AGENT_STATUSES,
  incentives: [],
  fanNotifications: [],
  totalPopulation: 0,
  totalCapacity: 0,
  capacityPercent: 0,
  eventPhase: 'pre-game',
  elapsedSeconds: 0,
  safetyLevel: 'normal',
  activeScenario: null,
  tickCount: 0,
  isRunning: true,

  // Granular setters — only the specific slice triggers re-render
  setZones: (zones) => set({ zones }),
  setQueues: (queues) => set({ queues }),
  setAlerts: (alerts) => set({ alerts }),
  setAgentStatuses: (agentStatuses) => set({ agentStatuses }),
  setIncentives: (incentives) => set({ incentives }),
  setFanNotifications: (fanNotifications) => set({ fanNotifications }),
  setMetrics: (metrics) => set(metrics),
  setIsRunning: (isRunning) => set({ isRunning }),
}));

// ── Selector hooks (for surgical subscriptions) ──
export const useZones = () => useSimulationStore((s) => s.zones);
export const useQueues = () => useSimulationStore((s) => s.queues);
export const useAlerts = () => useSimulationStore((s) => s.alerts);
export const useAgentStatuses = () => useSimulationStore((s) => s.agentStatuses);
export const useIncentives = () => useSimulationStore((s) => s.incentives);
export const useFanNotifications = () => useSimulationStore((s) => s.fanNotifications);
export const useIsRunning = () => useSimulationStore((s) => s.isRunning);
export const useSafetyLevel = () => useSimulationStore((s) => s.safetyLevel);
export const useActiveScenario = () => useSimulationStore((s) => s.activeScenario);
