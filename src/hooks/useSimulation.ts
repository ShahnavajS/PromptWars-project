// ============================================
// StadiumIQ — Simulation Hook
// Ties engine + agents + Firebase → Zustand store
// No longer triggers monolithic React re-renders
// ============================================

import { useEffect, useRef, useCallback } from 'react';
import type { AgentAlert, FlashIncentive, FanNotification, ScenarioEvent } from '../types';
import { SimulationEngine } from '../simulation';
import { orchestrate } from '../agents';
import { pushLiveZones, pushOptimalRoute, pushIncentive, pushFanNotification, pushStadiumEvent, listenToAIDecisions, logSystemEvent, fetchSystemConfig } from '../services/firebase';
import { trace } from 'firebase/performance';
import { perf } from '../services/firebase';
import { useSimulationStore } from '../store/simulationStore';

const MAX_ALERTS = 25;
const MAX_FAN_NOTIFS = 10;
const MAX_INCENTIVES = 5;
const TICK_INTERVAL = 2000; // 2 seconds
const FIREBASE_SYNC_INTERVAL = 3; // push to Firebase every Nth tick (6s)

// Singleton engine — lives outside React lifecycle
let engineInstance: SimulationEngine | null = null;
function getEngine(): SimulationEngine {
  if (!engineInstance) {
    engineInstance = new SimulationEngine();
  }
  return engineInstance;
}

