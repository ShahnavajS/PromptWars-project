import { createHash } from 'crypto';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import * as admin from 'firebase-admin';
import { GoogleGenerativeAI, Type, FunctionDeclaration } from '@google/generative-ai';

admin.initializeApp();

const geminiApiKey = defineSecret('GEMINI_API_KEY');
const AI_MODEL = 'gemini-2.5-flash';
const AI_CALLABLE_OPTIONS = {
  secrets: [geminiApiKey],
  enforceAppCheck: true,
  consumeAppCheckToken: true,
  timeoutSeconds: 60,
  maxInstances: 10,
};
const STANDARD_CALLABLE_OPTIONS = {
  enforceAppCheck: true,
  timeoutSeconds: 30,
  maxInstances: 20,
};

type DecisionAction = 'reroute' | 'evacuate' | 'hold';
type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';

interface AIDecision {
  action: DecisionAction;
  target: string;
  reason: string;
  confidence: number;
}

interface GeminiSummary {
  summary: string;
  recommendations: string[];
  riskLevel: RiskLevel;
}

interface StadiumEvent {
  type?: string;
  location?: string;
  severity?: string;
  details?: string;
  timestamp?: number;
}

function getGeminiClient(): GoogleGenerativeAI | null {
  const key = geminiApiKey.value() || process.env.GEMINI_API_KEY || '';
  return key ? new GoogleGenerativeAI(key) : null;
}

function requireAuth(context: { auth?: { uid: string; token: Record<string, unknown> } | null }) {
  if (!context.auth) {
    throw new HttpsError('unauthenticated', 'Sign in before calling this function.');
  }
  return context.auth;
}

function requireAdmin(context: { auth?: { uid: string; token: Record<string, unknown> } | null }) {
  const auth = requireAuth(context);
  if (auth.token.admin !== true) {
    throw new HttpsError('permission-denied', 'Admin access is required.');
  }
  return auth;
}

function readString(data: Record<string, unknown>, key: string, maxLength: number, fallback = ''): string {
  const value = data[key];
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLength);
}

