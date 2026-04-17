// ============================================
// StadiumIQ — Simulation Engine
// Generates realistic crowd dynamics for demo
// ============================================

import type { Zone, QueuePoint, EventPhase, ScenarioEvent } from './types';

// ── Zone Definitions (SVG positions for viewBox 0 0 800 520) ─────────

export const INITIAL_ZONES: Zone[] = [
  // Stands (main seating sections)
  { id: 'north-stand',  name: 'North Stand',  shortName: 'N',  type: 'stand', capacity: 10000, currentOccupancy: 7200, density: 0.72, trend: 'stable', position: { x: 200, y: 18,  width: 400, height: 92, rx: 6 } },
  { id: 'south-stand',  name: 'South Stand',  shortName: 'S',  type: 'stand', capacity: 10000, currentOccupancy: 6800, density: 0.68, trend: 'stable', position: { x: 200, y: 410, width: 400, height: 92, rx: 6 } },
  { id: 'east-stand',   name: 'East Stand',   shortName: 'E',  type: 'stand', capacity: 8000,  currentOccupancy: 5600, density: 0.70, trend: 'stable', position: { x: 612, y: 122, width: 170, height: 276, rx: 6 } },
  { id: 'west-stand',   name: 'West Stand',   shortName: 'W',  type: 'stand', capacity: 8000,  currentOccupancy: 5200, density: 0.65, trend: 'stable', position: { x: 18,  y: 122, width: 170, height: 276, rx: 6 } },
  { id: 'ne-corner',    name: 'NE Corner',    shortName: 'NE', type: 'stand', capacity: 4000,  currentOccupancy: 2800, density: 0.70, trend: 'stable', position: { x: 612, y: 18,  width: 170, height: 92,  rx: 6 } },
  { id: 'nw-corner',    name: 'NW Corner',    shortName: 'NW', type: 'stand', capacity: 4000,  currentOccupancy: 2600, density: 0.65, trend: 'stable', position: { x: 18,  y: 18,  width: 170, height: 92,  rx: 6 } },
  { id: 'se-corner',    name: 'SE Corner',    shortName: 'SE', type: 'stand', capacity: 4000,  currentOccupancy: 3000, density: 0.75, trend: 'stable', position: { x: 612, y: 410, width: 170, height: 92,  rx: 6 } },
  { id: 'sw-corner',    name: 'SW Corner',    shortName: 'SW', type: 'stand', capacity: 4000,  currentOccupancy: 2400, density: 0.60, trend: 'stable', position: { x: 18,  y: 410, width: 170, height: 92,  rx: 6 } },

  // Gates (entry/exit points)
  { id: 'gate-north', name: 'Gate North', shortName: 'GN', type: 'gate', capacity: 2500, currentOccupancy: 800,  density: 0.32, trend: 'stable', position: { x: 350, y: 0,   width: 100, height: 16, rx: 4 } },
  { id: 'gate-south', name: 'Gate South', shortName: 'GS', type: 'gate', capacity: 2500, currentOccupancy: 600,  density: 0.24, trend: 'stable', position: { x: 350, y: 504, width: 100, height: 16, rx: 4 } },
  { id: 'gate-east',  name: 'Gate East',  shortName: 'GE', type: 'gate', capacity: 2500, currentOccupancy: 500,  density: 0.20, trend: 'stable', position: { x: 784, y: 210, width: 16,  height: 100, rx: 4 } },
  { id: 'gate-west',  name: 'Gate West',  shortName: 'GW', type: 'gate', capacity: 2500, currentOccupancy: 700,  density: 0.28, trend: 'stable', position: { x: 0,   y: 210, width: 16,  height: 100, rx: 4 } },
];

