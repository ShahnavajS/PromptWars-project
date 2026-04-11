// ============================================
// StadiumIQ — Simulation Engine Tests
// ============================================

import { describe, it, expect, beforeEach } from 'vitest';
import { SimulationEngine, INITIAL_ZONES, INITIAL_QUEUES } from './simulation';

describe('SimulationEngine', () => {
  let engine: SimulationEngine;

  beforeEach(() => {
    engine = new SimulationEngine();
  });

  it('initializes with correct zone count', () => {
    expect(engine.zones).toHaveLength(INITIAL_ZONES.length);
  });

  it('initializes with correct queue count', () => {
    expect(engine.queues).toHaveLength(INITIAL_QUEUES.length);
  });

  it('calculates total population correctly', () => {
    const expectedPop = INITIAL_ZONES.reduce((sum, z) => sum + z.currentOccupancy, 0);
    expect(engine.getTotalPopulation()).toBeCloseTo(expectedPop, -1); // Allow rounding
  });

  it('calculates total capacity correctly', () => {
    const expectedCap = INITIAL_ZONES.reduce((sum, z) => sum + z.capacity, 0);
    expect(engine.getTotalCapacity()).toBe(expectedCap);
  });

  it('increments tick count after tick()', () => {
    expect(engine.getTickCount()).toBe(0);
    engine.tick();
    expect(engine.getTickCount()).toBe(1);
    engine.tick();
    expect(engine.getTickCount()).toBe(2);
  });

  it('increments elapsed time by 2s per tick', () => {
    engine.tick();
    expect(engine.elapsedSeconds).toBe(2);
    engine.tick();
    expect(engine.elapsedSeconds).toBe(4);
  });

  it('density stays within bounds [0.05, 0.98]', () => {
    // Run many ticks to test bounds
    for (let i = 0; i < 100; i++) {
      engine.tick();
    }
    for (const zone of engine.zones) {
      expect(zone.density).toBeGreaterThanOrEqual(0.05);
      expect(zone.density).toBeLessThanOrEqual(0.98);
    }
  });

  it('queue wait times stay within bounds [1, 25]', () => {
    for (let i = 0; i < 100; i++) {
      engine.tick();
    }
    for (const queue of engine.queues) {
      expect(queue.waitTimeMinutes).toBeGreaterThanOrEqual(1);
      expect(queue.waitTimeMinutes).toBeLessThanOrEqual(25);
    }
  });

  describe('triggerEvent', () => {
    it('sets activeScenario for halftime-surge', () => {
      engine.triggerEvent('halftime-surge');
      expect(engine.activeScenario).toBe('halftime-surge');
    });

    it('sets activeScenario for medical-emergency', () => {
      engine.triggerEvent('medical-emergency');
      expect(engine.activeScenario).toBe('medical-emergency');
      // North stand should be at very high density
      const ns = engine.zones.find(z => z.id === 'north-stand')!;
      expect(ns.density).toBeGreaterThan(0.9);
      expect(ns.lockdown).toBe(true);
    });

    it('sets activeScenario for crowd-fight', () => {
      engine.triggerEvent('crowd-fight');
      expect(engine.activeScenario).toBe('crowd-fight');
      const se = engine.zones.find(z => z.id === 'se-corner')!;
      expect(se.density).toBeGreaterThan(0.9);
    });

    it('clears scenario on reset', () => {
      engine.triggerEvent('medical-emergency');
      expect(engine.activeScenario).toBe('medical-emergency');
      engine.triggerEvent('reset');
      expect(engine.activeScenario).toBeNull();
    });

    it('reset restores initial zone densities', () => {
      engine.triggerEvent('medical-emergency');
      engine.triggerEvent('reset');
      const ns = engine.zones.find(z => z.id === 'north-stand')!;
      const initNs = INITIAL_ZONES.find(z => z.id === 'north-stand')!;
      expect(ns.density).toBeCloseTo(initNs.density, 1);
      expect(ns.lockdown).toBe(false);
    });

    it('halftime-surge spikes queue wait times', () => {
      engine.triggerEvent('halftime-surge');
      // All queues should be elevated
      for (const q of engine.queues) {
        expect(q.waitTimeMinutes).toBeGreaterThan(5);
      }
    });

    it('post-game-exodus maxes out gates', () => {
      engine.triggerEvent('post-game-exodus');
      const gates = engine.zones.filter(z => z.type === 'gate');
      for (const gate of gates) {
        expect(gate.density).toBeGreaterThan(0.8);
      }
    });
  });
});
