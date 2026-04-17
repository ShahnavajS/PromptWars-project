// ============================================
// StadiumIQ — Multi-Agent AI System
// 5 specialized agents + orchestrator
// ============================================

import type { Zone, QueuePoint, AgentAlert, AgentStatus, FlashIncentive, FanNotification, ScenarioEvent } from './types';

let alertIdCounter = 0;
let fanNotifCounter = 0;
let incentiveCounter = 0;

function uid(prefix: string): string {
  return `${prefix}-${++alertIdCounter}-${Date.now()}`;
}

// ── Helper: Density description ──────────────────────────────────

function densityLabel(d: number): string {
  if (d < 0.3) return 'Low';
  if (d < 0.5) return 'Moderate';
  if (d < 0.7) return 'Elevated';
  if (d < 0.85) return 'High';
  return 'Critical';
}

// ══════════════════════════════════════════════════════════════════
// AGENT 1: Crowd Flow Agent 🔴
// ══════════════════════════════════════════════════════════════════

export function runCrowdAgent(zones: Zone[], tickCount: number): { alerts: AgentAlert[]; status: AgentStatus } {
  const alerts: AgentAlert[] = [];
  let worstStatus: 'active' | 'alert' | 'critical' = 'active';
  let lastAction = `Monitoring ${zones.length} zones`;

  for (const zone of zones) {
    if (zone.type === 'field') continue;

    if (zone.density > 0.88 && zone.trend === 'rising' && Math.random() < 0.4) {
      alerts.push({
        id: uid('crowd'),
        timestamp: Date.now(),
        agent: 'crowd',
        severity: 'critical',
        title: `Crush Risk: ${zone.name}`,
        message: `${zone.name} at ${Math.round(zone.density * 100)}% and rising. Predicted breach in ~5 min. Redistribute to adjacent zones immediately.`,
        zoneId: zone.id,
        actionable: true,
        action: { label: 'Auto-Reroute', type: 'reroute' },
      });
      worstStatus = 'critical';
      lastAction = `CRITICAL: ${zone.name} crush risk detected`;
    } else if (zone.density > 0.72 && Math.random() < 0.15) {
      alerts.push({
        id: uid('crowd'),
        timestamp: Date.now(),
        agent: 'crowd',
        severity: 'warning',
        title: `${densityLabel(zone.density)} Density: ${zone.name}`,
        message: `${zone.name} at ${Math.round(zone.density * 100)}% capacity. Trend: ${zone.trend}. Monitor for escalation.`,
        zoneId: zone.id,
        actionable: false,
      });
      if (worstStatus === 'active') worstStatus = 'alert';
      lastAction = `Tracking elevated density in ${zone.name}`;
    }
  }

  // Periodic health check
  if (alerts.length === 0 && tickCount % 8 === 0) {
    const avgDensity = zones.filter(z => z.type !== 'field').reduce((s, z) => s + z.density, 0) / zones.filter(z => z.type !== 'field').length;
    alerts.push({
      id: uid('crowd'),
      timestamp: Date.now(),
      agent: 'crowd',
      severity: 'info',
      title: 'Zone Scan Complete',
      message: `Average stadium density: ${Math.round(avgDensity * 100)}%. All zones within safe operating range.`,
      actionable: false,
    });
    lastAction = `Routine scan — avg density ${Math.round(avgDensity * 100)}%`;
  }

  return {
    alerts,
    status: {
      id: 'crowd',
      name: 'Crowd Flow Agent',
      status: worstStatus,
      lastAction,
      decisionsCount: alertIdCounter,
      color: '#3b82f6',
    },
  };
}

// ══════════════════════════════════════════════════════════════════
// AGENT 2: Queue Agent 🟡
// ══════════════════════════════════════════════════════════════════

