import { getApp } from 'firebase/app';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type MessagePayload,
} from 'firebase/messaging';

export type MessagingRegistrationStatus =
  | 'enabled'
  | 'unsupported'
  | 'permission-denied'
  | 'missing-vapid-key'
  | 'failed';

export interface MessagingRegistrationResult {
  status: MessagingRegistrationStatus;
  token?: string;
  message: string;
}

interface RegisterFanDeviceRequest {
  token: string;
  zoneId: string;
}

interface RegisterFanDeviceResponse {
  ok: boolean;
  topics: string[];
}

const FAN_ALERTS_SW_PATH = '/firebase-messaging-sw.js';

function getVapidKey(): string | null {
  return import.meta.env.VITE_FIREBASE_VAPID_KEY || null;
}

async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (!('serviceWorker' in navigator)) {
    return undefined;
  }

  return navigator.serviceWorker.register(FAN_ALERTS_SW_PATH);
}

export async function registerFanMessaging(zoneId: string): Promise<MessagingRegistrationResult> {
  if (!(await isSupported()) || !('Notification' in window)) {
    return {
      status: 'unsupported',
      message: 'Push alerts are not supported in this browser.',
    };
  }

  const vapidKey = getVapidKey();
  if (!vapidKey) {
    return {
      status: 'missing-vapid-key',
      message: 'Push alerts need a Firebase VAPID key before they can be enabled.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      status: 'permission-denied',
      message: 'Notification permission was not granted.',
    };
  }

  try {
    const messaging = getMessaging(getApp());
    const serviceWorkerRegistration = await getServiceWorkerRegistration();
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration,
    });

    const registerFanDevice = httpsCallable<RegisterFanDeviceRequest, RegisterFanDeviceResponse>(
      getFunctions(getApp()),
      'registerFanDevice',
    );

    await registerFanDevice({ token, zoneId });

    return {
      status: 'enabled',
      token,
      message: 'Live push alerts are enabled for your section.',
    };
  } catch (error) {
    console.warn('[Messaging] Fan alert registration failed:', error);
    return {
      status: 'failed',
      message: 'Could not enable push alerts right now.',
    };
  }
}

export async function listenForFanMessages(
  callback: (payload: MessagePayload) => void,
): Promise<() => void> {
  if (!(await isSupported())) {
    return () => {};
  }

  return onMessage(getMessaging(getApp()), callback);
}
