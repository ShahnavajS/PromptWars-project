// ============================================
// StadiumIQ — Timer Web Worker
// Solves browser tab throttling for background tasks
// ============================================

let intervalId: ReturnType<typeof setInterval> | null = null;

self.onmessage = (e) => {
  if (e.data === 'start') {
    if (!intervalId) {
      intervalId = setInterval(() => {
        self.postMessage('tick');
      }, 2000);
    }
  } else if (e.data === 'stop') {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }
};

// Export to make it a module for TS
export {};
