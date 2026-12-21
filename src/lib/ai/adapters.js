// Un adaptador por familia de API. Todos reciben el historial en un formato neutro:
//   {role:'user', text} | {role:'assistant', text, calls:[{id,name,args}], raw?} | {role:'tool', results:[{id,name,content}]}
// y devuelven {text, calls:[{id,name,args}], raw?}.
import { httpJson, apiError } from './http.js';

const parseArgs = (s) => { if (s && typeof s === 'object') return s; try { return JSON.parse(s || '{}'); } catch { return {}; } };

// ------------------------------------------------------------------ OpenAI y compatibles
function toOpenAI(system, history) {
  const out = [{ role: 'system', content: system }];
  for (const m of history) {
    if (m.role === 'user') out.push({ role: 'user', content: m.text });
    else if (m.role === 'assistant') {
      const o = { role: 'assistant', content: m.text || null };
      if (m.calls?.length) o.tool_calls = m.calls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args || {}) } }));
      out.push(o);
    } else for (const r of m.results) out.push({ role: 'tool', tool_call_id: r.id, content: r.content });
  }
  return out;
}

export async function openaiComplete(p, system, history, tools) {
  const headers = {};
  if (p.key) headers.Authorization = `Bearer ${p.key}`;
  if (p.id === 'openrouter') { headers['X-Title'] = 'Haze Studio'; }
  const body = { model: p.model, messages: toOpenAI(system, history), tools: tools.map((t) => ({ type: 'function', function: t })), tool_choice: 'auto' };
  const r = await httpJson(`${p.base}/chat/completions`, { headers, body });
  if (!r.ok) throw new Error(apiError(r));
  const msg = r.data?.choices?.[0]?.message;
  if (!msg) throw new Error('La IA no devolvió respuesta');
  return {
    text: (typeof msg.content === 'string' ? msg.content : (msg.content || []).map((x) => x.text || '').join('')).replace(/<think>[\s\S]*?<\/think>/g, '').trim(),
    calls: (msg.tool_calls || []).map((c) => ({ id: c.id, name: c.function?.name, args: parseArgs(c.function?.arguments) })),
  };
}

// ------------------------------------------------------------------ Anthropic (Claude)
function toAnthropic(history) {
  const out = [];
  for (const m of history) {
    if (m.role === 'user') out.push({ role: 'user', content: m.text });
    else if (m.role === 'assistant') {
      const blocks = [];
      if (m.text) blocks.push({ type: 'text', text: m.text });
      for (const c of m.calls || []) blocks.push({ type: 'tool_use', id: c.id, name: c.name, input: c.args || {} });
      out.push({ role: 'assistant', content: blocks.length ? blocks : [{ type: 'text', text: '…' }] });
    } else out.push({ role: 'user', content: m.results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: r.content })) });
  }
  return out;
}

export async function anthropicComplete(p, system, history, tools) {
  const body = {
    model: p.model, max_tokens: 1024, system, messages: toAnthropic(history),
    tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })),
  };
  const r = await httpJson(`${p.base}/messages`, {
    headers: { 'x-api-key': p.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body,
  });
  if (!r.ok) throw new Error(apiError(r));
  const parts = r.data?.content || [];
  return {
    text: parts.filter((x) => x.type === 'text').map((x) => x.text).join('\n').trim(),
    calls: parts.filter((x) => x.type === 'tool_use').map((x) => ({ id: x.id, name: x.name, args: x.input || {} })),
  };
}

// ------------------------------------------------------------------ Google Gemini
function toGemini(history) {
  const out = [];
  for (const m of history) {
    if (m.role === 'user') out.push({ role: 'user', parts: [{ text: m.text }] });
    else if (m.role === 'assistant') {
      if (m.raw) out.push(m.raw); // se devuelve tal cual (incluye las firmas de razonamiento que Gemini exige)
      else {
        const parts = [];
        if (m.text) parts.push({ text: m.text });
        for (const c of m.calls || []) parts.push({ functionCall: { name: c.name, args: c.args || {} } });
        out.push({ role: 'model', parts: parts.length ? parts : [{ text: '…' }] });
      }
    } else out.push({ role: 'user', parts: m.results.map((r) => ({ functionResponse: { name: r.name, ...(r.id && !String(r.id).startsWith('g_') ? { id: r.id } : {}), response: { result: r.content } } })) });
  }
  return out;
}

const geminiSchema = (s) => {
  // Gemini usa un subconjunto de JSON Schema: sin additionalProperties
  if (Array.isArray(s)) return s.map(geminiSchema);
  if (s && typeof s === 'object') {
    const o = {};
    for (const [k, v] of Object.entries(s)) if (k !== 'additionalProperties') o[k] = geminiSchema(v);
    return o;
  }
  return s;
};

export async function geminiComplete(p, system, history, tools) {
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: toGemini(history),
    tools: [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, ...(Object.keys(t.parameters.properties || {}).length ? { parameters: geminiSchema(t.parameters) } : {}) })) }],
  };
  const r = await httpJson(`${p.base}/models/${encodeURIComponent(p.model.replace(/^models\//, ''))}:generateContent`, { headers: { 'x-goog-api-key': p.key }, body });
  if (!r.ok) throw new Error(apiError(r));
  const content = r.data?.candidates?.[0]?.content;
  if (!content) throw new Error(r.data?.promptFeedback?.blockReason ? `La IA bloqueó la petición (${r.data.promptFeedback.blockReason})` : 'La IA no devolvió respuesta');
  const parts = content.parts || [];
  let n = 0;
  return {
    text: parts.filter((x) => x.text && !x.thought).map((x) => x.text).join('\n').trim(),
    calls: parts.filter((x) => x.functionCall).map((x) => ({ id: x.functionCall.id || `g_${Date.now()}_${n++}`, name: x.functionCall.name, args: x.functionCall.args || {} })),
    raw: content,
  };
}

// ------------------------------------------------------------------ listar modelos y probar
export async function listModels(p) {
  if (p.kind === 'gemini') {
    const r = await httpJson(`${p.base}/models?pageSize=200`, { method: 'GET', headers: { 'x-goog-api-key': p.key } });
    if (!r.ok) throw new Error(apiError(r));
    return (r.data?.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
  }
  if (p.kind === 'anthropic') {
    const r = await httpJson(`${p.base}/models?limit=100`, { method: 'GET', headers: { 'x-api-key': p.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } });
    if (!r.ok) throw new Error(apiError(r));
    return (r.data?.data || []).map((m) => m.id);
  }
  const r = await httpJson(`${p.base}/models`, { method: 'GET', headers: p.key ? { Authorization: `Bearer ${p.key}` } : {} });
  if (!r.ok) throw new Error(apiError(r));
  return (r.data?.data || r.data?.models || []).map((m) => m.id || m.name).filter(Boolean);
}

export const COMPLETERS = { openai: openaiComplete, anthropic: anthropicComplete, gemini: geminiComplete };