export function runQueueAgent(queues: QueuePoint[], _zones: Zone[], tickCount: number): { alerts: AgentAlert[]; status: AgentStatus; incentives: FlashIncentive[] } {
  const alerts: AgentAlert[] = [];
  const incentives: FlashIncentive[] = [];
  let worstStatus: 'active' | 'alert' | 'critical' = 'active';
  let lastAction = `Monitoring ${queues.length} service points`;

  // Find wait time imbalances by type
  const byType = new Map<string, QueuePoint[]>();
  for (const q of queues) {
    const list = byType.get(q.type) || [];
    list.push(q);
    byType.set(q.type, list);
  }

  for (const [type, points] of byType) {
    const sorted = [...points].sort((a, b) => a.waitTimeMinutes - b.waitTimeMinutes);
    const fastest = sorted[0];
    const slowest = sorted[sorted.length - 1];
    const diff = slowest.waitTimeMinutes - fastest.waitTimeMinutes;

    if (diff > 7 && Math.random() < 0.25) {
      alerts.push({
        id: uid('queue'),
        timestamp: Date.now(),
        agent: 'queue',
        severity: 'warning',
        title: `${type.charAt(0).toUpperCase() + type.slice(1)} Queue Imbalance`,
        message: `${slowest.name}: ${Math.round(slowest.waitTimeMinutes)} min wait vs ${fastest.name}: ${Math.round(fastest.waitTimeMinutes)} min. Redirect fans for ${Math.round(diff)} min savings.`,
        zoneId: slowest.zoneId,
        actionable: true,
        action: { label: 'Deploy Incentive', type: 'incentive' },
      });
      worstStatus = 'alert';
      lastAction = `Imbalance detected: ${type} (${Math.round(diff)} min gap)`;

      // Generate incentive suggestion
      incentives.push({
        id: `incentive-${++incentiveCounter}`,
        sourceQueue: slowest.name,
        targetQueue: fastest.name,
        discount: Math.round(15 + diff),
        message: `${Math.round(incentives.length > 0 ? 20 : 15)}% off at ${fastest.name} — save ${Math.round(diff)} min!`,
        deployed: false,
        estimatedRedirect: Math.round(30 + diff * 5),
        fanResponse: 0,
      });
    }

    // Excessive wait alert
    if (slowest.waitTimeMinutes > 14 && Math.random() < 0.2) {
      alerts.push({
        id: uid('queue'),
        timestamp: Date.now(),
        agent: 'queue',
        severity: 'warning',
        title: `Excessive Wait: ${slowest.name}`,
        message: `Wait time at ${slowest.name} exceeds ${Math.round(slowest.waitTimeMinutes)} min. ${slowest.queueLength} people in queue. Consider deploying additional staff.`,
        zoneId: slowest.zoneId,
        actionable: true,
        action: { label: 'Dispatch Staff', type: 'dispatch' },
      });
    }
  }

  // Periodic summary
  if (alerts.length === 0 && tickCount % 6 === 0) {
    const avgWait = queues.reduce((s, q) => s + q.waitTimeMinutes, 0) / queues.length;
    alerts.push({
      id: uid('queue'),
      timestamp: Date.now(),
      agent: 'queue',
      severity: 'info',
      title: 'Queue Status Normal',
      message: `Average wait across all points: ${avgWait.toFixed(1)} min. All queues within acceptable range.`,
      actionable: false,
    });
    lastAction = `Avg wait: ${avgWait.toFixed(1)} min — nominal`;
  }

  return {
    alerts,
    status: {
      id: 'queue',
      name: 'Queue Agent',
      status: worstStatus,
      lastAction,
      decisionsCount: incentiveCounter,
      color: '#f59e0b',
    },
    incentives,
  };
}

// ══════════════════════════════════════════════════════════════════
// AGENT 3: Safety Agent 🔴 (Override Authority)
// ══════════════════════════════════════════════════════════════════

export function runSafetyAgent(zones: Zone[], activeScenario: ScenarioEvent | null): { alerts: AgentAlert[]; status: AgentStatus } {
  const alerts: AgentAlert[] = [];
  let worstStatus: 'active' | 'alert' | 'critical' = 'active';
  let lastAction = 'All clear — passive monitoring';

  // Check for crush risk (density > 0.9 and rising)
  for (const zone of zones) {
    if (zone.density > 0.9 && zone.trend === 'rising') {
      alerts.push({
        id: uid('safety'),
        timestamp: Date.now(),
        agent: 'safety',
        severity: 'critical',
        title: `⚠ SAFETY OVERRIDE: ${zone.name}`,
        message: `CRUSH RISK IMMINENT. ${zone.name} at ${Math.round(zone.density * 100)}% with positive compression rate. All routing into this zone SUSPENDED. Emergency staff auto-dispatched.`,
        zoneId: zone.id,
        actionable: true,
        action: { label: 'Initiate Evacuation', type: 'evacuate' },
      });
      worstStatus = 'critical';
      lastAction = `OVERRIDE ACTIVE: ${zone.name} lockdown`;
    }
  }

  // Scenario-triggered alerts
  if (activeScenario === 'medical-emergency' && Math.random() < 0.5) {
    alerts.push({
      id: uid('safety'),
      timestamp: Date.now(),
      agent: 'safety',
      severity: 'critical',
      title: '🚑 Medical Emergency Active',
      message: 'Medical team dispatched to North Stand Section 112. Perimeter secured. All routing diverted around incident zone. ETA: 90 seconds.',
      zoneId: 'north-stand',
      actionable: true,
      action: { label: 'View Incident', type: 'dispatch' },
    });
    worstStatus = 'critical';
    lastAction = 'MEDICAL RESPONSE: North Stand Sec 112';
  }

  if (activeScenario === 'crowd-fight' && Math.random() < 0.5) {
    alerts.push({
      id: uid('safety'),
      timestamp: Date.now(),
      agent: 'safety',
      severity: 'critical',
      title: '🛡 Security Alert: SE Corner',
      message: 'Aggressive behavior detected via CV anomaly. Security team dispatched (3 personnel). Zone routing restricted pending resolution.',
      zoneId: 'se-corner',
      actionable: true,
      action: { label: 'Dispatch Security', type: 'dispatch' },
    });
    worstStatus = 'critical';
    lastAction = 'SECURITY: Fight detected in SE Corner';
  }

  return {
    alerts,
    status: {
      id: 'safety',
      name: 'Safety Agent',
      status: worstStatus,
      lastAction,
      decisionsCount: alerts.length,
      color: '#ef4444',
    },
  };
}

