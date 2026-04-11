// ============================================
// StadiumIQ — Cloud Functions
// Firestore triggers → Gemini AI summaries
// Secure Gemini proxy for client-side chat
// ============================================

import * as functions from "firebase-functions/v2";
import * as admin from "firebase-admin";
import { GoogleGenerativeAI } from "@google/generative-ai";

admin.initializeApp();
const db = admin.firestore();

// ── Gemini Configuration ─────────────────────
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

function getGeminiModel() {
  if (!GEMINI_API_KEY) return null;
  const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  return genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
}

// ══════════════════════════════════════════════
// TRIGGER: New incident written → Generate AI summary
// Includes dedup/batching: skips if analyzed within last 15s
// ══════════════════════════════════════════════

export const onIncidentCreated = functions.firestore.onDocumentCreated(
  "live/incidents/active/{incidentId}",
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const incident = snap.data();
    const { zoneId, type, description } = incident;

    console.log(`[StadiumIQ] Incident created: ${type} in ${zoneId}`);

    // ── Dedup/Batching: Skip if same zone+type was analyzed in the last 15s
    const recentKey = `${zoneId}:${type}`;
    const recentDoc = await db.doc("live/ai-dedup").get();
    const recentData = recentDoc.data();
    if (recentData?.lastKey === recentKey) {
      const lastTime = recentData.lastTime?.toDate?.() || new Date(0);
      const elapsed = Date.now() - lastTime.getTime();
      if (elapsed < 15000) {
        console.log(`[StadiumIQ] Skipping duplicate analysis for ${recentKey} (${elapsed}ms ago)`);
        return;
      }
    }

    // Mark this analysis as in-progress
    await db.doc("live/ai-dedup").set({
      lastKey: recentKey,
      lastTime: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Read current zone data for context
    const zonesSnap = await db.doc("live/zones").get();
    const zonesData = zonesSnap.data();
    const zones = zonesData?.zones || [];
    const affectedZone = zones.find((z: any) => z.id === zoneId) || {
      id: zoneId,
      name: zoneId,
      density: 0.5,
      trend: "unknown",
      lockdown: false,
    };

    // Generate Gemini summary
    const model = getGeminiModel();
    let summary: string;
    let recommendations: string[];
    let riskLevel: string;

    if (model) {
      try {
        const prompt = `You are a stadium operations AI analyst for "StadiumIQ."

INCIDENT REPORT:
- Type: ${type}
- Affected Zone: ${affectedZone.name} (density: ${Math.round(affectedZone.density * 100)}%)
- Trend: ${affectedZone.trend}
- Lockdown: ${affectedZone.lockdown ? "YES" : "NO"}
- Description: ${description}

Generate a JSON response:
{
  "summary": "2-3 sentence executive summary",
  "recommendations": ["action 1", "action 2", "action 3"],
  "riskLevel": "low|moderate|high|critical"
}`;

        const result = await model.generateContent({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 400,
            responseMimeType: "application/json",
          },
        });

        const text = result.response.text();
        const parsed = JSON.parse(text);
        summary = parsed.summary;
        recommendations = parsed.recommendations;
        riskLevel = parsed.riskLevel;
      } catch (e) {
        console.error("[StadiumIQ] Gemini API error:", e);
        summary = `Incident ${type} detected in ${affectedZone.name}. Automated response initiated.`;
        recommendations = ["Monitor situation", "Deploy security team"];
        riskLevel = "high";
      }
    } else {
      summary = `Incident ${type} detected in ${affectedZone.name} at ${Math.round(affectedZone.density * 100)}% density. Automated containment protocols activated.`;
      recommendations = [
        "Security team dispatched to affected zone",
        "Crowd routing diverted around incident perimeter",
        "Medical response on standby",
      ];
      riskLevel = type === "medical-emergency" || type === "crowd-fight" ? "critical" : "high";
    }

    // Write summary back to Firestore
    await snap.ref.update({
      aiSummary: summary,
      aiRecommendations: recommendations,
      aiRiskLevel: riskLevel,
      analyzedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(`[StadiumIQ] AI summary written for incident: ${type}`);
  }
);

// ══════════════════════════════════════════════
// TRIGGER: High density detected → Auto-alert
// ══════════════════════════════════════════════

export const onZonesUpdated = functions.firestore.onDocumentWritten(
  "live/zones",
  async (event) => {
    const after = event.data?.after?.data();
    if (!after?.zones) return;

    const criticalZones = after.zones.filter(
      (z: any) => z.density > 0.88 && z.lockdown !== true
    );

    if (criticalZones.length > 0) {
      // Write auto-alert for operator dashboard
      const alertRef = db.collection("live").doc("auto-alerts");
      await alertRef.set({
        criticalZones: criticalZones.map((z: any) => ({
          id: z.id,
          name: z.name,
          density: z.density,
        })),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  }
);

// ══════════════════════════════════════════════
// CALLABLE: Secure Gemini Chat Proxy
// Client sends prompt + context → server calls Gemini → returns text
// ══════════════════════════════════════════════

export const geminiChatProxy = functions.https.onCall(
  async (request) => {
    // Rate limiting: basic check — require auth
    if (!request.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "You must be signed in to use the AI assistant."
      );
    }

    const { prompt, systemContext } = request.data as {
      prompt: string;
      systemContext: string;
    };

    if (!prompt || typeof prompt !== "string" || prompt.length > 1000) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Prompt is required and must be under 1000 characters."
      );
    }

    if (systemContext && typeof systemContext !== "string") {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Invalid system context."
      );
    }

    const model = getGeminiModel();
    if (!model) {
      return {
        reply: "AI assistant is temporarily unavailable. Please try again later.",
      };
    }

    try {
      const fullPrompt = systemContext
        ? `${systemContext}\n\nUser: ${prompt}`
        : prompt;

      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: fullPrompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 200,
        },
      });

      const reply =
        result.response.text() ||
        "I can help you find food, restrooms, exits, or navigate around congestion.";

      return { reply };
    } catch (e) {
      console.error("[StadiumIQ] Chat proxy error:", e);
      return {
        reply: "I'm having trouble connecting right now. Try asking about food, exits, or crowds!",
      };
    }
  }
);

