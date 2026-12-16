export const recordLogoKey = 'mysample-record-print-logo';
export const recordLogoPattern = /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/;
export function readRecordLogo() {
  try {
    const value = localStorage.getItem(recordLogoKey) ?? '';
    return recordLogoPattern.test(value) ? value : '';
  } catch { return ''; }
}
