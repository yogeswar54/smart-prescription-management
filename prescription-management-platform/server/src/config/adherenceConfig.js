/**
 * Phase 8 — Configurable Adherence & Guardian Escalation Settings
 *
 * All thresholds are driven by environment variables with safe defaults.
 */
function getAdherenceConfig() {
  const maxReminderAttempts = Math.max(
    1,
    parseInt(process.env.REMINDER_MAX_ATTEMPTS || '3', 10)
  );
  const followUpIntervalMinutes = Math.max(
    1,
    parseInt(process.env.REMINDER_FOLLOWUP_INTERVAL_MINUTES || '15', 10)
  );
  const gracePeriodMinutes = Math.max(
    5,
    parseInt(process.env.ADHERENCE_GRACE_PERIOD_MINUTES || '60', 10)
  );
  const guardianEscalationThreshold = Math.max(
    1,
    parseInt(process.env.GUARDIAN_ESCALATION_THRESHOLD || String(maxReminderAttempts), 10)
  );

  return {
    maxReminderAttempts,
    followUpIntervalMinutes,
    gracePeriodMinutes,
    guardianEscalationThreshold,
  };
}

module.exports = { getAdherenceConfig };
