import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import * as admin from 'firebase-admin';
import { GoogleGenerativeAI } from '@google/generative-ai';

admin.initializeApp();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || ''; // Must be set in Firebase Config or Env
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

export const analyzeCrowdSpike = onDocumentCreated('stadium_events/{eventId}', async (event) => {
    const snap = event.data;
    if (!snap) return null;
    const data = snap.data();
    
    if (data.type !== 'crowd_spike' && data.type !== 'incident') {
      return null;
    }

    try {
      if (!GEMINI_API_KEY) {
        throw new Error("GEMINI_API_KEY is not set in Cloud Environment!");
      }

      const prompt = `
        You are StadiumIQ's core safety AI. A real-time incident occurred at the stadium:
        Incident Type: ${data.type}
        Zone/Location: ${data.location || 'Unknown'}
        Severity: ${data.severity || 'Medium'}
        Details: ${data.details || 'A sudden surge in crowd density.'}

        Based on this, generate a JSON response with an evacuation or rerouting plan.
        You must return ONLY valid JSON matching this schema:
        {
          "action": "reroute" | "evacuate" | "hold",
          "target": "string (which gate/area to send fans to)",
          "reason": "string (concise reason why)",
          "confidence": number (0 to 1) 
        }
      `;

      const model = genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
        generationConfig: {
          responseMimeType: "application/json",
        }
      });

      const response = await model.generateContent(prompt);
      const text = response.response.text();
      const decision = JSON.parse(text);

      // Save decision back to Firestore to trigger frontend actions
      const eventId = event.params.eventId;
      const decisionRef = admin.firestore().collection('ai_decisions').doc(eventId);
      await decisionRef.set({
        eventId: eventId,
        originalEvent: data,
        action: decision.action,
        target: decision.target,
        reason: decision.reason,
        confidence: decision.confidence,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
      });

      console.log(`Successfully processed event ${eventId}`);
      return decision;

    } catch (error) {
      console.error("AI Processing failed:", error);
      // Even if AI fails, fallback write so UI knows
      const eventId = event.params.eventId;
      await admin.firestore().collection('ai_decisions').doc(eventId).set({
         error: "AI processing failed",
         fallbackAction: "Manual intervention required"
      });
      return null;
    }
  });