export function useSimulation() {
  const engine = getEngine();
  const alertsRef = useRef<AgentAlert[]>([]);
  const fanNotifsRef = useRef<FanNotification[]>([]);
  const incentivesRef = useRef<FlashIncentive[]>([]);
  const thresholdRef = useRef(0.85);

  // Zustand store setters (stable references — no re-render)
  const store = useSimulationStore;
  const isRunning = useSimulationStore((s) => s.isRunning);

  // Initialize store with engine data on mount
  useEffect(() => {
    store.getState().setZones(engine.zones.map(z => ({ ...z })));
    store.getState().setQueues(engine.queues.map(q => ({ ...q })));
    store.getState().setMetrics({
      totalPopulation: engine.getTotalPopulation(),
      totalCapacity: engine.getTotalCapacity(),
      capacityPercent: Math.round((engine.getTotalPopulation() / engine.getTotalCapacity()) * 100),
      eventPhase: engine.eventPhase,
      elapsedSeconds: 0,
      safetyLevel: 'normal',
      activeScenario: null,
      tickCount: 0,
    });

    // Fetch config
    fetchSystemConfig().then(config => {
      thresholdRef.current = config.threshold;
      logSystemEvent('config_loaded', { threshold: config.threshold });
    });
  }, [engine, store]);

  useEffect(() => {
    if (!isRunning) return;

    const timerWorker = new Worker(new URL('../workers/timerWorker.ts', import.meta.url), { type: 'module' });

    timerWorker.onmessage = (e) => {
      if (e.data !== 'tick') return;

      engine.tick();

      // Run the multi-agent orchestrator
      const result = orchestrate(
        engine.zones,
        engine.queues,
        engine.activeScenario,
        engine.getTickCount(),
        { crowdSpikeThreshold: thresholdRef.current }
      );

      // Accumulate alerts (newest first, capped)
      if (result.alerts.length > 0) {
        alertsRef.current = [...result.alerts, ...alertsRef.current].slice(0, MAX_ALERTS);
      }

      // Accumulate fan notifications
      if (result.fanNotifications.length > 0) {
        const newNotifs = result.fanNotifications.filter(
          n => !fanNotifsRef.current.some(existing => existing.title === n.title)
        );
        if (newNotifs.length > 0) {
          fanNotifsRef.current = [...newNotifs, ...fanNotifsRef.current].slice(0, MAX_FAN_NOTIFS);
        }
      }

      // Update incentives (keep existing deployed ones, add new suggestions)
      if (result.incentives.length > 0) {
        const existing = incentivesRef.current.filter(i => i.deployed);
        incentivesRef.current = [...existing, ...result.incentives].slice(0, MAX_INCENTIVES);
      }

      // ── Write to Zustand store (granular updates) ──
      const s = store.getState();
      s.setZones(engine.zones.map(z => ({ ...z })));
      s.setQueues(engine.queues.map(q => ({ ...q })));
      s.setAlerts([...alertsRef.current]);
      s.setAgentStatuses(result.agentStatuses);
      s.setIncentives([...incentivesRef.current]);
      s.setFanNotifications([...fanNotifsRef.current]);

      const pop = engine.getTotalPopulation();
      const cap = engine.getTotalCapacity();
      const tickCount = engine.getTickCount();

      s.setMetrics({
        totalPopulation: pop,
        totalCapacity: cap,
        capacityPercent: Math.round((pop / cap) * 100),
        eventPhase: engine.eventPhase,
        elapsedSeconds: engine.elapsedSeconds,
        safetyLevel: result.safetyLevel,
        activeScenario: engine.activeScenario,
        tickCount,
      });

      // ── Firebase Sync (throttled) ──────────────
      if (tickCount % FIREBASE_SYNC_INTERVAL === 0) {
        pushLiveZones(engine.zones);

        const gates = engine.zones.filter(z => z.type === 'gate');
        const optimalGate = gates.sort((a, b) => a.density - b.density)[0];
        if (optimalGate) {
          pushOptimalRoute(optimalGate.id, optimalGate.name, optimalGate.density);
        }
      }
    };

    timerWorker.postMessage('start');

    // ── Listen to Cloud AI Backend ──────────────
    const unsubscribeAI = listenToAIDecisions((decision) => {
      console.log('Received Backend AI Decision!', decision);

      const renderTrace = perf ? trace(perf, 'gemini_decision_received') : null;
      renderTrace?.start();

      if (decision.action === 'reroute') {
        logSystemEvent('reroute_triggered', { target: decision.target, reason: decision.reason });

        const fanNotif: FanNotification = {
          id: `ai-reroute-${Date.now()}`,
          timestamp: Date.now(),
          type: 'route',
          title: '🚨 AI Reroute Directed 🚨',
          message: `Heavy crowd detected. Safe Path calculated securely by Gemini: Proceed to ${decision.target}. Reason: ${decision.reason}`,
          cta: `Route to ${decision.target}`
        };
        fanNotifsRef.current = [fanNotif, ...fanNotifsRef.current].slice(0, MAX_FAN_NOTIFS);

        logSystemEvent('alert_received', { type: 'route', title: '🚨 AI Reroute Directed 🚨' });
      }

      renderTrace?.stop();
    });

    return () => {
      timerWorker.postMessage('stop');
      timerWorker.terminate();
      unsubscribeAI();
    };
  }, [engine, isRunning, store]);

  const triggerEvent = useCallback((event: ScenarioEvent) => {
    engine.triggerEvent(event);

    // Push incident to Firebase (triggers Gemini Cloud Function)
    if (event !== 'reset') {
      const zoneMap: Record<string, string> = {
        'medical-emergency': 'north-stand',
        'crowd-fight': 'se-corner',
        'halftime-surge': 'north-stand',
        'post-game-exodus': 'gate-north',
        'weather-delay': 'north-stand',
      };
      const zoneId = zoneMap[event] || 'north-stand';
      pushStadiumEvent('incident', zoneId, 'high', `Scenario triggered: ${event}`);
    }
  }, [engine]);

  const deployIncentive = useCallback((id: string) => {
    incentivesRef.current = incentivesRef.current.map(inc => {
      if (inc.id === id) {
        const updatedInc = { ...inc, deployed: true, fanResponse: Math.round(30 + Math.random() * 50) };

        pushIncentive(updatedInc);

        const fanNotif: FanNotification = {
          id: `fan-inc-${Date.now()}`,
          timestamp: Date.now(),
          type: 'incentive',
          title: `Smart Deal: Save ${Math.round(inc.discount)}%`,
          message: inc.message,
          cta: 'Redeem Now'
        };
        fanNotifsRef.current = [fanNotif, ...fanNotifsRef.current].slice(0, MAX_FAN_NOTIFS);

        pushFanNotification(fanNotif);

        return updatedInc;
      }
      return inc;
    });
  }, []);

  const toggleSimulation = useCallback(() => {
    store.getState().setIsRunning(!store.getState().isRunning);
  }, [store]);

  return {
    isRunning,
    triggerEvent,
    deployIncentive,
    toggleSimulation,
  };
}