export const INITIAL_QUEUES: QueuePoint[] = [
  { id: 'food-north',      name: 'Food Court North',   type: 'food',     zoneId: 'north-stand', waitTimeMinutes: 4,  queueLength: 12, maxCapacity: 40, trend: 'stable' },
  { id: 'food-south',      name: 'Food Court South',   type: 'food',     zoneId: 'south-stand', waitTimeMinutes: 3,  queueLength: 9,  maxCapacity: 40, trend: 'stable' },
  { id: 'food-east',       name: 'Food Court East',    type: 'food',     zoneId: 'east-stand',  waitTimeMinutes: 5,  queueLength: 15, maxCapacity: 35, trend: 'stable' },
  { id: 'drinks-west',     name: 'Beverage Bar West',  type: 'beverage', zoneId: 'west-stand',  waitTimeMinutes: 3,  queueLength: 8,  maxCapacity: 30, trend: 'stable' },
  { id: 'restroom-north',  name: 'Restroom Block N',   type: 'restroom', zoneId: 'north-stand', waitTimeMinutes: 5,  queueLength: 18, maxCapacity: 50, trend: 'stable' },
  { id: 'restroom-south',  name: 'Restroom Block S',   type: 'restroom', zoneId: 'south-stand', waitTimeMinutes: 2,  queueLength: 6,  maxCapacity: 50, trend: 'stable' },
  { id: 'restroom-east',   name: 'Restroom Block E',   type: 'restroom', zoneId: 'east-stand',  waitTimeMinutes: 6,  queueLength: 20, maxCapacity: 45, trend: 'stable' },
  { id: 'merch-west',      name: 'Merchandise Store',  type: 'merch',    zoneId: 'west-stand',  waitTimeMinutes: 7,  queueLength: 22, maxCapacity: 35, trend: 'stable' },
];

// ── Simulation Engine ────────────────────────────────────────────

export class SimulationEngine {
  zones: Zone[];
  queues: QueuePoint[];
  eventPhase: EventPhase;
  elapsedSeconds: number;
  activeScenario: ScenarioEvent | null;
  private scenarioTicksRemaining: number;
  private tickCount: number;
  private prevDensities: Map<string, number>;

  constructor() {
    this.zones = INITIAL_ZONES.map(z => ({ ...z }));
    this.queues = INITIAL_QUEUES.map(q => ({ ...q }));
    this.eventPhase = 'first-half';
    this.elapsedSeconds = 0;
    this.activeScenario = null;
    this.scenarioTicksRemaining = 0;
    this.tickCount = 0;
    this.prevDensities = new Map();
    this.zones.forEach(z => this.prevDensities.set(z.id, z.density));
  }

  tick(): void {
    this.tickCount++;
    this.elapsedSeconds += 2;

    // Store previous densities for trend detection
    this.zones.forEach(z => this.prevDensities.set(z.id, z.density));

    // ── Update Zones ─────────────────────────────
    for (const zone of this.zones) {
      const baseNoise = (Math.random() - 0.5) * zone.capacity * 0.015;
      const waveDrift = Math.sin(this.elapsedSeconds / 40 + zone.id.length) * zone.capacity * 0.005;
      
      let scenarioEffect = 0;
      if (this.activeScenario && this.scenarioTicksRemaining > 0) {
        scenarioEffect = this.getScenarioEffect(zone);
      }

      zone.currentOccupancy += baseNoise + waveDrift + scenarioEffect;
      zone.currentOccupancy = Math.max(
        zone.capacity * 0.05,
        Math.min(zone.capacity * 0.98, zone.currentOccupancy)
      );
      zone.density = zone.currentOccupancy / zone.capacity;

      // Set trend from previous tick
      const prevDensity = this.prevDensities.get(zone.id) || zone.density;
      const delta = zone.density - prevDensity;
      if (delta > 0.01) zone.trend = 'rising';
      else if (delta < -0.01) zone.trend = 'falling';
      else zone.trend = 'stable';
    }

    // ── Update Queues ────────────────────────────
    for (const queue of this.queues) {
      const parentZone = this.zones.find(z => z.id === queue.zoneId);
      const densityFactor = parentZone ? parentZone.density : 0.5;
      
      const baseWait = 2 + densityFactor * 8; // 2–10 min base
      const noise = (Math.random() - 0.5) * 2;
      let scenarioBoost = 0;
      
      if (this.activeScenario === 'halftime-surge') {
        scenarioBoost = (queue.type === 'restroom' ? 8 : 5) * (this.scenarioTicksRemaining / 20);
      }

      const prevWait = queue.waitTimeMinutes;
      queue.waitTimeMinutes = Math.max(1, Math.min(25, baseWait + noise + scenarioBoost));
      queue.queueLength = Math.floor(queue.waitTimeMinutes * 3.5);

      if (queue.waitTimeMinutes > prevWait + 0.5) queue.trend = 'rising';
      else if (queue.waitTimeMinutes < prevWait - 0.5) queue.trend = 'falling';
      else queue.trend = 'stable';
    }

    // ── Scenario Timer ───────────────────────────
    if (this.scenarioTicksRemaining > 0) {
      this.scenarioTicksRemaining--;
      if (this.scenarioTicksRemaining <= 0) {
        this.activeScenario = null;
        this.zones.forEach(z => z.lockdown = false);
      }
    }
  }

