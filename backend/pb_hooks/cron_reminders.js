/**
 * 1-Minute Cron Engine:
 * 1. Materialize today's dose_logs from active schedules
 * 2. Dispatch due reminders & escalating snooze/repeat reminders
 * 3. Detect missed doses past grace_period_minutes and run escalation chain:
 *    Primary Caregiver -> Secondary Caregiver -> Emergency Contact
 * 4. Check upcoming medicine expiries (14 days)
 * 5. Remind patients and caregivers about appointments (24 hours ahead)
 */

const { createAndDispatchNotification } = require(__hooks + "/lib_notify.js");

function toLocalYMD(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseTodayTime(timeOfDay) {
  const [hh, mm] = String(timeOfDay || "08:00").split(":").map((n) => parseInt(n, 10));
  const d = new Date();
  d.setHours(isNaN(hh) ? 8 : hh, isNaN(mm) ? 0 : mm, 0, 0);
  return d;
}

function runMedMateCronTick(app) {
  const now = new Date();
  const todayStr = toLocalYMD(now);
  const dow = now.getDay();

  // -------------------------------------------------------------------------
  // Step 1: Materialize today's dose_logs for active schedules
  // -------------------------------------------------------------------------
  const schedules = app.findRecordsByFilter("schedules", "is_active = true", "", 500, 0);
  const doseLogsCol = app.findCollectionByNameOrId("dose_logs");

  for (const sched of schedules) {
    try {
      const days = JSON.parse(sched.getString("days_of_week") || "[0,1,2,3,4,5,6]");
      if (Array.isArray(days) && !days.includes(dow)) continue;

      const existing = app.findRecordsByFilter(
        "dose_logs",
        "schedule = {:sid} && local_date = {:dt}",
        "",
        1,
        0,
        { sid: sched.id, dt: todayStr }
      );
      if (existing.length > 0) continue;

      const med = app.findRecordById("medicines", sched.getString("medicine"));
      if (!med.getBool("is_active")) continue;

      const scheduledFor = parseTodayTime(sched.getString("time_of_day"));
      const log = new Record(doseLogsCol);
      log.set("patient", sched.getString("patient"));
      log.set("medicine", med.id);
      log.set("schedule", sched.id);
      log.set("scheduled_for", scheduledFor.toISOString());
      log.set("local_date", todayStr);
      log.set("status", "pending");
      log.set("reminder_attempts", 0);
      log.set("escalation_level", 0);
      log.set("source", "cron");
      app.save(log);
    } catch (_) {}

  }

  // -------------------------------------------------------------------------
  // Step 2 & 3: Reminders, snooze wakeups & missed-dose escalation
  // -------------------------------------------------------------------------
  const activeLogs = app.findRecordsByFilter(
    "dose_logs",
    "local_date = {:dt} && (status = 'pending' || status = 'snoozed')",
    "",
    500,
    0,
    { dt: todayStr }
  );

  for (const log of activeLogs) {
    try {
      const patient = app.findRecordById("patients", log.getString("patient"));
      const med = app.findRecordById("medicines", log.getString("medicine"));
      const graceMins = patient.getInt("grace_period_minutes") || 30;
      const scheduledAt = new Date(log.getString("scheduled_for"));
      const minsSinceScheduled = (now.getTime() - scheduledAt.getTime()) / 60000;

      // Wake up expired snooze
      if (log.getString("status") === "snoozed") {
        const snoozeUntil = new Date(log.getString("snoozed_until") || 0);
        if (now >= snoozeUntil) {
          log.set("status", "pending");
          app.save(log);
        } else {
          continue;
        }
      }

      // Due reminder & escalating patient repeats (at 0m, +10m, +20m)
      const attempts = log.getInt("reminder_attempts") || 0;
      const patientUserId = patient.getString("user");

      if (minsSinceScheduled >= 0 && minsSinceScheduled < graceMins) {
        const shouldSendAttempt =
          (attempts === 0 && minsSinceScheduled >= 0) ||
          (attempts === 1 && minsSinceScheduled >= 10) ||
          (attempts === 2 && minsSinceScheduled >= 20);

        if (shouldSendAttempt && patientUserId) {
          const patientUser = app.findRecordById("users", patientUserId);
          createAndDispatchNotification(app, {
            patientId: patient.id,
            recipientUser: patientUser,
            doseLogId: log.id,
            type: "dose_reminder",
            title: attempts === 0 ? `Time for ${med.getString("name")}` : `Reminder (${attempts + 1}): ${med.getString("name")}`,
            body: `Please take ${med.getString("dosage")} (${med.getString("food_rule").replace("_", " ")}).`,
            payload: { medicineId: med.id, doseLogId: log.id },
            preferChannels: ["in_app", "push"],
          });
          log.set("reminder_attempts", attempts + 1);
          app.save(log);
        }
      }

      // Grace period exceeded -> Mark missed & escalate to caregivers
      if (minsSinceScheduled >= graceMins) {
        log.set("status", "missed");
        log.set("escalation_level", 1);
        app.save(log);

        const links = app.findRecordsByFilter(
          "caregivers_links",
          "patient = {:pid} && status = 'active' && link_role != 'doctor'",
          "priority",
          10,
          0,
          { pid: patient.id }
        );

        for (const link of links) {
          const recipient = app.findRecordById("users", link.getString("caregiver"));
          createAndDispatchNotification(app, {
            patientId: patient.id,
            recipientUser: recipient,
            doseLogId: log.id,
            type: "missed_dose",
            title: `Missed Dose Alert: ${patient.getString("full_name")}`,
            body: `${patient.getString("full_name")} has not logged ${med.getString("name")} (${med.getString("dosage")}) within ${graceMins} min.`,
            payload: {
              medicineId: med.id,
              doseLogId: log.id,
              escalationRole: link.getString("link_role"),
            },
            preferChannels: ["in_app", "push", "email", "sms"],
          });
        }
      }
    } catch (err) {
      app.logger().warn("Cron dose check error", "error", String(err));
    }
  }

  // -------------------------------------------------------------------------
  // Step 4: Expiry Alerts (within 14 days)
  // -------------------------------------------------------------------------
  try {
    const twoWeeksFromNow = new Date(now.getTime() + 14 * 86400000).toISOString();
    const expiringRefills = app.findRecordsByFilter(
      "refills",
      "expiry_date != '' && expiry_date <= {:cutoff} && expiry_alert_sent = false",
      "",
      50,
      0,
      { cutoff: twoWeeksFromNow }
    );

    for (const refill of expiringRefills) {
      const patient = app.findRecordById("patients", refill.getString("patient"));
      const med = app.findRecordById("medicines", refill.getString("medicine"));
      const uids = [patient.getString("user"), ...(patient.getStringSlice("authorized_caregivers") || [])].filter(Boolean);

      for (const uid of new Set(uids)) {
        const u = app.findRecordById("users", uid);
        createAndDispatchNotification(app, {
          patientId: patient.id,
          recipientUser: u,
          type: "expiry_alert",
          title: `Medicine Expiring Soon: ${med.getString("name")}`,
          body: `${med.getString("name")} for ${patient.getString("full_name")} expires on ${refill.getString("expiry_date").slice(0, 10)}.`,
          preferChannels: ["in_app", "push"],
        });
      }
      refill.set("expiry_alert_sent", true);
      app.save(refill);
    }
  } catch (_) {}

  // -------------------------------------------------------------------------
  // Step 5: Appointment reminders (once, within 24 hours)
  // -------------------------------------------------------------------------
  try {
    const nowIso = now.toISOString();
    const tomorrowIso = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const upcomingAppointments = app.findRecordsByFilter(
      "appointments",
      "starts_at >= {:now} && starts_at <= {:cutoff} && reminder_sent = false",
      "starts_at",
      100,
      0,
      { now: nowIso, cutoff: tomorrowIso }
    );

    for (const appointment of upcomingAppointments) {
      const patient = app.findRecordById("patients", appointment.getString("patient"));
      const recipients = [
        patient.getString("user"),
        ...(patient.getStringSlice("authorized_caregivers") || []),
      ].filter(Boolean);
      const startsAt = new Date(appointment.getString("starts_at")).toLocaleString("en-US", {
        timeZone: patient.getString("timezone") || "UTC",
      });

      for (const userId of new Set(recipients)) {
        const recipient = app.findRecordById("users", userId);
        createAndDispatchNotification(app, {
          patientId: patient.id,
          recipientUser: recipient,
          type: "dose_reminder",
          title: `Upcoming appointment: ${appointment.getString("title")}`,
          body: `${patient.getString("full_name")} has an appointment at ${startsAt}.`,
          payload: { appointmentId: appointment.id },
          preferChannels: ["in_app"],
        });
      }

      appointment.set("reminder_sent", true);
      app.save(appointment);
    }
  } catch (err) {
    app.logger().warn("Appointment reminder error", "error", String(err));
  }
}

module.exports = { runMedMateCronTick };
