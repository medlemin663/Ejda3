export function normalizeMauritaniaWhatsAppNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  const international = digits.length === 8 ? `222${digits}` : digits;
  return /^222[2-4]\d{7}$/.test(international) ? international : null;
}

export function buildWhatsAppUrl(
  phone: string | null | undefined,
  message: string,
): string | null {
  const number = normalizeMauritaniaWhatsAppNumber(phone);
  if (!number) return null;
  const text = message.trim().slice(0, 1000);
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