  triggerEvent(event: ScenarioEvent): void {
    if (event === 'reset') {
      this.activeScenario = null;
      this.scenarioTicksRemaining = 0;
      // Reset all zones to baseline
      INITIAL_ZONES.forEach((iz, i) => {
        this.zones[i].currentOccupancy = iz.currentOccupancy;
        this.zones[i].density = iz.density;
        this.zones[i].lockdown = false;
      });
      INITIAL_QUEUES.forEach((iq, i) => {
        this.queues[i].waitTimeMinutes = iq.waitTimeMinutes;
        this.queues[i].queueLength = iq.queueLength;
      });
      return;
    }

    this.activeScenario = event;
    this.scenarioTicksRemaining = 20; // 40 seconds

    switch (event) {
      case 'halftime-surge':
        // People flood out of stands into concourses
        for (const zone of this.zones) {
          if (zone.type === 'stand') {
            zone.currentOccupancy *= 0.6; // People leave seats
          } else if (zone.type === 'gate') {
            zone.currentOccupancy = zone.capacity * (0.7 + Math.random() * 0.25);
          }
          zone.density = zone.currentOccupancy / zone.capacity;
        }
        // Queues spike hard
        for (const q of this.queues) {
          q.waitTimeMinutes = 10 + Math.random() * 12;
          q.queueLength = Math.floor(q.waitTimeMinutes * 4);
          q.trend = 'rising';
        }
        break;

      case 'medical-emergency': {
        // One zone goes critical
        const emergZone = this.zones.find(z => z.id === 'north-stand')!;
        emergZone.currentOccupancy = emergZone.capacity * 0.94;
        emergZone.density = 0.94;
        emergZone.trend = 'rising';
        emergZone.lockdown = true;
        // Adjacent zones also spike
        const adj = this.zones.find(z => z.id === 'ne-corner')!;
        adj.currentOccupancy = adj.capacity * 0.88;
        adj.density = 0.88;
        adj.trend = 'rising';
        break;
      }

      case 'post-game-exodus':
        // Gates max out, stands empty
        for (const zone of this.zones) {
          if (zone.type === 'gate') {
            zone.currentOccupancy = zone.capacity * (0.9 + Math.random() * 0.08);
            zone.density = zone.currentOccupancy / zone.capacity;
            zone.trend = 'rising';
          } else if (zone.type === 'stand') {
            zone.currentOccupancy *= 0.4;
            zone.density = zone.currentOccupancy / zone.capacity;
            zone.trend = 'falling';
          }
        }
        break;

      case 'crowd-fight': {
        const fightZone = this.zones.find(z => z.id === 'se-corner')!;
        fightZone.currentOccupancy = fightZone.capacity * 0.92;
        fightZone.density = 0.92;
        fightZone.trend = 'rising';
        break;
      }

      case 'weather-delay':
        // People move from exposed stands to covered areas (corners, gates)
        for (const zone of this.zones) {
          if (['north-stand', 'south-stand'].includes(zone.id)) {
            zone.currentOccupancy *= 0.5;
          } else if (zone.id.includes('corner')) {
            zone.currentOccupancy = zone.capacity * (0.8 + Math.random() * 0.15);
          }
          zone.density = zone.currentOccupancy / zone.capacity;
        }
        break;
    }
  }

  private getScenarioEffect(zone: Zone): number {
    const decay = this.scenarioTicksRemaining / 20;
    switch (this.activeScenario) {
      case 'halftime-surge':
        if (zone.type === 'gate') return zone.capacity * 0.02 * decay;
        if (zone.type === 'stand') return -zone.capacity * 0.01 * decay;
        return 0;
      case 'medical-emergency':
        if (zone.id === 'north-stand') return zone.capacity * 0.01 * decay;
        return 0;
      case 'post-game-exodus':
        if (zone.type === 'gate') return zone.capacity * 0.015 * decay;
        if (zone.type === 'stand') return -zone.capacity * 0.02 * decay;
        return 0;
      case 'crowd-fight':
        if (zone.id === 'se-corner') return zone.capacity * 0.01 * decay;
        return 0;
      default:
        return 0;
    }
  }

  getTotalPopulation(): number {
    return Math.round(this.zones.reduce((sum, z) => sum + z.currentOccupancy, 0));
  }

  getTotalCapacity(): number {
    return this.zones.reduce((sum, z) => sum + z.capacity, 0);
  }

  getTickCount(): number {
    return this.tickCount;
  }
}
