# StadiumIQ

<br/>
<div align="center">
  <h3><strong>Real-Time Multi-Agent AI Command Center for Large-Scale Venues</strong></h3>
</div>
<br/>

## 🛑 The Problem
Large-scale sporting venues handle upwards of 60,000 to 100,000 attendees at once. Traditional stadium operations are reactive—staff monitor camera feeds and respond to crowd crushes, endless concession lines, and medical emergencies only *after* they occur. This causes dangerous bottlenecks, frustrated fans, and lost vendor revenue due to poor line balancing.

## 💡 The Solution
**StadiumIQ** is a proactive AI operations platform. Instead of relying purely on human monitoring, StadiumIQ utilizes a **Multi-Agent Artificial Intelligence System** to predict crowd movement, automatically balance queue loads via targeted flash incentives, and autonomously lock down areas during safety incidents. 

It seamlessly bridges the gap between the Operator Dashboard and the Fan's mobile phone—shaping demand in real-time.

## 🚀 Key Features
1. **Dynamic Demand Shaping**: The *Queue Agent* analyzes wait times and automatically pushes "Flash Incentives" (e.g., 20% off merch) to fans' phones to pull them away from congested areas to empty ones.
2. **Autonomous Incident Containment**: The *Safety Agent* monitors for critical triggers (e.g., medical emergencies). It instantly isolates the zone on the SVG heatmap (flashing hazard pattern) and halts all crowd routing into the sector.
3. **Congestion-Aware Adaptive Routing**: The *Navigation Agent* acts as "Waze for pedestrians," constantly pinging the floor plan and rerouting fans dynamically based on real-time crowd density weights.
4. **Gemini NLP Incident Reports**: When a crisis occurs, **Gemini 2.0 Flash** generates a natural-language executive summary outlining the exact security recommendations needed for ground staff.

## 🧠 System Architecture
We use a **Thin-LLM Strategy** to optimize for both latency and cost.
- **Deterministic Loop**: 0ms latency. Distance math, pathfinding, and density heatmaps run locally via pure TypeScript rules in a 2.0s tick loop.
- **Cognitive Loop**: The Gemini 2.0 Flash API is reserved for high-leverage cognitive tasks—structuring JSON reports for complex safety incidents and translating system data into empathetic fan-facing push messages.

## 🛠️ Tech Stack
- **Frontend App**: React 19 + TypeScript + Vite
- **UI Design**: Vanilla CSS (Custom Glassmorphism Design System), Lucide Icons
- **Backend & Database**: Firebase Firestore (Real-time `onSnapshot` data sync)
- **Functions**: Firebase Cloud Functions (Node.js)
- **AI Models**: Google Generative AI (Gemini 2.0 Flash with `responseSchema` validation)

## 🎬 Demo Instructions (Local)

1. Clone the repository and run `npm install`.
2. Run `npm run dev` to start the frontend.
3. Navigate to `http://localhost:5173`.
4. **Trigger a Medical Emergency**: Click the trigger button. Watch the North Stand isolate into a hazard pattern, see the AI Agent override alerts stream in, and view the Gemini AI Report panel populate.
5. **Deploy a Flash Incentive**: Click "Halftime Surge". Wait 5 seconds for the AI to suggest an incentive on the right panel. Click **Deploy**. Open the **Fan View** (left sidebar) to see the push notification land on the mobile mockup overlay.

---

## 🏆 Evaluation Mapping

We built StadiumIQ specifically around core engineering excellence standard:

| Criterion | How StadiumIQ Qualifies |
|-----------|------------------------|
| **Code Quality** | Clean, modular TypeScript. Component separation is strict (`hooks`, `components`, `services`, `types`). The multi-agent orchestrator logic is decoupled from side-effects. |
| **Security** | PII-free anonymous Firebase Authentication for fans. Firestore Security Rules prevent fans from writing to any live simulation data layers. |
| **Efficiency** | Our "Thin-LLM" strategy means we don't spam API calls every 2 seconds. The core loop is deterministic math ($0 cost), and Gemini is called exclusively via Cloud Functions upon critical event writes. |
| **Testing** | Because we built our own highly customizable React Simulation Engine (with sinusoidal drift and noise constraints), the application can be aggressively integration-tested through reliable, repeatable state injection. |
| **Accessibility** | High contrast, accessible dark mode. Hazards don't just shift to red; they use distinct diagonal striping to ensure colorblind accessibility. |
| **Google Services** | Deep, native integration with Firebase (Auth + Firestore + Functions) and the Google Generative AI SDK (utilizing Native JSON Schema output constraints). |
