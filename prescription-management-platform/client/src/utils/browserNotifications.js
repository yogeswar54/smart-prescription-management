/**
 * Phase 7 — Browser Notification Helper
 *
 * Privacy-by-design:
 * - Never displays medicine names, dosages, or prescription details in browser/lock-screen notifications.
 * - Uses generic title and message; full details are visible only inside the authenticated app.
 * - Gracefully handles granted, denied, and unsupported browser states.
 */

export function isBrowserNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getBrowserNotificationPermission() {
  if (!isBrowserNotificationSupported()) {
    return 'unsupported'
  }
  return window.Notification.permission // 'default' | 'granted' | 'denied'
}

export async function requestBrowserNotificationPermission() {
  if (!isBrowserNotificationSupported()) {
    return 'unsupported'
  }
  try {
    const result = await window.Notification.requestPermission()
    return result
  } catch {
    return getBrowserNotificationPermission()
  }
}

/**
 * Show a privacy-safe generic medication reminder notification.
 */
export function showGenericMedicationNotification() {
  if (!isBrowserNotificationSupported() || window.Notification.permission !== 'granted') {
    return null
  }
  try {
    return new window.Notification('Medication Reminder', {
      body: 'You have a scheduled medication reminder. Open the application to view the details.',
      tag: 'mediscript-medication-reminder',
    })
  } catch {
    return null
  }
}
