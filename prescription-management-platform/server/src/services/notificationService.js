const InAppNotification = require('../models/InAppNotification');

/**
 * Phase 7 — Notification Service (Provider Abstraction)
 *
 * Supports pluggable notification channels.
 * Currently active:
 *  - 'in_app': Persistent in-app notifications stored in MongoDB
 *  - 'browser': Client-side Web Notifications API polled from authenticated app
 *
 * Privacy-by-design:
 *  - Default lock-screen / push payloads use generic text ("Medication Reminder")
 *  - Sensitive medicine names & dosages are only rendered inside authenticated views
 */

class InAppNotificationProvider {
  constructor() {
    this.name = 'in_app';
  }

  async send(reminder) {
    const scheduledTime = new Date(reminder.scheduledAt).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: reminder.timezone || 'Asia/Kolkata',
    });

    const notification = await InAppNotification.create({
      patient: reminder.patient,
      reminder: reminder._id,
      title: 'Medication Reminder',
      message: 'You have a scheduled medication reminder. Open the application to view details.',
      detailedInfo: {
        medicineName: reminder.medicineName,
        strength: reminder.strength || '',
        dosage: reminder.prescribedDosage || '',
        instructions: reminder.additionalInstructions || '',
        scheduledTime,
      },
      type: 'MEDICATION_REMINDER',
      isRead: false,
    });

    return {
      provider: this.name,
      notificationId: notification._id,
      status: 'SENT',
    };
  }
}

class NotificationService {
  constructor() {
    this.providers = new Map();
    this.registerProvider(new InAppNotificationProvider());
  }

  registerProvider(provider) {
    this.providers.set(provider.name, provider);
  }

  /**
   * Deliver a reminder across configured channels.
   * @param {Object} reminder
   * @returns {Promise<Array>}
   */
  async dispatchReminder(reminder) {
    const channels =
      Array.isArray(reminder.notificationChannels) && reminder.notificationChannels.length > 0
        ? reminder.notificationChannels
        : ['in_app'];

    const results = [];
    for (const channel of channels) {
      const provider = this.providers.get(channel);
      if (provider) {
        const res = await provider.send(reminder);
        results.push(res);
      }
    }

    // Fallback to in_app if no registered provider matched
    if (results.length === 0) {
      const fallback = this.providers.get('in_app');
      if (fallback) {
        results.push(await fallback.send(reminder));
      }
    }

    return results;
  }
}

module.exports = new NotificationService();
module.exports.NotificationService = NotificationService;
module.exports.InAppNotificationProvider = InAppNotificationProvider;
