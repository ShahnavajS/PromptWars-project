// ============================================
// StadiumIQ — Simulation Hook
// Ties engine + agents + Firebase + Gemini → React state
// ============================================

import { useState, useEffect, useRef, useCallback } from 'react';
import type { SimulationState, AgentAlert, FlashIncentive, FanNotification, ScenarioEvent } from '../types';
import { SimulationEngine } from '../simulation';
import { orchestrate } from '../agents';
import { pushLiveZones, pushOptimalRoute, pushIncentive, pushFanNotification, pushStadiumEvent, listenToAIDecisions, logSystemEvent, fetchSystemConfig } from '../services/firebase';
import { trace } from 'firebase/performance';
import { perf } from '../services/firebase';

const MAX_ALERTS = 25;
const MAX_FAN_NOTIFS = 10;
const MAX_INCENTIVES = 5;
const TICK_INTERVAL = 2000; // 2 seconds
const FIREBASE_SYNC_INTERVAL = 3; // push to Firebase every Nth tick (6s)

function buildInitialState(engine: SimulationEngine): SimulationState {
  return {
    zones: engine.zones.map(z => ({ ...z })),
    queues: engine.queues.map(q => ({ ...q })),
    alerts: [],
    agentStatuses: [
      { id: 'crowd', name: 'Crowd Flow Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#3b82f6' },
      { id: 'queue', name: 'Queue Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#f59e0b' },
      { id: 'safety', name: 'Safety Agent', status: 'idle', lastAction: 'Standby', decisionsCount: 0, color: '#ef4444' },
      { id: 'navigation', name: 'Navigation Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#8b5cf6' },
      { id: 'experience', name: 'Experience Agent', status: 'active', lastAction: 'Initializing...', decisionsCount: 0, color: '#10b981' },
    ],
    incentives: [],
    fanNotifications: [],
    totalPopulation: engine.getTotalPopulation(),
    totalCapacity: engine.getTotalCapacity(),
    capacityPercent: Math.round((engine.getTotalPopulation() / engine.getTotalCapacity()) * 100),
    eventPhase: engine.eventPhase,
    elapsedSeconds: 0,
    safetyLevel: 'normal',
    activeScenario: null,
    tickCount: 0,
  };
}

export function useSimulation() {
  const engineRef = useRef<SimulationEngine>(new SimulationEngine());
  const alertsRef = useRef<AgentAlert[]>([]);
  const fanNotifsRef = useRef<FanNotification[]>([]);
  const incentivesRef = useRef<FlashIncentive[]>([]);

  const [state, setState] = useState<SimulationState>(() => buildInitialState(engineRef.current));
  const [isRunning, setIsRunning] = useState(true);
  const [threshold, setThreshold] = useState(0.85);

  useEffect(() => {
    fetchSystemConfig().then(config => {
      setThreshold(config.threshold);
      logSystemEvent('config_loaded', { threshold: config.threshold });
    });
  }, []);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      const engine = engineRef.current;
      engine.tick();

      // Run the multi-agent orchestrator
      const result = orchestrate(
        engine.zones,
        engine.queues,
        engine.activeScenario,
        engine.getTickCount()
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

      // Build new state
      const pop = engine.getTotalPopulation();
      const cap = engine.getTotalCapacity();
      const tickCount = engine.getTickCount();

      setState({
        zones: engine.zones.map(z => ({ ...z })),
        queues: engine.queues.map(q => ({ ...q })),
        alerts: [...alertsRef.current],
        agentStatuses: result.agentStatuses,
        incentives: [...incentivesRef.current],
        fanNotifications: [...fanNotifsRef.current],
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
        // Push zone densities for fan-side heatmap
        pushLiveZones(engine.zones);

        // Push optimal exit route
        const gates = engine.zones.filter(z => z.type === 'gate');
        const optimalGate = gates.sort((a, b) => a.density - b.density)[0];
        if (optimalGate) {
          pushOptimalRoute(optimalGate.id, optimalGate.name, optimalGate.density);
        }
      }
    }, TICK_INTERVAL);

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
      clearInterval(interval);
      unsubscribeAI();
    };
  }, [isRunning]);

  const triggerEvent = useCallback((event: ScenarioEvent) => {
    engineRef.current.triggerEvent(event);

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
  }, []);

  const deployIncentive = useCallback((id: string) => {
    incentivesRef.current = incentivesRef.current.map(inc => {
      if (inc.id === id) {
        const updatedInc = { ...inc, deployed: true, fanResponse: Math.round(30 + Math.random() * 50) };

        // Push to Firebase → Fan PWA
        pushIncentive(updatedInc);

        // Create fan notification
        const fanNotif: FanNotification = {
          id: `fan-inc-${Date.now()}`,
          timestamp: Date.now(),
          type: 'incentive',
          title: `Smart Deal: Save ${Math.round(inc.discount)}%`,
          message: inc.message,
          cta: 'Redeem Now'
        };
        fanNotifsRef.current = [fanNotif, ...fanNotifsRef.current].slice(0, MAX_FAN_NOTIFS);

        // Push fan notification to Firebase
        pushFanNotification(fanNotif);

        return updatedInc;
      }
      return inc;
    });
  }, []);

  const toggleSimulation = useCallback(() => {
    setIsRunning(r => !r);
  }, []);

  return {
    state,
    isRunning,
    triggerEvent,
    deployIncentive,
    toggleSimulation,
    threshold,
  };
}
