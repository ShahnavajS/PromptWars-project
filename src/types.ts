// ============================================
// StadiumIQ — Core Type Definitions
// ============================================

export interface ZonePosition {
  x: number;
  y: number;
  width: number;
  height: number;
  rx?: number;
}

export interface Zone {
  id: string;
  name: string;
  shortName: string;
  type: 'stand' | 'concourse' | 'gate' | 'field';
  capacity: number;
  currentOccupancy: number;
  density: number; // 0–1
  trend: 'rising' | 'stable' | 'falling';
  position: ZonePosition;
  lockdown?: boolean;
}

export interface QueuePoint {
  id: string;
  name: string;
  type: 'food' | 'merch' | 'restroom' | 'beverage';
  zoneId: string;
  waitTimeMinutes: number;
  queueLength: number;
  maxCapacity: number;
  trend: 'rising' | 'stable' | 'falling';
}

export type AgentId = 'crowd' | 'queue' | 'safety' | 'navigation' | 'experience';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type ActionType = 'reroute' | 'incentive' | 'dispatch' | 'evacuate' | 'notify';

export interface AgentAlert {
  id: string;
  timestamp: number;
  agent: AgentId;
  severity: AlertSeverity;
  title: string;
  message: string;
  zoneId?: string;
  actionable: boolean;
  action?: {
    label: string;
    type: ActionType;
  };
}

export interface AgentStatus {
  id: AgentId;
  name: string;
  status: 'active' | 'alert' | 'critical' | 'idle';
  lastAction: string;
  decisionsCount: number;
  color: string;
}

export interface FlashIncentive {
  id: string;
  sourceQueue: string;
  targetQueue: string;
  discount: number;
  message: string;
  deployed: boolean;
  estimatedRedirect: number;
  fanResponse: number;
}

export interface FanNotification {
  id: string;
  timestamp: number;
  type: 'route' | 'incentive' | 'safety' | 'info';
  title: string;
  message: string;
  cta?: string;
}

export type EventPhase = 'pre-game' | 'first-half' | 'halftime' | 'second-half' | 'post-game';
export type SafetyLevel = 'normal' | 'elevated' | 'critical';
export type ScenarioEvent = 'halftime-surge' | 'medical-emergency' | 'post-game-exodus' | 'crowd-fight' | 'weather-delay' | 'reset';

export interface SimulationState {
  zones: Zone[];
  queues: QueuePoint[];
  alerts: AgentAlert[];
  agentStatuses: AgentStatus[];
  incentives: FlashIncentive[];
  fanNotifications: FanNotification[];
  totalPopulation: number;
  totalCapacity: number;
  capacityPercent: number;
  eventPhase: EventPhase;
  elapsedSeconds: number;
  safetyLevel: SafetyLevel;
  activeScenario: ScenarioEvent | null;
  tickCount: number;
}
