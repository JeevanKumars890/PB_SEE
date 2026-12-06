/// <reference path="../pb_data/types.d.ts" />

/**
 * Caregiver/Doctor access synchronization & invite code generation.
 */

onRecordCreate((e) => {
  const code = e.record.getString("invite_code");
  if (!code) {
    e.record.set("invite_code", $security.randomStringWithAlphabet(8, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"));
  }
  if (!e.record.getString("timezone")) {
    e.record.set("timezone", "Asia/Kolkata");
  }
  if (!e.record.getInt("grace_period_minutes")) {
    e.record.set("grace_period_minutes", 30);
  }
  e.next();
}, "patients");

onRecordAfterCreateSuccess((e) => {
  const { syncPatientAccessLists } = require(__hooks + "/lib_helpers.js");
  syncPatientAccessLists(e.app, e.record.getString("patient"));
}, "caregivers_links");

onRecordAfterUpdateSuccess((e) => {
  const { syncPatientAccessLists } = require(__hooks + "/lib_helpers.js");
  syncPatientAccessLists(e.app, e.record.getString("patient"));
}, "caregivers_links");

onRecordAfterDeleteSuccess((e) => {
  const { syncPatientAccessLists } = require(__hooks + "/lib_helpers.js");
  syncPatientAccessLists(e.app, e.record.getString("patient"));
}, "caregivers_links");
