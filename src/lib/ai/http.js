import { Capacitor, CapacitorHttp } from '@capacitor/core';

/**
 * POST/GET JSON. En el APK usa la red nativa (sin CORS y con acceso a servidores de la red local);
 * en el navegador usa fetch.
 */
export async function httpJson(url, { method = 'POST', headers = {}, body, timeout = 90000 } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (Capacitor.isNativePlatform()) {
    const r = await CapacitorHttp.request({ url, method, headers: h, data: body, connectTimeout: 20000, readTimeout: timeout, responseType: 'json' });
    let data = r.data;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch { /* texto */ } }
    return { ok: r.status >= 200 && r.status < 300, status: r.status, data };
  }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
    let data = null;
    try { data = await r.json(); } catch { /* sin cuerpo */ }
    return { ok: r.ok, status: r.status, data };
  } catch (e) {
    throw new Error(e?.name === 'AbortError' ? 'La IA tardó demasiado en responder' : `No se pudo conectar (${e?.message || 'red'}). Revisa la dirección y tu conexión.`);
  } finally {
    clearTimeout(t);
  }
}

export function apiError(r) {
  const d = r.data;
  const msg = d?.error?.message || d?.error || d?.message || (typeof d === 'string' ? d : '');
  if (r.status === 401 || r.status === 403) return `La clave no es válida o no tiene permiso (${r.status}). ${String(msg).slice(0, 120)}`;
  if (r.status === 404) return `No encontré el modelo o la dirección (404). ${String(msg).slice(0, 120)}`;
  if (r.status === 429) return `Demasiadas peticiones o sin saldo (429). ${String(msg).slice(0, 120)}`;
  return `Error ${r.status}: ${String(msg).slice(0, 200) || 'sin detalle'}`;
}
