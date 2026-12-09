const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function isValidMedicationSchedule(times) {
  if (!Array.isArray(times) || times.length === 0) return false;
  const values = times.map((entry) => String(entry?.time_of_day || entry?.time || ""));
  return values.every((time) => TIME_PATTERN.test(time)) && new Set(values).size === values.length;
}
