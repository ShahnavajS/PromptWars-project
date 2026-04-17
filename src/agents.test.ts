// ============================================
// StadiumIQ — Agent Orchestrator Tests
// ============================================

import { describe, it, expect } from 'vitest';
import { runCrowdAgent, runSafetyAgent, runQueueAgent, orchestrate } from './agents';
import { INITIAL_ZONES, INITIAL_QUEUES } from './simulation';
import type { Zone, QueuePoint } from './types';

function createZone(overrides: Partial<Zone>): Zone {
  return {
    id: 'test-zone',
    name: 'Test Zone',
    shortName: 'TZ',
    type: 'stand',
    capacity: 10000,
    currentOccupancy: 5000,
    density: 0.5,
    trend: 'stable',
    position: { x: 0, y: 0, width: 100, height: 100 },
    ...overrides,
  };
}

describe('Crowd Agent', () => {
  it('returns active status for normal density zones', () => {
    const zones = [createZone({ density: 0.5, trend: 'stable' })];
    const result = runCrowdAgent(zones, 1);
    expect(result.status.id).toBe('crowd');
    expect(['active', 'alert']).toContain(result.status.status);
  });

  it('emits periodic health check on tick divisible by 8', () => {
    const zones = [createZone({ density: 0.3, trend: 'stable' })];
    const result = runCrowdAgent(zones, 8);
    const infoAlerts = result.alerts.filter(a => a.severity === 'info');
    expect(infoAlerts.length).toBeGreaterThanOrEqual(1);
    expect(infoAlerts[0].title).toBe('Zone Scan Complete');
  });
});

describe('Safety Agent', () => {
  it('returns critical status when zone density > 0.9 and rising', () => {
    const zones = [createZone({ density: 0.95, trend: 'rising' })];
    const result = runSafetyAgent(zones, null);
    expect(result.status.status).toBe('critical');
    expect(result.alerts.length).toBeGreaterThan(0);
    expect(result.alerts[0].severity).toBe('critical');
    expect(result.alerts[0].actionable).toBe(true);
  });

  it('returns active status for safe zones', () => {
    const zones = [createZone({ density: 0.5, trend: 'stable' })];
    const result = runSafetyAgent(zones, null);
    expect(result.status.status).toBe('active');
  });

  it('triggers medical response for medical-emergency scenario', () => {
    const zones = [createZone({ id: 'north-stand', density: 0.5, trend: 'stable' })];
    // Run multiple times since it has Math.random() < 0.5
    let foundMedical = false;
    for (let i = 0; i < 50; i++) {
      const result = runSafetyAgent(zones, 'medical-emergency');
      if (result.alerts.some(a => a.title.includes('Medical'))) {
        foundMedical = true;
        expect(result.status.status).toBe('critical');
        break;
      }
    }
    expect(foundMedical).toBe(true);
  });
});

describe('Queue Agent', () => {
  it('detects wait time imbalances', () => {
    const queues: QueuePoint[] = [
      { id: 'food-1', name: 'Food A', type: 'food', zoneId: 'z1', waitTimeMinutes: 2, queueLength: 7, maxCapacity: 40, trend: 'stable' },
      { id: 'food-2', name: 'Food B', type: 'food', zoneId: 'z2', waitTimeMinutes: 15, queueLength: 50, maxCapacity: 40, trend: 'rising' },
    ];
    // Run many times due to random probability
    let foundImbalance = false;
    for (let i = 0; i < 50; i++) {
      const result = runQueueAgent(queues, INITIAL_ZONES, 1);
      if (result.alerts.some(a => a.title.includes('Imbalance'))) {
        foundImbalance = true;
        expect(result.incentives.length).toBeGreaterThan(0);
        break;
      }
    }
    expect(foundImbalance).toBe(true);
  });
});

describe('Orchestrator', () => {
  it('returns all 5 agent statuses', () => {
    const result = orchestrate(INITIAL_ZONES, INITIAL_QUEUES, null, 1);
    expect(result.agentStatuses).toHaveLength(5);
    expect(result.agentStatuses.map(s => s.id)).toEqual([
      'crowd', 'queue', 'safety', 'navigation', 'experience',
    ]);
  });

  it('sets safetyLevel to critical on medical-emergency scenario', () => {
    const result = orchestrate(INITIAL_ZONES, INITIAL_QUEUES, 'medical-emergency', 1);
    expect(result.safetyLevel).toBe('critical');
  });

  it('sets safetyLevel to critical on crowd-fight scenario', () => {
    const result = orchestrate(INITIAL_ZONES, INITIAL_QUEUES, 'crowd-fight', 1);
    expect(result.safetyLevel).toBe('critical');
  });

  it('returns normal safetyLevel with no active scenario and low density', () => {
    const lowDensityZones = INITIAL_ZONES.map(z => ({ ...z, density: 0.3, trend: 'stable' as const }));
    const result = orchestrate(lowDensityZones, INITIAL_QUEUES, null, 1);
    expect(['normal', 'elevated']).toContain(result.safetyLevel);
  });

  it('uses configured density threshold when setting elevated safety level', () => {
    const tunedZones = INITIAL_ZONES.map(z => ({
      ...z,
      density: z.id === 'north-stand' ? 0.65 : 0.3,
      trend: 'stable' as const,
    }));

    const result = orchestrate(tunedZones, INITIAL_QUEUES, null, 1, {
      crowdSpikeThreshold: 0.6,
    });

    expect(result.safetyLevel).toBe('elevated');
  });
});
