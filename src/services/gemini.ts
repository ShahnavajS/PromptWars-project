// ============================================
// StadiumIQ — Gemini AI Service
// Natural-language incident summaries via API
// ============================================

import type { Zone, AgentAlert } from '../types';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export interface GeminiSummary {
  summary: string;
  recommendations: string[];
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
}

/**
 * Generate a natural-language incident summary using Gemini.
 * Called ONLY on critical incidents (1-3 times per demo).
 */
export async function generateIncidentSummary(
  incidentType: string,
  affectedZone: Zone,
  recentAlerts: AgentAlert[],
): Promise<GeminiSummary> {
  if (!GEMINI_API_KEY) {
    // Fallback for demo without API key
    return generateFallbackSummary(incidentType, affectedZone);
  }

  const prompt = buildPrompt(incidentType, affectedZone, recentAlerts);

  try {
    const response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 400,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (text) {
      const parsed = JSON.parse(text);
      return {
        summary: parsed.summary || 'Incident analysis complete.',
        recommendations: parsed.recommendations || [],
        riskLevel: parsed.riskLevel || 'moderate',
      };
    }

    return generateFallbackSummary(incidentType, affectedZone);
  } catch (e) {
    console.warn('[Gemini] API call failed, using fallback:', e);
    return generateFallbackSummary(incidentType, affectedZone);
  }
}

/**
 * Generate AI-powered fan guidance message using Gemini.
 */
export async function generateFanGuidance(
  context: { currentZone: string; destination: string; congestionLevel: string }
): Promise<string> {
  if (!GEMINI_API_KEY) {
    return `Head to ${context.destination}. Current congestion near ${context.currentZone} is ${context.congestionLevel}. We'll reroute you if conditions change.`;
  }

  try {
    const prompt = `You are a helpful stadium assistant. A fan is at ${context.currentZone} heading to ${context.destination}. Congestion is ${context.congestionLevel}. Give a brief, friendly 1-2 sentence navigation tip. Be concise and helpful.`;

    const response = await fetch(`${GEMINI_ENDPOINT}?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 100 },
      }),
    });

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || `Head to ${context.destination}. We'll reroute you if needed.`;
  } catch {
    return `Head to ${context.destination}. We'll reroute you if conditions change.`;
  }
}

// ── Prompt Builder ───────────────────────────────

function buildPrompt(incidentType: string, zone: Zone, alerts: AgentAlert[]): string {
  const alertSummary = alerts
    .slice(0, 5)
    .map(a => `- [${a.severity.toUpperCase()}] ${a.title}: ${a.message}`)
    .join('\n');

  return `You are a stadium operations AI analyst for "StadiumIQ."

INCIDENT REPORT:
- Type: ${incidentType}
- Affected Zone: ${zone.name} (ID: ${zone.id})
- Current Density: ${Math.round(zone.density * 100)}%
- Occupancy: ${Math.round(zone.currentOccupancy)} / ${zone.capacity}
- Trend: ${zone.trend}
- Lockdown: ${zone.lockdown ? 'YES' : 'NO'}

RECENT AI AGENT ALERTS:
${alertSummary || 'No recent alerts.'}

Generate a JSON response with:
{
  "summary": "A 2-3 sentence executive summary of the incident and current situation.",
  "recommendations": ["Action item 1", "Action item 2", "Action item 3"],
  "riskLevel": "low|moderate|high|critical"
}

Be specific, actionable, and concise. Reference zone names and numbers.`;
}

// ── Fallback (no API key) ────────────────────────

function generateFallbackSummary(incidentType: string, zone: Zone): GeminiSummary {
  const density = Math.round(zone.density * 100);
  const summaries: Record<string, GeminiSummary> = {
    'medical-emergency': {
      summary: `Medical incident detected in ${zone.name} at ${density}% capacity. Emergency response team has been dispatched. Perimeter secured and crowd routing diverted around the incident zone.`,
      recommendations: [
        `Maintain 30m clearance around ${zone.name} Section 112`,
        'Deploy 2 additional security personnel to adjacent corridors',
        'Activate PA announcement for crowd guidance in North concourse',
      ],
      riskLevel: 'critical',
    },
    'crowd-fight': {
      summary: `Altercation detected in ${zone.name} via behavioral anomaly detection. Security response initiated. Zone density at ${density}% — crowd compression risk elevated.`,
      recommendations: [
        `Dispatch security team to ${zone.name} immediately`,
        'Restrict ingress to SE corridor until situation resolved',
        'Monitor adjacent zones for secondary crowd movements',
      ],
      riskLevel: 'high',
    },
    'halftime-surge': {
      summary: `Halftime surge in progress. ${zone.name} experiencing ${density}% load as fans flood concourses. Queue times spiking across all food and restroom service points.`,
      recommendations: [
        'Deploy flash incentives to redistribute queue load',
        'Open auxiliary service points in SW and NW corridors',
        'Stage crowd management teams at high-density intersections',
      ],
      riskLevel: 'moderate',
    },
  };

  return summaries[incidentType] || {
    summary: `Monitoring ${zone.name} at ${density}% capacity. Trend: ${zone.trend}. All systems nominal.`,
    recommendations: ['Continue standard monitoring', 'No immediate action required'],
    riskLevel: density > 85 ? 'high' : 'moderate',
  };
}
