import { useEffect, useRef, useState } from 'react';
import { LuSend, LuSparkles, LuLoader, LuBrain, LuSettings2 } from 'react-icons/lu';
import { runPrompt } from '../lib/ai/agent.js';
import { cloudReady, activeProvider } from '../lib/ai/config.js';
import AiSettings from './AiSettings.jsx';
import { LLM_MODELS, loadLlm, llmLoaded, applyBundledLlm, nativeStatus, nativeLoad } from '../lib/llm.js';
import { bundled, markBundled } from '../lib/asr.js';


// la conversación se conserva al cerrar y abrir el panel
let history = [{ who: 'ai', text: 'Hola, soy Haze. Cuéntame con tus palabras qué quieres hacer con tu video y lo hago, o pregúntame lo que quieras sobre edición.' }];
let savedModel = (() => { try { return localStorage.getItem('hz_llm'); } catch { return null; } })(); // null = nunca elegido

function AiHeader({ onBack }) {
  return (
    <div className="flex items-center gap-2 border-b border-line/70 px-3 py-2">
      <LuBrain size={16} className="shrink-0 text-accent" />
      <span className="flex-1 text-[12.5px] text-[#d7d7df]">Conectar una IA</span>
      <button onClick={onBack} className="flex h-8 items-center rounded-full border border-line px-3 text-[12px]">Volver</button>
    </div>
  );
}

export function AssistantPanel() {
  const [msgs, setMsgs] = useState(history);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [model, setModel] = useState(savedModel ?? ''); // '' = solo comandos
  const [, bump] = useState(0);
  const [settings, setSettings] = useState(false);
  const [loadingLlm, setLoadingLlm] = useState('');
  const [native, setNative] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    // IA nativa incluida en el APK: se prepara en segundo plano para que la primera respuesta no tarde
    nativeStatus().then(async (st) => {
      if (!st.available) return;
      setNative(true);
      try {
        setLoadingLlm('Preparando la IA…');
        await nativeLoad();
      } catch (e) {
        push({ who: 'ai', text: `⚠ ${e.message}` });
      } finally {
        setLoadingLlm('');
      }
    });
  }, []);

  useEffect(() => {
    // si la IA ya viene incluida en la app, queda activada sin descargar nada (se carga al usarla)
    bundled().then((b) => {
      applyBundledLlm(b);
      const pick = ['good', 'light'].find((k) => b.lib && b.models.includes(LLM_MODELS[k].id));
      if (savedModel === null && pick) setModel(pick);
      bump((n) => n + 1);
    });
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [msgs, busy]);

  const push = (m) => setMsgs((a) => (history = [...a, m]));

  const send = async (t) => {
    const q = (t ?? text).trim();
    if (!q || busy) return;
    setText('');
    push({ who: 'me', text: q });
    setBusy('Trabajando…');
    try {
      const r = await runPrompt(q, { llmKey: model || null, ui: { status: setBusy } });
      push({ who: 'ai', text: r });
    } catch (e) {
      push({ who: 'ai', text: `⚠ ${e?.message || 'Algo salió mal'}` });
    } finally {
      setBusy('');
    }
  };

  const pickModel = async (k) => {
    setModel(k);
    savedModel = k;
    try { localStorage.setItem('hz_llm', k); } catch { /* sin almacenamiento */ }
    if (!k || llmLoaded(k)) return;
    try {
      setLoadingLlm('Preparando IA…');
      await loadLlm(k, setLoadingLlm);
      push({ who: 'ai', text: 'IA lista. Ahora entiendo frases más libres.' });
    } catch (e) {
      push({ who: 'ai', text: `⚠ ${e.message}` });
      setModel('');
    } finally {
      setLoadingLlm('');
    }
  };

  if (settings) return <div className="flex h-full flex-col"><AiHeader onBack={() => setSettings(false)} /><AiSettings onDone={() => { setSettings(false); bump((n) => n + 1); }} /></div>;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-line/70 px-3 py-2">
        <LuBrain size={16} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#d7d7df]">
          {cloudReady() ? `${activeProvider().label} · ${activeProvider().model}` : native ? 'IA incluida en la app' : 'Sin IA conectada'}
        </span>
        <button onClick={() => setSettings(!settings)} className="flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-[12px]">
          <LuSettings2 size={14} /> {settings ? 'Volver' : 'Conectar IA'}
        </button>
      </div>
      {loadingLlm && (
        <div className="flex items-center gap-2 px-3 py-1.5 text-[12px] text-accent"><LuLoader className="animate-spin" size={14} /> {loadingLlm}</div>
      )}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-3 py-2">
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.who === 'me' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-[13px] leading-snug ${m.who === 'me' ? 'bg-accent text-on-accent' : 'bg-panel2 text-[#e8e8ee]'}`}>
              {m.text}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-[12px] text-muted"><LuLoader className="animate-spin" size={14} /> {busy}</div>
        )}
        <div ref={endRef} />
      </div>
      <div className="flex items-center gap-2 border-t border-line/70 px-3 py-2">
        <LuSparkles size={16} className="shrink-0 text-accent" />
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Habla conmigo o pídeme algo…"
          className="h-9 min-w-0 flex-1 rounded-full border border-line bg-app px-3 text-[14px] outline-none focus:border-accent"
        />
        <button onClick={() => send()} disabled={!!busy || !text.trim()} aria-label="Enviar" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent disabled:opacity-40">
          <LuSend size={16} />
        </button>
      </div>
    </div>
  );
}
