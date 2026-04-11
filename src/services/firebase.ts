// ============================================
// StadiumIQ — Firebase Configuration & Services
// Real-time data sync for fan ↔ operator bridge
// ============================================

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot, collection, serverTimestamp, type Unsubscribe } from 'firebase/firestore';
import { getAuth, signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import type { Zone, FlashIncentive, FanNotification } from '../types';

// ── Firebase Config ──────────────────────────────
// For hackathon: uses a demo project. Replace with real config for production.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'stadiumiq-demo.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'stadiumiq-demo',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'stadiumiq-demo.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:0000000000000000',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// ── Anonymous Auth (Fan Side) ────────────────────
export async function signInFan(): Promise<string> {
  try {
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  } catch {
    return `anon-${Date.now()}`;
  }
}

// ── Secure Auth (Admin Side) ────────────────────
export async function signInAdmin(email: string, pass: string): Promise<string> {
  try {
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    return cred.user.uid;
  } catch (error: any) {
    throw new Error(error.message);
  }
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

// ── Firestore Write Helpers (Operator Side) ──────

/**
 * Write live zone density snapshot to Firestore.
 * Fans subscribe to this for real-time heatmap overlay.
 */
export async function pushLiveZones(zones: Zone[]): Promise<void> {
  try {
    const snapshot = zones.map(z => ({
      id: z.id,
      name: z.name,
      density: Math.round(z.density * 100) / 100,
      trend: z.trend,
      lockdown: z.lockdown || false,
    }));
    await setDoc(doc(db, 'live', 'zones'), {
      zones: snapshot,
      updatedAt: serverTimestamp(),
    });
  } catch (e) {
    console.warn('[Firebase] Zone push skipped:', e);
  }
}

/**
 * Write a deployed incentive to Firestore.
 * Fan PWA listens for new incentives.
 */
export async function pushIncentive(incentive: FlashIncentive): Promise<void> {
  try {
    await setDoc(doc(db, 'live', 'incentives'), {
      id: incentive.id,
      sourceQueue: incentive.sourceQueue,
      targetQueue: incentive.targetQueue,
      discount: incentive.discount,
      message: incentive.message,
      deployed: true,
      deployedAt: serverTimestamp(),
    });
  } catch (e) {
    console.warn('[Firebase] Incentive push skipped:', e);
  }
}

/**
 * Write a lockdown event to Firestore.
 * Triggers Cloud Function → Gemini summary.
 */
export async function pushIncident(zoneId: string, type: string, description: string): Promise<void> {
  try {
    const incidentId = `incident-${Date.now()}`;
    await setDoc(doc(collection(db, 'live', 'incidents', 'active'), incidentId), {
      zoneId,
      type,
      description,
      status: 'active',
      createdAt: serverTimestamp(),
    });
  } catch (e) {
    console.warn('[Firebase] Incident push skipped:', e);
  }
}

/**
 * Write optimal routing recommendation to Firestore.
 */
export async function pushOptimalRoute(gateId: string, gateName: string, density: number): Promise<void> {
  try {
    await setDoc(doc(db, 'live', 'routing'), {
      optimalExit: gateId,
      gateName,
      density: Math.round(density * 100),
      updatedAt: serverTimestamp(),
    });
  } catch (e) {
    console.warn('[Firebase] Route push skipped:', e);
  }
}

/**
 * Push fan notification to Firestore (broadcast).
 */
export async function pushFanNotification(notif: FanNotification): Promise<void> {
  try {
    await setDoc(doc(db, 'live', 'fan-notification'), {
      ...notif,
      pushedAt: serverTimestamp(),
    });
  } catch (e) {
    console.warn('[Firebase] Fan notif push skipped:', e);
  }
}

// ── Firestore Listen Helpers (Fan Side) ──────────

/**
 * Subscribe to live zone data (fan-side).
 */
export function subscribeLiveZones(callback: (zones: Array<{id: string; density: number; trend: string; lockdown: boolean}>) => void): Unsubscribe {
  return onSnapshot(doc(db, 'live', 'zones'), (snap) => {
    const data = snap.data();
    if (data?.zones) {
      callback(data.zones);
    }
  });
}

/**
 * Subscribe to live incentives (fan-side).
 */
export function subscribeLiveIncentives(callback: (incentive: {discount: number; message: string; targetQueue: string}) => void): Unsubscribe {
  return onSnapshot(doc(db, 'live', 'incentives'), (snap) => {
    const data = snap.data();
    if (data?.deployed) {
      callback({
        discount: data.discount,
        message: data.message,
        targetQueue: data.targetQueue,
      });
    }
  });
}

/**
 * Subscribe to fan notifications (fan-side).
 */
export function subscribeFanNotifications(callback: (notif: FanNotification) => void): Unsubscribe {
  return onSnapshot(doc(db, 'live', 'fan-notification'), (snap) => {
    const data = snap.data();
    if (data?.id) {
      callback(data as unknown as FanNotification);
    }
  });
}