function readNumber(data: Record<string, unknown>, key: string, fallback: number): number {
  const value = data[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function readBoolean(data: Record<string, unknown>, key: string, fallback: boolean): boolean {
  const value = data[key];
  return typeof value === 'boolean' ? value : fallback;
}

function parseJsonObject<T>(text: string, fallback: T): T {
  try {
    const jsonStart = text.indexOf('{');
    const jsonEnd = text.lastIndexOf('}');
    const candidate = jsonStart >= 0 && jsonEnd >= jsonStart ? text.slice(jsonStart, jsonEnd + 1) : text;
    return JSON.parse(candidate) as T;
  } catch (error) {
    logger.warn('Failed to parse Gemini JSON output', { error, text });
    return fallback;
  }
}

// ── Firestore-based Rate Limiter ─────────────
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX_CALLS = 8;      // max 8 calls per minute per user

// Memory Cache to prevent Firestore Read billing abuse during extreme spam
const localRateLimiter = new Map<string, number[]>();

async function checkRateLimit(uid: string, endpoint: string): Promise<void> {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const memoryKey = `${uid}_${endpoint}`;

  // 1. Check Memory Cache (Free, Instant)
  let localCalls = localRateLimiter.get(memoryKey) || [];
  localCalls = localCalls.filter(t => t > windowStart);
  if (localCalls.length >= RATE_LIMIT_MAX_CALLS) {
    throw new HttpsError('resource-exhausted', `Rate limit exceeded. Max ${RATE_LIMIT_MAX_CALLS} calls per minute. Try again shortly.`);
  }

  // Optimize Memory - Only store what's needed
  localCalls.push(now);
  localRateLimiter.set(memoryKey, localCalls);

  // 2. Check Firestore (Persistent, 1 Read)
  const db = admin.firestore();
  const ref = db.doc(`rate_limits/${memoryKey}`);

  try {
    const doc = await ref.get();
    const data = doc.data();

    if (data) {
      let recentCalls: number[] = (data.calls || []).filter((t: number) => t > windowStart);

      if (recentCalls.length >= RATE_LIMIT_MAX_CALLS) {
        // Force the block into local memory as well
        localRateLimiter.set(memoryKey, recentCalls);
        throw new HttpsError('resource-exhausted', `Rate limit exceeded. Max ${RATE_LIMIT_MAX_CALLS} calls per minute. Try again shortly.`);
      }

      recentCalls.push(now);
      localRateLimiter.set(memoryKey, recentCalls);
      await ref.set({ calls: recentCalls, updatedAt: now });
    } else {
      await ref.set({ calls: [now], updatedAt: now });
    }
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    logger.warn('Rate limit check failed, allowing call', { uid, endpoint, error });
  }
}

function clampConfidence(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : 0.72;
}

function normalizeDecision(value: Partial<AIDecision>): AIDecision {
  const action: DecisionAction = ['reroute', 'evacuate', 'hold'].includes(value.action || '')
    ? value.action as DecisionAction
    : 'hold';

  return {
    action,
    target: typeof value.target === 'string' && value.target.trim() ? value.target.trim().slice(0, 80) : 'Gate South',
    reason: typeof value.reason === 'string' && value.reason.trim()
      ? value.reason.trim().slice(0, 240)
      : 'Maintain safe routing while the operations team reviews the incident.',
    confidence: clampConfidence(value.confidence),
  };
}

function normalizeSummary(value: Partial<GeminiSummary>, fallback: GeminiSummary): GeminiSummary {
  const riskLevel: RiskLevel = ['low', 'moderate', 'high', 'critical'].includes(value.riskLevel || '')
    ? value.riskLevel as RiskLevel
    : fallback.riskLevel;

  return {
    summary: typeof value.summary === 'string' && value.summary.trim()
      ? value.summary.trim().slice(0, 700)
      : fallback.summary,
    recommendations: Array.isArray(value.recommendations)
      ? value.recommendations
          .filter((rec): rec is string => typeof rec === 'string' && rec.trim().length > 0)
          .slice(0, 5)
      : fallback.recommendations,
    riskLevel,
  };
}

function fallbackDecision(event: StadiumEvent): AIDecision {
  const location = event.location || 'the affected zone';
  const severeIncident = event.severity === 'critical' || event.severity === 'high';
  return {
    action: severeIncident ? 'reroute' : 'hold',
    target: location.includes('gate') ? 'Gate West' : 'Gate South',
    reason: `Fallback decision: ${location} needs controlled flow while AI analysis is unavailable.`,
    confidence: 0.68,
  };
}

function fallbackSummary(data: Record<string, unknown>): GeminiSummary {
  const zoneName = readString(data, 'zoneName', 80, 'the affected zone');
  const density = Math.round(readNumber(data, 'zoneDensity', 0.7) * 100);
  const incidentType = readString(data, 'incidentType', 80, 'incident');
  return {
    summary: `${incidentType} reported near ${zoneName}. Current load is ${density}%, and staff should keep fan movement away from the affected area until conditions stabilize.`,
    recommendations: [
      `Keep routing away from ${zoneName}`,
      'Dispatch operations staff to nearby corridors',
      'Send calm fan-facing guidance through live alerts',
    ],
    riskLevel: density >= 90 ? 'critical' : density >= 80 ? 'high' : 'moderate',
  };
}

async function generateDecision(event: StadiumEvent): Promise<AIDecision> {
  const client = getGeminiClient();
  const fallback = fallbackDecision(event);
  if (!client) return fallback;

  const takeActionDeclaration: FunctionDeclaration = {
    name: "take_stadium_action",
    description: "Execute a crowd management action in the stadium based on the current incident",
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: "The action to take: 'reroute', 'evacuate', or 'hold'",
        },
        target: {
          type: Type.STRING,
          description: "The specific gate, zone, or corridor to direct fans towards",
        },
        reason: {
          type: Type.STRING,
          description: "Concise operational reason for the action",
        },
        confidence: {
          type: Type.NUMBER,
          description: "Confidence level of this decision between 0 and 1",
        },
      },
      required: ["action", "target", "reason", "confidence"],
    },
  };

  const model = client.getGenerativeModel({
    model: AI_MODEL,
    tools: [{ functionDeclarations: [takeActionDeclaration] }],
  });

  const prompt = `You are StadiumIQ's safety orchestration AI. Decide how stadium operations should respond to this incident:
${JSON.stringify(event, null, 2)}
Respond ONLY by calling the take_stadium_action tool.`;

  try {
    const response = await model.generateContent(prompt);
    const call = response.response.functionCalls()?.[0];
    if (call && call.name === "take_stadium_action") {
      return normalizeDecision(call.args as any);
    }
  } catch (error) {
    logger.error('Failed to parse Gemini Tool output for Decision', { error });
  }
  return fallback;
}

