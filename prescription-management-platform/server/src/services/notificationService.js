const axios = require('axios');
const InAppNotification = require('../models/InAppNotification');

/**
 * Phase 7 & 8 — Notification Service (Provider Abstraction)
 *
 * Supports pluggable notification channels:
 *  - 'in_app': Persistent in-app notifications stored in MongoDB
 *  - 'email': SMTP email via Nodemailer (if installed & SMTP_HOST set) or safe local mock
 *  - 'sms': Twilio REST API (if TWILIO_ACCOUNT_SID set) or safe local mock
 *
 * Privacy-by-design:
 *  - Default lock-screen, SMS, and email payloads use generic text ("Medication Reminder")
 *  - Sensitive medicine names & dosages are NEVER logged or sent in external messages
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

  async sendGuardian(guardianNotification) {
    const notification = await InAppNotification.create({
      patient: guardianNotification.patient,
      reminder: guardianNotification.reminder,
      title: 'Guardian Follow-Up Notice',
      message: guardianNotification.notificationMessage,
      type: 'SYSTEM',
      isRead: false,
    });

    return {
      provider: this.name,
      notificationId: notification._id,
      status: 'SENT',
    };
  }
}

class EmailNotificationProvider {
  constructor() {
    this.name = 'email';
  }

  async sendGuardian(guardianNotification, guardian) {
    if (!guardian.guardianEmail) {
      throw new Error('Guardian email address is not configured.');
    }

    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      let nodemailer;
      try {
        nodemailer = require('nodemailer');
      } catch {
        nodemailer = null;
      }

      if (nodemailer) {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || '587', 10),
          secure: process.env.SMTP_SECURE === 'true',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        await transporter.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: guardian.guardianEmail,
          subject: 'MediScript AI — Medication Follow-Up Notification',
          text: guardianNotification.notificationMessage,
        });

        return { provider: this.name, mode: 'smtp', status: 'SENT' };
      }
    }

    console.log(
      `[EmailNotificationProvider:MOCK] Dispatched generic guardian follow-up notice (notificationId=${guardianNotification._id})`
    );
    return { provider: this.name, mode: 'mock', status: 'SENT' };
  }
}

class SmsNotificationProvider {
  constructor() {
    this.name = 'sms';
  }

  async sendGuardian(guardianNotification, guardian) {
    if (!guardian.guardianPhone) {
      throw new Error('Guardian phone number is not configured.');
    }

    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;

    if (sid && token && from) {
      const params = new URLSearchParams();
      params.append('To', guardian.guardianPhone);
      params.append('From', from);
      params.append('Body', guardianNotification.notificationMessage);

      const auth = Buffer.from(`${sid}:${token}`).toString('base64');
      await axios.post(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        params.toString(),
        {
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          timeout: 10000,
        }
      );

      return { provider: this.name, mode: 'twilio', status: 'SENT' };
    }

    console.log(
      `[SmsNotificationProvider:MOCK] Dispatched generic guardian SMS notice (notificationId=${guardianNotification._id})`
    );
    return { provider: this.name, mode: 'mock', status: 'SENT' };
  }
}

class NotificationService {
  constructor() {
    this.providers = new Map();
    this.registerProvider(new InAppNotificationProvider());
    this.registerProvider(new EmailNotificationProvider());
    this.registerProvider(new SmsNotificationProvider());
  }

  registerProvider(provider) {
    this.providers.set(provider.name, provider);
  }

  async dispatchReminder(reminder) {
    const channels =
      Array.isArray(reminder.notificationChannels) && reminder.notificationChannels.length > 0
        ? reminder.notificationChannels
        : ['in_app'];

    const results = [];
    for (const channel of channels) {
      const provider = this.providers.get(channel);
      if (provider && typeof provider.send === 'function') {
        const res = await provider.send(reminder);
        results.push(res);
      }
    }

    if (results.length === 0) {
      const fallback = this.providers.get('in_app');
      if (fallback) {
        results.push(await fallback.send(reminder));
      }
    }

    return results;
  }

  async dispatchGuardianNotification(guardianNotification, guardian) {
    const channelKey = (guardianNotification.notificationChannel || 'IN_APP').toLowerCase();
    const provider = this.providers.get(channelKey) || this.providers.get('in_app');
    if (!provider || typeof provider.sendGuardian !== 'function') {
      throw new Error(`No guardian notification provider registered for channel: ${channelKey}`);
    }
    return provider.sendGuardian(guardianNotification, guardian);
  }
}

module.exports = new NotificationService();
module.exports.NotificationService = NotificationService;
module.exports.InAppNotificationProvider = InAppNotificationProvider;
module.exports.EmailNotificationProvider = EmailNotificationProvider;
module.exports.SmsNotificationProvider = SmsNotificationProvider;
