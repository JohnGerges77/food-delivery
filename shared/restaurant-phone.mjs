// Accept only a whole phone number or a WhatsApp short link. A wa.me query can
// contain a draft message, which is deliberately discarded.
export function restaurantPhoneText(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  const text = value.trim().replace(/[\u0660-\u0669\u06f0-\u06f9]/g,
    digit => String(digit.charCodeAt(0) & 15));
  if (!text) return '';
  const link = /^https:\/\/wa\.me\/([1-9][0-9]{6,14})\/?(?:\?[^\s#]*)?$/i.exec(text);
  if (link) return `+${link[1]}`;
  if (text.length > 80 || !/^\+?[0-9\s().-]+$/.test(text)) return null;
  const compact = text.replace(/[\s().-]/g, '');
  if (!/[0-9]/.test(compact)) return null;
  return compact.startsWith('00') ? `+${compact.slice(2)}` : compact;
}
