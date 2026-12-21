// Proveedores de IA conectables por API. La clave se guarda solo en este dispositivo.
export const PROVIDERS = {
  local: { label: 'En el dispositivo (sin internet)', kind: 'local', needsKey: false, hint: 'Usa la IA que viene dentro del APK con IA. Entiende menos que una IA en la nube, pero no necesita internet ni clave.' },
  openai: { label: 'OpenAI (ChatGPT)', kind: 'openai', base: 'https://api.openai.com/v1', needsKey: true, model: '', hint: 'Clave en platform.openai.com/api-keys. Escribe el nombre del modelo que quieras usar o pulsa «Ver modelos».' },
  anthropic: { label: 'Anthropic (Claude)', kind: 'anthropic', base: 'https://api.anthropic.com/v1', needsKey: true, model: '', hint: 'Clave en console.anthropic.com. Escribe el modelo o pulsa «Ver modelos».' },
  gemini: { label: 'Google (Gemini)', kind: 'gemini', base: 'https://generativelanguage.googleapis.com/v1beta', needsKey: true, model: '', hint: 'Clave gratuita en aistudio.google.com/apikey.' },
  openrouter: { label: 'OpenRouter (cientos de modelos)', kind: 'openai', base: 'https://openrouter.ai/api/v1', needsKey: true, model: '', hint: 'Una sola clave para modelos de muchas empresas. Hay modelos gratuitos. Clave en openrouter.ai/keys.' },
  groq: { label: 'Groq', kind: 'openai', base: 'https://api.groq.com/openai/v1', needsKey: true, model: '', hint: 'Muy rápido y con plan gratuito. Clave en console.groq.com/keys.' },
  mistral: { label: 'Mistral', kind: 'openai', base: 'https://api.mistral.ai/v1', needsKey: true, model: '', hint: 'Clave en console.mistral.ai.' },
  deepseek: { label: 'DeepSeek', kind: 'openai', base: 'https://api.deepseek.com/v1', needsKey: true, model: '', hint: 'Clave en platform.deepseek.com.' },
  ollama: { label: 'Ollama / LM Studio (tu computadora)', kind: 'openai', base: 'http://192.168.1.10:11434/v1', needsKey: false, model: '', hint: 'Cambia la dirección por la IP de tu computadora en la misma red wifi. Ollama debe estar abierto a la red (OLLAMA_HOST=0.0.0.0).' },
  custom: { label: 'Otra (compatible con OpenAI)', kind: 'openai', base: '', needsKey: false, model: '', hint: 'Cualquier servicio con la API de chat de OpenAI: pega su dirección base (termina en /v1), la clave y el modelo.' },
};

const KEY = 'haze_ai_v1';
let cache = null;

export function loadConfig() {
  if (cache) return cache;
  let c = {};
  try { c = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* sin almacenamiento */ }
  cache = { provider: c.provider || 'local', keys: c.keys || {}, models: c.models || {}, bases: c.bases || {} };
  return cache;
}

export function saveConfig(patch) {
  const c = loadConfig();
  cache = { ...c, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* sin almacenamiento */ }
  return cache;
}

/** Ajustes efectivos del proveedor elegido. */
export function activeProvider() {
  const c = loadConfig();
  const p = PROVIDERS[c.provider] || PROVIDERS.local;
  return {
    id: c.provider,
    ...p,
    base: (c.bases[c.provider] ?? p.base ?? '').replace(/\/+$/, ''),
    key: c.keys[c.provider] || '',
    model: c.models[c.provider] || p.model || '',
  };
}

/** ¿Hay una IA en la nube lista para usarse? */
export function cloudReady() {
  const p = activeProvider();
  if (p.kind === 'local') return false;
  return !!p.model && !!p.base && (!p.needsKey || !!p.key);
}