// ══════════════════════════════════════════════════════════════════
// AGENT 4: Navigation Agent 🟡
// ══════════════════════════════════════════════════════════════════

export function runNavigationAgent(zones: Zone[], tickCount: number): { alerts: AgentAlert[]; status: AgentStatus } {
  const alerts: AgentAlert[] = [];
  let worstStatus: 'active' | 'alert' | 'critical' = 'active';
  let lastAction = 'Computing optimal routes';

  const gates = zones.filter(z => z.type === 'gate');
  const congestedGates = gates.filter(g => g.density > 0.7);
  const clearGates = gates.filter(g => g.density < 0.4);

  if (congestedGates.length > 0 && clearGates.length > 0 && Math.random() < 0.2) {
    const worst = congestedGates.sort((a, b) => b.density - a.density)[0];
    const best = clearGates.sort((a, b) => a.density - b.density)[0];

    alerts.push({
      id: uid('nav'),
      timestamp: Date.now(),
      agent: 'navigation',
      severity: 'info',
      title: `Route Optimization Available`,
      message: `${worst.name} congested (${Math.round(worst.density * 100)}%). Rerouting fans to ${best.name} (${Math.round(best.density * 100)}%). Estimated time savings: ${Math.round(8 + (worst.density - best.density) * 15)} min per fan.`,
      zoneId: worst.id,
      actionable: true,
      action: { label: 'Push Reroute', type: 'reroute' },
    });
    worstStatus = 'alert';
    lastAction = `Reroute: ${worst.shortName} → ${best.shortName}`;
  }

  // Periodic optimal path summary
  if (alerts.length === 0 && tickCount % 10 === 0) {
    const optimalGate = gates.sort((a, b) => a.density - b.density)[0];
    alerts.push({
      id: uid('nav'),
      timestamp: Date.now(),
      agent: 'navigation',
      severity: 'info',
      title: 'Optimal Exit Computed',
      message: `Current fastest exit: ${optimalGate.name} (${Math.round(optimalGate.density * 100)}% load). Active route computations: ${Math.round(1200 + Math.random() * 800)} fan pathways.`,
      actionable: false,
    });
    lastAction = `Optimal exit: ${optimalGate.name}`;
  }

  return {
    alerts,
    status: {
      id: 'navigation',
      name: 'Navigation Agent',
      status: worstStatus,
      lastAction,
      decisionsCount: Math.round(1200 + Math.random() * 800),
      color: '#8b5cf6',
    },
  };
}

// ══════════════════════════════════════════════════════════════════
// AGENT 5: Experience Agent 🟢
// ══════════════════════════════════════════════════════════════════

