import { messages } from './messages.mjs';
import { componentMessages } from './component-messages';

export type Locale = 'pt-BR' | 'en' | 'es';
const missingKeys = new Set<string>();
const localeOf = (pathname: string): Locale => pathname.startsWith('/en/') || pathname === '/en' ? 'en' : pathname.startsWith('/es/') || pathname === '/es' ? 'es' : 'pt-BR';

export function getI18n(pathname: string) {
  const locale = localeOf(pathname);
  const t = (source: string): string => {
    if (locale === 'pt-BR') return source;
    // Fixture identifiers and codes are data, not interface copy.
    if (/^[A-Z0-9][A-Z0-9._-]*$/.test(source) && /\d/.test(source)) return source;
    const own = (messages as Record<'en' | 'es', Record<string, string>>)[locale]?.[source];
    const component = componentMessages[source]?.[locale === 'en' ? 0 : 1];
    const value = own ?? component;
    if (!value) {
      missingKeys.add(`${locale}:${source}`);
      if (import.meta.env.PROD) throw new Error(`Missing ${locale} translation: ${source}`);
    }
    return value ?? source;
  };
  const href = (path: string, targetLocale: Locale = locale): string => {
    if (!path.startsWith('/') || path.startsWith('//') || /\.[a-z0-9]+(?:[?#]|$)/i.test(path)) return path;
    const [pathnamePart, ...tail] = path.split(/(?=[?#])/);
    const clean = pathnamePart.replace(/^\/(en|es)(?=\/|$)/, '') || '/';
    const prefix = targetLocale === 'pt-BR' ? '' : `/${targetLocale}`;
    if (import.meta.env.PUBLIC_MYSAMPLE_DEMO === 'true') {
      const route = clean === '/samples/sample01' ? '/samples/record/' : clean.replace(/\/?$/, '/');
      const query = clean === '/samples/sample01' ? '?id=V0E8TZK05MDHJYSY' : tail.join('');
      return `/MySample${prefix}${route}${query}`;
    }
    return `${prefix}${clean === '/' ? '/' : clean}${tail.join('')}`;
  };
  return { locale, t, href, missingKeys };
}
