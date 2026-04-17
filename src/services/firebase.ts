// ============================================
// StadiumIQ — Firebase Configuration & Services
// Real-time data sync for fan ↔ operator bridge
// ============================================

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot, collection, serverTimestamp, query, orderBy, limit, type Unsubscribe } from 'firebase/firestore';
import { getAuth, signInAnonymously, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { getAnalytics, logEvent, isSupported as isAnalyticsSupported, type Analytics, type CustomParams } from 'firebase/analytics';
import { getPerformance } from 'firebase/performance';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getRemoteConfig, fetchAndActivate, getNumber, getBoolean } from 'firebase/remote-config';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import type { Zone, FlashIncentive, FanNotification } from '../types';

// ── Firebase Config ──────────────────────────────
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'stadiumiq-demo.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'stadiumiq-demo',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'stadiumiq-demo.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_ID || '000000000000',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:000000000000:web:0000000000000000',
};

const isDemo = firebaseConfig.apiKey === 'demo-api-key';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

// Initialize Advanced Services
let analytics: Analytics | null = null;

if (!isDemo) {
  isAnalyticsSupported().then(supported => {
    if (supported) analytics = getAnalytics(app);
  });
}

export const perf = typeof window !== 'undefined' && !isDemo ? getPerformance(app) : null;
export const remoteConfig = typeof window !== 'undefined' && !isDemo ? getRemoteConfig(app) : null;

if (typeof window !== 'undefined' && import.meta.env.VITE_RECAPTCHA_KEY && !isDemo) {
  // Enforce API security with App Check
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_KEY),
      isTokenAutoRefreshEnabled: true
    });
  } catch (e) {
    console.warn("App Check failed to initialize", e);
  }
}

// ── Service Helpers ────────────────────
export const logSystemEvent = (eventName: string, params?: CustomParams) => {
  if (analytics) {
    logEvent(analytics, eventName, params);
  }
};

export const fetchSystemConfig = async () => {
  if (remoteConfig) {
    try {
      // Configure default values before fetch
      remoteConfig.settings.minimumFetchIntervalMillis = 3600000;
      remoteConfig.defaultConfig = {
        'crowd_spike_threshold': 0.85,
        'ai_routing_enabled': true,
        'halftime_feature_active': true
      };
      await fetchAndActivate(remoteConfig);
      return {
        threshold: getNumber(remoteConfig, 'crowd_spike_threshold'),
        routingEnabled: getBoolean(remoteConfig, 'ai_routing_enabled')
      };
    } catch (e) {
      console.warn("Remote config fetch failed fallback values applied.", e);
    }
  }
  return { threshold: 0.85, routingEnabled: true };
};

export const uploadIncidentImage = async (file: File, eventId: string) => {
  const storageRef = ref(storage, `incidents/${eventId}/${file.name}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
};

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
  // Demo Login Bypass
  if (email === 'admin@stadiumiq.com' && pass === 'admin123') {
    return 'demo-admin-uid';
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    return cred.user.uid;
  } catch (error: unknown) {
    throw new Error(error instanceof Error ? error.message : 'Admin sign-in failed');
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

// ── Real-time AI Pipeline Functions ──────────

export const pushStadiumEvent = async (type: string, location: string, severity: string, details: string) => {
  try {
    const newDoc = doc(collection(db, 'stadium_events'));
    await setDoc(newDoc, {
      id: newDoc.id,
      type,
      location,
      severity,
      details,
      timestamp: Date.now()
    });
    console.log(`Pushed ${type} event to Firestore. Waiting for Gemini Cloud Function...`);
    return newDoc.id;
  } catch (error) {
    console.error('Failed to push stadium event:', error);
  }
};

export interface AIDecision {
  id: string;
  action?: 'reroute' | 'evacuate' | 'hold';
  target?: string;
  reason?: string;
  confidence?: number;
  error?: string;
  fallbackAction?: string;
  [key: string]: unknown;
}

export const listenToAIDecisions = (callback: (decision: AIDecision) => void) => {
  const decisionsQuery = query(
    collection(db, 'ai_decisions'),
    orderBy('timestamp', 'desc'),
    limit(1)
  );

  return onSnapshot(decisionsQuery, (snapshot) => {
    if (!snapshot.empty) {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added' || change.type === 'modified') {
          callback({
            id: change.doc.id,
            ...change.doc.data()
          });
        }
      });
    }
  });
};
