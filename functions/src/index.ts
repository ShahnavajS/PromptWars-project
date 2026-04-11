// ============================================
// StadiumIQ — Cloud Functions
// Firestore triggers → Gemini AI summaries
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
// ══════════════════════════════════════════════

export const onIncidentCreated = functions.firestore.onDocumentCreated(
  "live/incidents/active/{incidentId}",
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const incident = snap.data();
    const { zoneId, type, description } = incident;

    console.log(`[StadiumIQ] Incident created: ${type} in ${zoneId}`);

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
