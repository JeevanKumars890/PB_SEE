/**
 * Shared notification dispatcher for MedMate pb_hooks.
 * Supports PocketBase in-app notifications, SMTP email, Twilio SMS, and Web Push webhooks.
 */

function createAndDispatchNotification(app, opts) {
  const {
    patientId,
    recipientUser,
    doseLogId = "",
    type,
    title,
    body,
    payload = {},
    preferChannels = ["in_app", "push"],
  } = opts;

  const patient = app.findRecordById("patients", patientId);
  let externalAlertsAllowed = type === "emergency_sos";
  if (!externalAlertsAllowed && patient.getBool("caregiver_alerts_enabled")) {
    try {
      externalAlertsAllowed = !isWithinQuietHours(patient);
    } catch (error) {
      app.logger().warn("External alert suppressed because quiet hours could not be checked", "error", String(error));
    }
  }
  const notifCol = app.findCollectionByNameOrId("notifications");
  const primaryChannel = externalAlertsAllowed ? preferChannels[0] || "in_app" : "in_app";

  const rec = new Record(notifCol);
  rec.set("patient", patientId);
  rec.set("recipient", recipientUser.id);
  if (doseLogId) rec.set("dose_log", doseLogId);
  rec.set("type", type);
  rec.set("channel", primaryChannel);
  rec.set("title", title);
  rec.set("body", body);
  rec.set("payload", payload);
  rec.set("status", "sent");
  rec.set("sent_at", new Date().toISOString());
  app.save(rec);

  // 1. Optional Web Push Webhook relay
  const pushWebhook = $os.getenv("MEDMATE_PUSH_WEBHOOK_URL");
  if (externalAlertsAllowed && pushWebhook && preferChannels.includes("push")) {
    try {
      const subs = app.findRecordsByFilter(
        "push_subscriptions",
        "user = {:uid}",
        "",
        10,
        0,
        { uid: recipientUser.id }
      );
      if (subs.length > 0) {
        $http.send({
          url: pushWebhook,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title,
            body,
            payload,
            subscriptions: subs.map((s) => ({
              endpoint: s.get("endpoint"),
              keys: { p256dh: s.get("p256dh"), auth: s.get("auth") },
            })),
          }),
          timeout: 5,
        });
      }
    } catch (err) {
      app.logger().warn("MedMate push relay failed", "error", String(err));
    }
  }

  // 2. Optional SMTP Email via PocketBase mailer
  if (externalAlertsAllowed && $os.getenv("MEDMATE_ENABLE_EMAIL") === "true" && preferChannels.includes("email")) {
    const email = recipientUser.getString("email");
    if (email) {
      try {
        const message = new MailerMessage({
          from: {
            address: app.settings().meta.senderAddress || "noreply@medmate.local",
            name: app.settings().meta.senderName || "MedMate Companion",
          },
          to: [{ address: email }],
          subject: `[MedMate] ${title}`,
          html: `<div style="font-family:sans-serif;line-height:1.5">
            <h2>${title}</h2>
            <p>${body}</p>
            <p style="color:#64748b;font-size:12px">MedMate is a medication adherence support tool, not medical advice.</p>
          </div>`,
        });
        app.newMailClient().send(message);
      } catch (err) {
        app.logger().warn("MedMate email failed", "error", String(err));
      }
    }
  }

  // 3. Optional Twilio SMS (behind MEDMATE_ENABLE_SMS=true)
  if (externalAlertsAllowed && $os.getenv("MEDMATE_ENABLE_SMS") === "true" && preferChannels.includes("sms")) {
    const sid = $os.getenv("TWILIO_ACCOUNT_SID");
    const token = $os.getenv("TWILIO_AUTH_TOKEN");
    const from = $os.getenv("TWILIO_FROM_NUMBER");
    const to = recipientUser.getString("phone");

    if (sid && token && from && to) {
      try {
        const authBasic = $security.base64Encode(`${sid}:${token}`);
        $http.send({
          url: `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
          method: "POST",
          headers: {
            Authorization: `Basic ${authBasic}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: `To=${encodeURIComponent(to)}&From=${encodeURIComponent(from)}&Body=${encodeURIComponent(`${title}: ${body}`)}`,
          timeout: 8,
        });
      } catch (err) {
        app.logger().warn("MedMate Twilio SMS failed", "error", String(err));
      }
    }
  }

  return rec;
}

function isWithinQuietHours(patient) {
  const start = patient.getString("quiet_hours_start");
  const end = patient.getString("quiet_hours_end");
  const parseMinutes = (value) => {
    const match = value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const startMinutes = parseMinutes(start);
  const endMinutes = parseMinutes(end);
  if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) return false;

  let localTime;
  try {
    localTime = new Date().toLocaleTimeString("en-GB", {
      timeZone: patient.getString("timezone") || "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  } catch (error) {
    throw new Error(`Invalid patient timezone for notification quiet hours: ${error}`);
  }
  const [hours, minutes] = localTime.split(":").map(Number);
  const nowMinutes = hours * 60 + minutes;

  return startMinutes < endMinutes
    ? nowMinutes >= startMinutes && nowMinutes < endMinutes
    : nowMinutes >= startMinutes || nowMinutes < endMinutes;
}

function writeAuditLog(app, { actorId = "", patientId = "", action, collectionName = "", recordId = "", metadata = {} }) {
  try {
    const auditCol = app.findCollectionByNameOrId("audit_logs");
    const log = new Record(auditCol);
    if (actorId) log.set("actor", actorId);
    if (patientId) log.set("patient", patientId);
    log.set("action", action);
    log.set("collection_name", collectionName);
    log.set("record_id", recordId);
    log.set("metadata", metadata);
    app.save(log);
  } catch (err) {
    app.logger().warn("Audit log write skipped", "error", String(err));
  }
}

module.exports = {
  createAndDispatchNotification,
  writeAuditLog,
};
