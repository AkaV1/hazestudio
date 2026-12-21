import { useState } from 'react';
import { LuLoader, LuCheck, LuEye, LuEyeOff } from 'react-icons/lu';
import { PROVIDERS, loadConfig, saveConfig, activeProvider } from '../lib/ai/config.js';
import { COMPLETERS, listModels } from '../lib/ai/adapters.js';
import { TOOLS } from '../lib/ai/tools.js';

/** Conecta el asistente con la IA que prefieras mediante su API. */
export default function AiSettings({ onDone }) {
  const [cfg, setCfg] = useState(loadConfig());
  const [models, setModels] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [show, setShow] = useState(false);
  const pid = cfg.provider;
  const P = PROVIDERS[pid];
  const cur = activeProvider();
  const update = (patch) => setCfg(saveConfig(patch));
  const setField = (field, v) => update({ [field]: { ...cfg[field], [pid]: v } });

  const loadModels = async () => {
    setBusy('models'); setMsg('');
    try {
      const l = await listModels(activeProvider());
      setModels(l);
      setMsg(l.length ? `${l.length} modelos disponibles. Elige uno en el campo «Modelo».` : 'La conexión funciona, pero no devolvió modelos. Escribe el nombre a mano.');
    } catch (e) { setMsg(`⚠ ${e.message}`); } finally { setBusy(''); }
  };
  const test = async () => {
    setBusy('test'); setMsg('');
    try {
      const p = activeProvider();
      const r = await COMPLETERS[p.kind](p, 'Responde con una sola palabra.', [{ role: 'user', text: 'Di: listo' }], [{ name: TOOLS[0].name, description: TOOLS[0].description, parameters: TOOLS[0].parameters }]);
      setMsg(`✓ Conectado. Respuesta: «${(r.text || '(usó una herramienta)').slice(0, 60)}»`);
    } catch (e) { setMsg(`⚠ ${e.message}`); } finally { setBusy(''); }
  };

  const input = 'h-9 w-full rounded-md border border-line bg-app px-2.5 text-[13px] outline-none focus:border-accent';
  return (
    <div className="flex h-full flex-col overflow-y-auto overscroll-contain px-3 py-3 text-[13px]">
      <label className="mb-1 text-[12px] text-muted">Inteligencia artificial</label>
      <select value={pid} onChange={(e) => { update({ provider: e.target.value }); setModels([]); setMsg(''); }} className={input}>
        {Object.entries(PROVIDERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
      </select>
      <p className="mt-1.5 text-[12px] leading-snug text-muted">{P.hint}</p>

      {P.kind !== 'local' && (
        <>
          {(pid === 'ollama' || pid === 'custom' || pid === 'openrouter' || pid === 'openai') && (
            <>
              <label className="mb-1 mt-3 text-[12px] text-muted">Dirección (URL base)</label>
              <input value={cur.base} onChange={(e) => setField('bases', e.target.value)} placeholder="https://…/v1" className={input} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            </>
          )}
          {P.needsKey || pid === 'custom' || pid === 'ollama' ? (
            <>
              <label className="mb-1 mt-3 text-[12px] text-muted">Clave de API{P.needsKey ? '' : ' (opcional)'}</label>
              <div className="flex gap-1.5">
                <input type={show ? 'text' : 'password'} value={cur.key} onChange={(e) => setField('keys', e.target.value.trim())} placeholder="pega tu clave aquí" className={input} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
                <button onClick={() => setShow(!show)} aria-label="Mostrar clave" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line">{show ? <LuEyeOff size={16} /> : <LuEye size={16} />}</button>
              </div>
            </>
          ) : null}
          <label className="mb-1 mt-3 text-[12px] text-muted">Modelo</label>
          <input list="ai-models" value={cur.model} onChange={(e) => setField('models', e.target.value.trim())} placeholder="nombre del modelo" className={input} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <datalist id="ai-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
          <div className="mt-3 flex gap-2">
            <button onClick={loadModels} disabled={!!busy || (P.needsKey && !cur.key)} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-line disabled:opacity-40">
              {busy === 'models' && <LuLoader className="animate-spin" size={14} />} Ver modelos
            </button>
            <button onClick={test} disabled={!!busy || !cur.model} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-line disabled:opacity-40">
              {busy === 'test' && <LuLoader className="animate-spin" size={14} />} Probar conexión
            </button>
          </div>
          <p className="mt-2 text-[11.5px] leading-snug text-muted">
            La clave se guarda solo en este dispositivo y se envía únicamente al proveedor que elegiste. Tus videos nunca se suben: la IA recibe lo que escribes y un resumen de la línea de tiempo (nombres de archivo y tiempos).
          </p>
        </>
      )}
      {msg && <p className="mt-2 text-[12.5px] leading-snug">{msg}</p>}
      <button onClick={onDone} className="mt-4 flex h-10 items-center justify-center gap-2 rounded-full bg-accent text-[14px] font-semibold text-on-accent">
        <LuCheck size={16} /> Listo
      </button>
    </div>
  );
}