async function writeAnalyticsEvent(eventName: string, payload: Record<string, unknown>) {
  await admin.firestore().collection('analytics_events').add({
    eventName,
    payload,
    source: 'cloud-functions',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
}

export const geminiChatProxy = onCall<{ prompt?: string; systemContext?: string }>(
  AI_CALLABLE_OPTIONS,
  async (request) => {
    const auth = requireAuth(request);
    await checkRateLimit(auth.uid, 'chat');
    const prompt = readString(request.data || {}, 'prompt', 800);
    const systemContext = readString(request.data || {}, 'systemContext', 3000);
    if (!prompt) {
      throw new HttpsError('invalid-argument', 'Prompt is required.');
    }

    const client = getGeminiClient();
    if (!client) {
      return {
        reply: 'Live AI is not configured yet, but I can still help with food, exits, safety updates, and crowd guidance from the local stadium feed.',
        fallback: true,
      };
    }

    const model = client.getGenerativeModel({ model: AI_MODEL });
    const response = await model.generateContent(`
${systemContext}

Fan question:
${prompt}

Answer in under 3 short sentences. Use only the live data provided above.
`);

    await writeAnalyticsEvent('gemini_chat_proxy_called', {
      promptLength: prompt.length,
      uid: request.auth?.uid,
    });

    return {
      reply: response.response.text().trim().slice(0, 900),
      fallback: false,
    };
  },
);

export const geminiIncidentProxy = onCall<Record<string, unknown>>(
  AI_CALLABLE_OPTIONS,
  async (request) => {
    const auth = requireAuth(request);
    await checkRateLimit(auth.uid, 'incident');
    const fallback = fallbackSummary(request.data || {});
    const client = getGeminiClient();
    if (!client) {
      return fallback;
    }

    const incident = {
      incidentType: readString(request.data || {}, 'incidentType', 80, 'incident'),
      zoneName: readString(request.data || {}, 'zoneName', 80, 'Unknown Zone'),
      zoneDensity: readNumber(request.data || {}, 'zoneDensity', 0),
      zoneTrend: readString(request.data || {}, 'zoneTrend', 40, 'stable'),
      zoneLockdown: readBoolean(request.data || {}, 'zoneLockdown', false),
      recentAlerts: readString(request.data || {}, 'recentAlerts', 2500),
    };

    const generateSummaryDeclaration: FunctionDeclaration = {
      name: "generate_incident_summary",
      description: "Generate a summary and recommendations for an ongoing stadium incident",
      parameters: {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: "One operational paragraph summarizing the incident",
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "List of actionable recommendations for staff",
          },
          riskLevel: {
            type: Type.STRING,
            description: "Risk level: 'low', 'moderate', 'high', or 'critical'",
          },
        },
        required: ["summary", "recommendations", "riskLevel"],
      },
    };

    const model = client.getGenerativeModel({
      model: AI_MODEL,
      tools: [{ functionDeclarations: [generateSummaryDeclaration] }],
    });

    const prompt = `You are StadiumIQ's incident commander AI. Evaluate this situation and call generate_incident_summary:
${JSON.stringify(incident, null, 2)}`;

    let summary = fallback;
    try {
      const response = await model.generateContent(prompt);
      const call = response.response.functionCalls()?.[0];
      if (call && call.name === "generate_incident_summary") {
        summary = normalizeSummary(call.args as any, fallback);
      }
    } catch (error) {
      logger.error('Failed to parse Gemini Tool output for Summary', { error });
    }
    await writeAnalyticsEvent('gemini_incident_proxy_called', {
      incidentType: incident.incidentType,
      zoneName: incident.zoneName,
      riskLevel: summary.riskLevel,
    });

    return summary;
  },
);

