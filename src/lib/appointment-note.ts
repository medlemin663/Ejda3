export const APPOINTMENT_NOTE_MAX_LENGTH = 1000;

export const appointmentNotePrompts = [
  "أحتاج الخدمة في المنزل",
  "أحتاج زيارة ميدانية لتقييم العمل",
  "يرجى التواصل معي قبل الوصول",
  "أرغب في معرفة التكلفة النهائية قبل التنفيذ",
] as const;

export function appendAppointmentNote(
  current: string,
  prompt: string,
  maxLength = APPOINTMENT_NOTE_MAX_LENGTH,
): string {
  if (!Number.isInteger(maxLength) || maxLength < 0) {
    return current.slice(0, APPOINTMENT_NOTE_MAX_LENGTH);
  }
  const existing = current.slice(0, maxLength).trim();
  const addition = prompt.trim();
  if (!addition || existing.includes(addition)) return existing;
  const separator = existing ? "\n" : "";
  const available = Math.max(0, maxLength - existing.length - separator.length);
  if (available === 0) return existing;
  const clipped = addition.slice(0, available);
  return clipped ? \`${existing}${separator}${clipped}\` : existing;
}