// ══════════════════════════════════════════════
// CALLABLE: Secure Gemini Incident Summary Proxy
// For admin-side incident analysis without exposing API key
// ══════════════════════════════════════════════

export const geminiIncidentProxy = functions.https.onCall(
  async (request) => {
    if (!request.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Authentication required."
      );
    }

    const { incidentType, zoneName, zoneDensity, zoneTrend, zoneLockdown, recentAlerts } =
      request.data as {
        incidentType: string;
        zoneName: string;
        zoneDensity: number;
        zoneTrend: string;
        zoneLockdown: boolean;
        recentAlerts: string;
      };

    if (!incidentType || !zoneName) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "incidentType and zoneName are required."
      );
    }

    const model = getGeminiModel();
    if (!model) {
      // Return a deterministic fallback
      return {
        summary: `Incident ${incidentType} detected in ${zoneName} at ${Math.round(zoneDensity * 100)}% density. Automated containment protocols activated.`,
        recommendations: [
          "Security team dispatched to affected zone",
          "Crowd routing diverted around incident perimeter",
          "Medical response on standby",
        ],
        riskLevel:
          incidentType === "medical-emergency" || incidentType === "crowd-fight"
            ? "critical"
            : "high",
      };
    }

    try {
      const prompt = `You are a stadium operations AI analyst for "StadiumIQ."

INCIDENT REPORT:
- Type: ${incidentType}
- Affected Zone: ${zoneName}
- Current Density: ${Math.round(zoneDensity * 100)}%
- Trend: ${zoneTrend}
- Lockdown: ${zoneLockdown ? "YES" : "NO"}

RECENT AI AGENT ALERTS:
${recentAlerts || "No recent alerts."}

Generate a JSON response with:
{
  "summary": "A 2-3 sentence executive summary of the incident and current situation.",
  "recommendations": ["Action item 1", "Action item 2", "Action item 3"],
  "riskLevel": "low|moderate|high|critical"
}

Be specific, actionable, and concise. Reference zone names and numbers.`;

      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 400,
          responseMimeType: "application/json",
        },
      });

      const text = result.response.text();
      const parsed = JSON.parse(text);
      return {
        summary: parsed.summary || "Incident analysis complete.",
        recommendations: parsed.recommendations || [],
        riskLevel: parsed.riskLevel || "moderate",
      };
    } catch (e) {
      console.error("[StadiumIQ] Incident proxy error:", e);
      return {
        summary: `Incident ${incidentType} detected in ${zoneName}. Automated response initiated.`,
        recommendations: ["Monitor situation", "Deploy security team", "Secure perimeter"],
        riskLevel: "high",
      };
    }
  }
);