export function runExperienceAgent(
  zones: Zone[],
  queues: QueuePoint[],
  activeScenario: ScenarioEvent | null,
  tickCount: number
): { alerts: AgentAlert[]; status: AgentStatus; fanNotifications: FanNotification[] } {
  const alerts: AgentAlert[] = [];
  const fanNotifications: FanNotification[] = [];
  let lastAction = 'Personalizing fan experience';

  // Generate fan-facing notifications based on conditions
  const fastestFood = [...queues.filter(q => q.type === 'food')].sort((a, b) => a.waitTimeMinutes - b.waitTimeMinutes)[0];
  const slowestFood = [...queues.filter(q => q.type === 'food')].sort((a, b) => b.waitTimeMinutes - a.waitTimeMinutes)[0];

  if (slowestFood && fastestFood && (slowestFood.waitTimeMinutes - fastestFood.waitTimeMinutes) > 6 && Math.random() < 0.1) {
    fanNotifications.push({
      id: `fan-${++fanNotifCounter}`,
      timestamp: Date.now(),
      type: 'incentive',
      title: 'Skip the Line! 🍔',
      message: `${fastestFood.name} has just a ${Math.round(fastestFood.waitTimeMinutes)}-min wait vs ${Math.round(slowestFood.waitTimeMinutes)} min nearby. Tap for the fastest route.`,
      cta: 'Get Directions',
    });
    lastAction = 'Sent food redirect to 847 fans';
  }

  // Safety notification
  if (activeScenario === 'medical-emergency' && Math.random() < 0.3) {
    fanNotifications.push({
      id: `fan-${++fanNotifCounter}`,
      timestamp: Date.now(),
      type: 'safety',
      title: 'Route Updated 🔄',
      message: 'An area near your section has been temporarily restricted. Your route has been automatically updated for your safety.',
      cta: 'View Updated Route',
    });
    lastAction = 'Safety reroute sent to affected fans';
  }

  // Optimal restroom
  const fastestRestroom = [...queues.filter(q => q.type === 'restroom')].sort((a, b) => a.waitTimeMinutes - b.waitTimeMinutes)[0];
  if (fastestRestroom && fastestRestroom.waitTimeMinutes < 3 && tickCount % 12 === 0) {
    fanNotifications.push({
      id: `fan-${++fanNotifCounter}`,
      timestamp: Date.now(),
      type: 'info',
      title: 'Restrooms Available 🚻',
      message: `${fastestRestroom.name} has virtually no wait right now (${Math.round(fastestRestroom.waitTimeMinutes)} min). Great time to go!`,
      cta: 'Navigate There',
    });
  }

  // Gate recommendation
  const clearestGate = zones.filter(z => z.type === 'gate').sort((a, b) => a.density - b.density)[0];
  if (clearestGate && clearestGate.density < 0.35 && tickCount % 15 === 0) {
    fanNotifications.push({
      id: `fan-${++fanNotifCounter}`,
      timestamp: Date.now(),
      type: 'route',
      title: 'Fast Exit Available 🚪',
      message: `${clearestGate.name} is nearly empty. Use it to skip the crowd when you're ready to leave.`,
      cta: 'Set as Exit',
    });
  }

  if (fanNotifications.length > 0 && Math.random() < 0.2) {
    alerts.push({
      id: uid('exp'),
      timestamp: Date.now(),
      agent: 'experience',
      severity: 'info',
      title: `Fan Notifications Sent`,
      message: `Delivered ${Math.round(200 + Math.random() * 600)} personalized notifications. Rate limiter active: max 1 per 10 min per fan.`,
      actionable: false,
    });
  }

  return {
    alerts,
    status: {
      id: 'experience',
      name: 'Experience Agent',
      status: 'active',
      lastAction,
      decisionsCount: fanNotifCounter,
      color: '#10b981',
    },
    fanNotifications,
  };
}

// ══════════════════════════════════════════════════════════════════
// ORCHESTRATOR — Coordinates all agents
// ══════════════════════════════════════════════════════════════════

export interface OrchestratorResult {
  alerts: AgentAlert[];
  agentStatuses: AgentStatus[];
  incentives: FlashIncentive[];
  fanNotifications: FanNotification[];
  safetyLevel: 'normal' | 'elevated' | 'critical';
}

export interface AgentConfig {
  crowdSpikeThreshold: number;
}

const DEFAULT_AGENT_CONFIG: AgentConfig = {
  crowdSpikeThreshold: 0.85,
};

export function orchestrate(
  zones: Zone[],
  queues: QueuePoint[],
  activeScenario: ScenarioEvent | null,
  tickCount: number,
  config: Partial<AgentConfig> = {}
): OrchestratorResult {
  const agentConfig = { ...DEFAULT_AGENT_CONFIG, ...config };

  // Run each agent
  const crowd = runCrowdAgent(zones, tickCount);
  const queue = runQueueAgent(queues, zones, tickCount);
  const safety = runSafetyAgent(zones, activeScenario);
  const navigation = runNavigationAgent(zones, tickCount);
  const experience = runExperienceAgent(zones, queues, activeScenario, tickCount);

  // Merge alerts (safety first, then by severity)
  const allAlerts = [
    ...safety.alerts,
    ...crowd.alerts,
    ...queue.alerts,
    ...navigation.alerts,
    ...experience.alerts,
  ];

  // Determine safety level
  let safetyLevel: 'normal' | 'elevated' | 'critical' = 'normal';
  const hasHighDensityZone = zones.some(z => z.type !== 'field' && z.density > agentConfig.crowdSpikeThreshold);
  if (safety.status.status === 'critical' || activeScenario === 'medical-emergency' || activeScenario === 'crowd-fight') {
    safetyLevel = 'critical';
  } else if (hasHighDensityZone || crowd.status.status === 'alert' || allAlerts.some(a => a.severity === 'warning')) {
    safetyLevel = 'elevated';
  }

  return {
    alerts: allAlerts,
    agentStatuses: [crowd.status, queue.status, safety.status, navigation.status, experience.status],
    incentives: queue.incentives,
    fanNotifications: experience.fanNotifications,
    safetyLevel,
  };
}
