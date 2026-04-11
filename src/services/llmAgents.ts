// ============================================
// StadiumIQ — LLM AI Agent Implementations
// Real-world implementation of the 5 multi-agent prompts
// powered by Gemini 2.0 Flash + Structured JSON Outputs
// ============================================

import { GoogleGenerativeAI, Schema, Type } from '@google/generative-ai';
import type { Zone, QueuePoint } from '../types';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const MODEL_NAME = 'gemini-2.0-flash';

function getModel() {
  if (!GEMINI_API_KEY) {
    console.warn('[LLM Agents] No Gemini API key found. Returning mock client.');
    return null;
  }
  return new GoogleGenerativeAI(GEMINI_API_KEY).getGenerativeModel({ model: MODEL_NAME });
}

// ============================================================================
// 1. CROWD AGENT
// Detects density anomalies and crush risks using strict JSON schema
// ============================================================================

const crowdSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    anomalies: {
      type: Type.ARRAY,
      description: 'List of zones that are exhibiting unusual density or crush risks.',
      items: {
        type: Type.OBJECT,
        properties: {
          zone_id: { type: Type.STRING },
          risk_level: { type: Type.STRING, enum: ['low', 'medium', 'high', 'critical'] },
          reason: { type: Type.STRING },
        },
        required: ['zone_id', 'risk_level', 'reason']
      }
    },
    global_status: { type: Type.STRING, enum: ['stable', 'warning', 'critical'] }
  },
  required: ['anomalies', 'global_status']
};

export async function runCrowdAgentLLM(zones: Zone[]) {
  const model = getModel();
  if (!model) return null;

  // Minify input to save tokens
  const payload = zones.map(z => ({
    id: z.id,
    density: Math.round(z.density * 100),
    trend: z.trend
  }));

  const prompt = `You are the StadiumIQ Crowd Agent.
Task: Analyze the provided density map and identify crush risk anomalies.
Constraints: Output strict JSON. Flag any zone > 85% density as "high" risk.

Zone Data:
${JSON.stringify(payload, null, 2)}`;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2, // Deterministic
        responseMimeType: 'application/json',
        responseSchema: crowdSchema,
      }
    });
    return JSON.parse(result.response.text());
  } catch (e) {
    console.error('Crowd Agent Failed:', e);
    return null;
  }
}

// ============================================================================
// 2. QUEUE AGENT
// Generates flash incentives to balance loads
// ============================================================================

const queueSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    incentive_warranted: { type: Type.BOOLEAN },
    source_queue_id: { type: Type.STRING, description: 'The crowded queue to pull fans FROM' },
    target_queue_id: { type: Type.STRING, description: 'The empty queue to push fans TO' },
    discount_percentage: { type: Type.NUMBER, description: 'Discount amount (10-25)' },
    push_message: { type: Type.STRING, description: 'Catchy CTA for the fan' }
  },
  required: ['incentive_warranted']
};

export async function runQueueAgentLLM(queues: QueuePoint[]) {
  const model = getModel();
  if (!model) return null;

  const payload = queues.map(q => ({
    id: q.id,
    type: q.type,
    wait_time_minutes: q.waitTimeMinutes
  }));

  const prompt = `You are the StadiumIQ Queue Agent.
Task: Compare queues of similar types (e.g. food vs food). If wait time delta > 5 minutes, generate a targeted flash discount to move fans to the shorter line.

Queue Data:
${JSON.stringify(payload, null, 2)}`;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseSchema: queueSchema,
      }
    });
    return JSON.parse(result.response.text());
  } catch (e) {
    console.error('Queue Agent Failed:', e);
    return null;
  }
}

// ============================================================================
// 3. SAFETY AGENT
// Highest priority constraint solver. Decides if a lockdown is needed.
// ============================================================================

const safetySchema: Schema = {
  type: Type.OBJECT,
  properties: {
    lockdown_required: { type: Type.BOOLEAN },
    evacuation_zone: { type: Type.STRING },
    summary: { type: Type.STRING, description: '2 sentence executive summary' },
    security_recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    },
    risk_level: { type: Type.STRING, enum: ['low', 'moderate', 'high', 'critical'] }
  },
  required: ['lockdown_required', 'summary', 'security_recommendations', 'risk_level']
};

export async function runSafetyAgentLLM(incidentType: string, zone: Zone) {
  const model = getModel();
  if (!model) return null;

  const prompt = `You are the StadiumIQ Safety Agent.
Context: An incident trigger has been received.
Task: Assess the incident, declare a lockdown state if necessary, and generate 3 concrete action recommendations for security personnel.
Constraints: Prioritize human safety above all routing or economic metrics.

Incident Type: ${incidentType}
Affected Zone: ${zone.name} (Density: ${Math.round(zone.density * 100)}%)`;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1, // Highly deterministic for safety
        responseMimeType: 'application/json',
        responseSchema: safetySchema,
      }
    });
    return JSON.parse(result.response.text());
  } catch (e) {
    console.error('Safety Agent Failed:', e);
    return null;
  }
}

// ============================================================================
// 4. EXPERIENCE AGENT
// Generates empathetic, personalized push notification text for fans.
// ============================================================================

const experienceSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    message: { type: Type.STRING, description: 'Friendly, helpful 1-2 sentence message.' },
    cta_text: { type: Type.STRING, description: 'Max 15 chars, e.g. "Got it", "Redeem"' }
  },
  required: ['title', 'message', 'cta_text']
};

export async function runExperienceAgentLLM(systemAction: string, reason: string) {
  const model = getModel();
  if (!model) return null;

  const prompt = `You are the StadiumIQ Experience Agent.
Task: Translate system alerts into fan-friendly mobile push notifications.
Context: You must ensure the user does not panic during safety incidents, and feels valued during incentive pushes.

System Action to Translate: ${systemAction}
Reason/Context: ${reason}`;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7, // Higher temp for natural language variety
        responseMimeType: 'application/json',
        responseSchema: experienceSchema,
      }
    });
    return JSON.parse(result.response.text());
  } catch (e) {
    console.error('Experience Agent Failed:', e);
    return null;
  }
}
