/* Память браузера. В закрытых режимах она недоступна: тогда всё работает, но не запоминается. */
export function recall(key, fallback = null) {
  try { return JSON.parse(localStorage.getItem('dn-' + key)) ?? fallback } catch { return fallback }
}
export function remember(key, value) {
  try { localStorage.setItem('dn-' + key, JSON.stringify(value)) } catch { /* не запомнили, и ладно */ }
}
export function forget(key) {
  try { localStorage.removeItem('dn-' + key) } catch { /* нечего забывать */ }
}
