// ============================================
// StadiumIQ — LLM AI Agent Implementations
// Secured: All calls routed through Cloud Functions
// No API key exposed on the client
// ============================================

import { getFunctions, httpsCallable } from 'firebase/functions';
import { getApp } from 'firebase/app';
import type { Zone, QueuePoint } from '../types';

// ── Cached Cloud Function reference ──────────
let _chatFn: ReturnType<typeof httpsCallable> | null = null;

function getChatFn() {
  if (!_chatFn) {
    const functions = getFunctions(getApp());
    _chatFn = httpsCallable(functions, 'geminiChatProxy');
  }
  return _chatFn;
}

async function callProxy(prompt: string): Promise<string | null> {
  try {
    const fn = getChatFn();
    const result = await fn({ prompt, systemContext: '' });
    const data = result.data as { reply: string };
    return data.reply || null;
  } catch (e) {
    console.error('[LLM Agents] Proxy call failed:', e);
    return null;
  }
}

// ============================================================================
// 1. CROWD AGENT
// Detects density anomalies and crush risks
// ============================================================================

export async function runCrowdAgentLLM(zones: Zone[]) {
  const payload = zones.map(z => ({
    id: z.id,
    density: Math.round(z.density * 100),
    trend: z.trend,
  }));

  const prompt = `You are the StadiumIQ Crowd Agent.
Task: Analyze the provided density map and identify crush risk anomalies. Flag any zone > 85% density as "high" risk.
Output strict JSON: { "anomalies": [{"zone_id":"...","risk_level":"low|medium|high|critical","reason":"..."}], "global_status":"stable|warning|critical" }

Zone Data:
${JSON.stringify(payload, null, 2)}`;

  const reply = await callProxy(prompt);
  if (!reply) return null;

  try {
    return JSON.parse(reply);
  } catch {
    return null;
  }
}

// ============================================================================
// 2. QUEUE AGENT
// Generates flash incentives to balance loads
// ============================================================================

export async function runQueueAgentLLM(queues: QueuePoint[]) {
  const payload = queues.map(q => ({
    id: q.id,
    type: q.type,
    wait_time_minutes: q.waitTimeMinutes,
  }));

  const prompt = `You are the StadiumIQ Queue Agent.
Task: Compare queues of similar types (e.g. food vs food). If wait time delta > 5 minutes, generate a targeted flash discount to move fans to the shorter line.
Output strict JSON: { "incentive_warranted": true/false, "source_queue_id": "...", "target_queue_id": "...", "discount_percentage": 15, "push_message": "..." }

Queue Data:
${JSON.stringify(payload, null, 2)}`;

  const reply = await callProxy(prompt);
  if (!reply) return null;

  try {
    return JSON.parse(reply);
  } catch {
    return null;
  }
}

// ============================================================================
// 3. SAFETY AGENT
// Highest priority constraint solver. Decides if a lockdown is needed.
// ============================================================================

export async function runSafetyAgentLLM(incidentType: string, zone: Zone) {
  const prompt = `You are the StadiumIQ Safety Agent.
Context: An incident trigger has been received.
Task: Assess the incident, declare a lockdown state if necessary, and generate 3 concrete action recommendations for security personnel.
Constraints: Prioritize human safety above all routing or economic metrics.
Output strict JSON: { "lockdown_required": true/false, "evacuation_zone": "...", "summary": "...", "security_recommendations": ["...","...","..."], "risk_level": "low|moderate|high|critical" }

Incident Type: ${incidentType}
Affected Zone: ${zone.name} (Density: ${Math.round(zone.density * 100)}%)`;

  const reply = await callProxy(prompt);
  if (!reply) return null;

  try {
    return JSON.parse(reply);
  } catch {
    return null;
  }
}

// ============================================================================
// 4. EXPERIENCE AGENT
// Generates empathetic, personalized push notification text for fans.
// ============================================================================

export async function runExperienceAgentLLM(systemAction: string, reason: string) {
  const prompt = `You are the StadiumIQ Experience Agent.
Task: Translate system alerts into fan-friendly mobile push notifications.
Context: You must ensure the user does not panic during safety incidents, and feels valued during incentive pushes.
Output strict JSON: { "title": "...", "message": "Friendly, helpful 1-2 sentence message.", "cta_text": "Max 15 chars, e.g. Got it, Redeem" }

System Action to Translate: ${systemAction}
Reason/Context: ${reason}`;

  const reply = await callProxy(prompt);
  if (!reply) return null;

  try {
    return JSON.parse(reply);
  } catch {
    return null;
  }
}
