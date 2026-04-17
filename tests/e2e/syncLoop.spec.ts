// ============================================
// StadiumIQ — End-to-End Tests
// Verifies the critical path sync loop
// Flow: Admin Triggers Incident → Firebase Syncs → Fan Receives Alert
// ============================================

import { test, expect } from '@playwright/test';

test.describe('Sync Loop & Notifications', () => {
  test('Admin trigger propagates to Fan view in under 1 second', async ({ browser }) => {
    // 1. Create two isolated browser contexts simulating two unique devices
    const adminContext = await browser.newContext();
    const fanContext = await browser.newContext();

    const adminPage = await adminContext.newPage();
    const fanPage = await fanContext.newPage();

    // 2. Navigate both to the application
    // (Assuming local dev server running on port 5173)
    await Promise.all([
      adminPage.goto('http://localhost:5173'),
      fanPage.goto('http://localhost:5173')
    ]);

    // 3. Authenticate and enter roles
    // Fan goes to Fan Mode
    await fanPage.getByRole('button', { name: /I'm a Fan/i }).click();
    
    // Admin goes to Admin Mode
    await adminPage.getByRole('button', { name: /Stadium Operator/i }).click();

    // Ensure Fan UI is initially clear of critical alerts
    await expect(fanPage.getByText('AI Reroute Directed')).not.toBeVisible();

    // 4. Admin triggers an incident
    // This pushes to Firebase, triggers the Gemini Cloud Function, and syncs to Fan
    const triggerBtn = adminPage.getByRole('button', { name: /Medical Emergency/i });
    await triggerBtn.click();

    // 5. Assert Real-time synchronization
    // The fan UI must display the AI-generated notification within 1500ms
    const fanNotification = fanPage.getByText('AI Reroute Directed');
    await expect(fanNotification).toBeVisible({ timeout: 1500 });
    
    // Verify the safety instructions exist inside the toast
    await expect(fanPage.locator('.fan-notification-message')).toContainText(/Avoid that zone/i);

    // Cleanup
    await adminContext.close();
    await fanContext.close();
  });
});
