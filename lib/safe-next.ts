/** Destination interne uniquement. Les navigateurs ignorent tabulations et retours : « /\\t/site.com » mènerait ailleurs. */
export function safeNext(v: unknown, fallback = '/compte') {
  if (typeof v !== 'string' || !v.startsWith('/') || /[\\\u0000-\u0020\u007f]/.test(v)) return fallback
  const base = 'http://interne.invalid'
  try {
    const u = new URL(v, base)
    return u.origin === base && !u.pathname.startsWith('//') ? u.pathname + u.search + u.hash : fallback
  } catch { return fallback }
}
