export function formatLocalDate(value: number | string) {
  let timeZone: string | undefined;
  try { timeZone = localStorage.getItem('mysample-time-zone') || undefined; } catch {}
  const locale = document.documentElement.lang || undefined;
  const options = { dateStyle: 'medium', timeStyle: 'short' } as const;
  const date = new Date(value);
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, options).format(date);
  }
}
