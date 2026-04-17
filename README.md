# 🏟️ StadiumIQ — AI Stadium Intelligence

StadiumIQ is a real-time, multi-agent AI system designed to intelligently monitor, manage, and optimize the live venue experience. By leveraging Google Gemini, it serves as a bridge between stadium operations teams and individual fans, ensuring ultimate safety and an unparalleled visitor experience.

---

## 🎯 Chosen Vertical
**Live Event Management / Smart Stadiums**  
Managing crowds of 50,000+ people in a stadium comes with immense logistical complexity. Sudden bursts of crowd volume, long bottlenecks at concession stands, and the looming risk of crowd crush or medical emergencies remain significant challenges. StadiumIQ attacks these problems directly by replacing static cameras and reactive personnel with a proactive, real-time AI simulation and orchestration layer.

---

## 🧠 Approach and Logic
StadiumIQ utilizes a **Multi-Agent Orchestration Protocol**, where specialized AI agents continuously process localized venue data and collaborate to handle anomalies. 

The rationale behind using independent agents is to separate concerns and handle constraints seamlessly:
1. **Crowd Agent**: Assesses localized population densities, predicts crowd clustering, and assigns risk likelihood to zones.
2. **Queue Agent**: Continuously balances wait times across the stadium (e.g., recognizing that "Food Court A" has a 15-minute line, while "Food Court B" has zero wait).
3. **Safety Agent**: The highest-priority constraint solver. If an emergency occurs, it unilaterally asserts immediate lockdowns and generates security protocol recommendations.
4. **Experience & Navigation Agents**: Synthesize the raw analytics from the previous three agents to broadcast frictionless, context-aware push notifications (and flash incentives) straight to the mobile devices of localized fans.

Instead of hitting the AI for every minor update in the stadium, the system batches live analytics using an intermediary Simulation Engine, passing only meaningful threshold deviations to Gemini for natural language assessment and dispatch routing.

---

## ⚙️ How the Solution Works

**1. The "Dual-Tier" Applications**
- **Admin Command Center (React/Vite)**: An interactive live-dashboard visualizing localized densities across the stadium overlay. Features manual event triggering (e.g., Medical Emergencies, Halftime Surge) to gauge agent response.
- **Fan PWA**: A standalone, frictionless mobile app environment running on frictionless anonymous Firebase Authentication. Fans get AI navigation insights, see wait times, and get flash-deal alerts tailored to their section.

**2. Simulation & Real-time Integration**
- Live ticks update crowd metrics and queue wait values every few seconds. 
- The Simulation Engine commits state changes to a centralized **Firebase Firestore** real-time database. 
- The Fan PWA passively subscribes via Firebase `onSnapshot` listeners to remain perfectly synchronized with the operations center in real-time. 

**3. Server-Side AI (Gemini + Cloud Functions)**
- All AI generative logic (for chat navigation, incident summaries, and agent reasoning) operates in secure **Firebase Cloud Functions** representing a proxy layer. 
- The Cloud Function executes strict system prompts using `@google/generative-ai` securely on the backend, converting structured inputs into formatted JSON anomaly reports without ever exposing API keys to the client payload. Additonally, a deduplication mechanism limits redundant analysis during mass-cascading events.

---

## 🛑 Assumptions Made
- **Ubiquitous Network Connectivity:** It is assumed the stadium possesses robust, zero-latency local area infrastructure or sufficient 5G penetration to handle high-frequency bidirectional Firestore streams.
- **Hardware Integration Status:** The simulation currently generates its own localized density telemetry. In a production state, we assume this data stream is piped from tangible turnstile APIs, Bluetooth BLE beacons, or pre-existing computer-vision CCTV heatmapping architectures. 
- **Fan PWA Adoption:** The system assumes a meaningful adoption floor for the Fan application. The queue-balancing "Flash Incentive" architecture assumes that offering a 15% discount will predictably move % of the localized populace, acting as an active traffic-shaping lever. 

---

## Score Improvement Focus

The latest cleanup focuses on the two highest-upside scoring areas:

- **Google Services:** Cloud Functions v2, Gemini, Firestore, Firebase Cloud Messaging, Remote Config, App Check, Performance Monitoring, Storage rules, and BigQuery-ready telemetry.
- **Code Quality:** typed callable contracts, stricter security rules, deterministic configuration seams, backend/frontend build verification, and a single `npm run verify` command.

See [`docs/SCORING_UPGRADE_PLAN.md`](docs/SCORING_UPGRADE_PLAN.md) for the full service map, demo checklist, and next steps toward a 100% submission.

### Required Environment Variables

Frontend:

```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_ID=
VITE_FIREBASE_APP_ID=
VITE_RECAPTCHA_KEY=
VITE_FIREBASE_VAPID_KEY=
VITE_GOOGLE_MAPS_API_KEY=
```

Cloud Functions:

```bash
firebase functions:secrets:set GEMINI_API_KEY
```

### Verification

Run the full quality gate before submitting:

```bash
npm run verify
```

This runs linting, TypeScript checks, tests, frontend build, and Cloud Functions build.