export const registerFanDevice = onCall<{ token?: string; zoneId?: string }>(
  STANDARD_CALLABLE_OPTIONS,
  async (request) => {
    const auth = requireAuth(request);
    const token = readString(request.data || {}, 'token', 4096);
    const zoneId = readString(request.data || {}, 'zoneId', 80, 'general').replace(/[^a-zA-Z0-9-_]/g, '-');
    if (!token) {
      throw new HttpsError('invalid-argument', 'FCM token is required.');
    }

    const topics = ['fans', `zone-${zoneId}`];
    await admin.messaging().subscribeToTopic([token], topics[0]);
    await admin.messaging().subscribeToTopic([token], topics[1]);

    const tokenHash = createHash('sha256').update(token).digest('hex');
    await admin.firestore().doc(`fans/${auth.uid}/devices/${tokenHash}`).set({
      token,
      zoneId,
      topics,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    await writeAnalyticsEvent('fan_device_registered', { uid: auth.uid, zoneId, topics });
    return { ok: true, topics };
  },
);

export const sendFanBroadcast = onCall<{
  title?: string;
  message?: string;
  type?: string;
  cta?: string;
  topic?: string;
}>(
  STANDARD_CALLABLE_OPTIONS,
  async (request) => {
    requireAdmin(request);
    const title = readString(request.data || {}, 'title', 90, 'StadiumIQ Alert');
    const message = readString(request.data || {}, 'message', 240, 'New stadium guidance is available.');
    const type = readString(request.data || {}, 'type', 30, 'info');
    const cta = readString(request.data || {}, 'cta', 30, 'Open');
    const topic = readString(request.data || {}, 'topic', 80, 'fans').replace(/[^a-zA-Z0-9-_]/g, '-');
    const notificationId = `broadcast-${Date.now()}`;

    await admin.firestore().doc('live/fan-notification').set({
      id: notificationId,
      timestamp: Date.now(),
      type,
      title,
      message,
      cta,
      pushedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await admin.messaging().send({
      topic,
      notification: { title, body: message },
      data: { id: notificationId, type, title, body: message, cta },
      webpush: {
        fcmOptions: { link: '/#fan' },
      },
    });

    await writeAnalyticsEvent('fan_broadcast_sent', { title, type, topic });
    return { ok: true, topic, notificationId };
  },
);

export const analyzeCrowdSpike = onDocumentCreated('stadium_events/{eventId}', async (event) => {
  const snap = event.data;
  if (!snap) return null;
  const data = snap.data() as StadiumEvent;

  if (data.type !== 'crowd_spike' && data.type !== 'incident') {
    return null;
  }

  const eventId = event.params.eventId;

  try {
    const decision = await generateDecision(data);
    const decisionRef = admin.firestore().collection('ai_decisions').doc(eventId);
    await decisionRef.set({
      eventId,
      originalEvent: data,
      action: decision.action,
      target: decision.target,
      reason: decision.reason,
      confidence: decision.confidence,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    await admin.firestore().doc('live/fan-notification').set({
      id: `ai-${eventId}`,
      timestamp: Date.now(),
      type: decision.action === 'hold' ? 'info' : 'route',
      title: decision.action === 'evacuate' ? 'Safety Route Updated' : 'AI Reroute Ready',
      message: `${decision.reason} Proceed toward ${decision.target}.`,
      cta: `Route to ${decision.target}`,
      pushedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await writeAnalyticsEvent('ai_decision_created', {
      eventId,
      action: decision.action,
      target: decision.target,
      confidence: decision.confidence,
    });

    logger.info('Processed stadium event with AI decision', { eventId, decision });
    return decision;
  } catch (error) {
    logger.error('AI processing failed', { eventId, error });
    await admin.firestore().collection('ai_decisions').doc(eventId).set({
      eventId,
      originalEvent: data,
      error: 'AI processing failed',
      fallbackAction: 'Manual intervention required',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    await writeAnalyticsEvent('ai_decision_failed', { eventId, error: String(error) });
    return null;
  }
});
