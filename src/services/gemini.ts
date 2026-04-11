// ============================================
// StadiumIQ — Gemini AI Service
// Secure: All calls routed through Cloud Functions
// No API key exposed on the client
// ============================================

import { getFunctions, httpsCallable } from 'firebase/functions';
import { getApp } from 'firebase/app';
import type { Zone, AgentAlert } from '../types';

export interface GeminiSummary {
  summary: string;
  recommendations: string[];
  riskLevel: 'low' | 'moderate' | 'high' | 'critical';
}

// ── Cloud Function references ────────────────
let _functionsInstance: ReturnType<typeof getFunctions> | null = null;

function getFunctionsInstance() {
  if (!_functionsInstance) {
    _functionsInstance = getFunctions(getApp());
  }
  return _functionsInstance;
}

/**
 * Generate a natural-language incident summary using Gemini via Cloud Function.
 * Called ONLY on critical incidents (1-3 times per demo).
 */
export async function generateIncidentSummary(
  incidentType: string,
  affectedZone: Zone,
  recentAlerts: AgentAlert[],
): Promise<GeminiSummary> {
  const alertSummary = recentAlerts
    .slice(0, 5)
    .map(a => `- [${a.severity.toUpperCase()}] ${a.title}: ${a.message}`)
    .join('\n');

  try {
    const fn = httpsCallable(getFunctionsInstance(), 'geminiIncidentProxy');
    const result = await fn({
      incidentType,
      zoneName: affectedZone.name,
      zoneDensity: affectedZone.density,
      zoneTrend: affectedZone.trend,
      zoneLockdown: affectedZone.lockdown || false,
      recentAlerts: alertSummary,
    });

    const data = result.data as GeminiSummary;
    return {
      summary: data.summary || 'Incident analysis complete.',
      recommendations: data.recommendations || [],
      riskLevel: data.riskLevel || 'moderate',
    };
  } catch (e) {
    console.warn('[Gemini] Cloud Function call failed, using fallback:', e);
    return generateFallbackSummary(incidentType, affectedZone);
  }
}

/**
 * Generate AI-powered fan guidance message using Gemini via Cloud Function.
 */
export async function generateFanGuidance(
  context: { currentZone: string; destination: string; congestionLevel: string }
): Promise<string> {
  try {
    const fn = httpsCallable(getFunctionsInstance(), 'geminiChatProxy');
    const result = await fn({
      prompt: `A fan is at ${context.currentZone} heading to ${context.destination}. Congestion is ${context.congestionLevel}. Give a brief, friendly 1-2 sentence navigation tip.`,
      systemContext: 'You are a helpful stadium assistant. Be concise and helpful.',
    });

    const data = result.data as { reply: string };
    return data.reply || `Head to ${context.destination}. We'll reroute you if needed.`;
  } catch {
    return `Head to ${context.destination}. We'll reroute you if conditions change.`;
  }
}

// ── Fallback (no API key or function unavailable) ─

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
