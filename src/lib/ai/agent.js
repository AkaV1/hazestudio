// Asistente conversacional: la IA elige y encadena herramientas del editor. Sin comandos.
import { ACTIONS, runPrompt as runLocal } from '../assistant.js';
import { activeProvider, cloudReady } from './config.js';
import { COMPLETERS } from './adapters.js';
import { TOOLS, SYSTEM_PROMPT } from './tools.js';

const history = [];
const MAX_STEPS = 8;

export function resetConversation() { history.length = 0; }

/** Responde a la persona. ui = { status(msg) }. */
export async function runPrompt(text, { llmKey = null, ui } = {}) {
  if (!cloudReady()) return runLocal(text, { llmKey, ui });
  const p = activeProvider();
  const complete = COMPLETERS[p.kind];
  history.push({ role: 'user', text });
  if (history.length > 40) history.splice(0, history.length - 40);
  const log = [];
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      ui?.status?.(step ? 'Trabajando en tu video…' : 'Pensando…');
      const r = await complete(p, SYSTEM_PROMPT, history, TOOLS.map(({ name, description, parameters }) => ({ name, description, parameters })));
      history.push({ role: 'assistant', text: r.text, calls: r.calls, raw: r.raw });
      if (!r.calls.length) return r.text || (log.length ? log.join('\n') : 'Listo.');
      const results = [];
      for (const c of r.calls) {
        const tool = TOOLS.find((t) => t.name === c.name);
        let out;
        try {
          if (!tool) throw new Error('Esa herramienta no existe');
          out = await ACTIONS[tool.action].run(c.args || {}, ui);
        } catch (e) {
          out = `Error: ${e?.message || e}`;
        }
        results.push({ id: c.id, name: c.name, content: String(out ?? 'ok') });
        if (c.name !== 'get_project_state') log.push(String(out));
      }
      history.push({ role: 'tool', results });
    }
    return 'Hice varios cambios pero me quedé sin pasos; dime si falta algo.';
  } catch (e) {
    // la petición fallida no debe dejar el historial roto (un tool_call sin respuesta rompe las siguientes)
    while (history.length && history[history.length - 1].role !== 'user') history.pop();
    history.pop();
    throw e;
  }
}
