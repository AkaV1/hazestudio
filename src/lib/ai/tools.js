// Herramientas que la IA puede usar. Cada una apunta a una acción de assistant.js (ACTIONS).
import { LUTS, TRANSITIONS, RATIOS } from '../presets.js';
import { SUB_STYLES } from '../subtitles.js';
import { PRESETS as RAMP } from '../../components/SpeedRamp.jsx';

const none = { type: 'object', properties: {} };
const obj = (properties, required = []) => ({ type: 'object', properties, required });

export const TOOLS = [
  { name: 'get_project_state', action: 'get_state', description: 'Devuelve qué hay en la línea de tiempo: clips con su id, tipo, tiempos, cuál está seleccionado, posición del cabezal y formato. Úsala antes de actuar si no sabes qué hay.', parameters: none },
  { name: 'select_clip', action: 'select_clip', description: 'Selecciona un clip por su id (de get_project_state) para poder editarlo.', parameters: obj({ clip_id: { type: 'string' } }, ['clip_id']) },
  { name: 'go_to_time', action: 'goto', description: 'Mueve el cabezal a un segundo concreto, o al inicio o al final.', parameters: obj({ time: { type: 'string', description: 'segundos como número, "start" o "end"' } }, ['time']) },
  { name: 'split_at_playhead', action: 'split', description: 'Corta el clip bajo el cabezal en dos.', parameters: none },
  { name: 'delete_selected_clip', action: 'delete', description: 'Borra el clip seleccionado.', parameters: none },
  { name: 'duplicate_selected_clip', action: 'duplicate', description: 'Duplica el clip seleccionado.', parameters: none },
  { name: 'undo', action: 'undo', description: 'Deshace la última acción.', parameters: none },
  { name: 'redo', action: 'redo', description: 'Rehace lo deshecho.', parameters: none },
  { name: 'set_speed', action: 'speed', description: 'Velocidad constante del clip (0.25 lento a 8 rápido; 1 es normal).', parameters: obj({ value: { type: 'number' } }, ['value']) },
  { name: 'speed_ramp', action: 'speed_ramp', description: 'Rampa de velocidad (velocidad que cambia dentro del clip).', parameters: obj({ preset: { type: 'string', enum: RAMP.map((p) => p.label) } }, ['preset']) },
  { name: 'set_volume', action: 'volume', description: 'Volumen del clip, de 0 a 200 (100 normal).', parameters: obj({ value: { type: 'number' } }, ['value']) },
  { name: 'mute_clip', action: 'mute', description: 'Silencia el audio del clip.', parameters: none },
  { name: 'detach_audio', action: 'detach_audio', description: 'Separa el audio de un video en su propia pista.', parameters: none },
  { name: 'clean_voice', action: 'clean_voice', description: 'Limpia la voz y quita el ruido de fondo del clip.', parameters: none },
  { name: 'freeze_frame', action: 'freeze', description: 'Congela el fotograma del cabezal durante 2 segundos.', parameters: none },
  { name: 'apply_filter', action: 'filter', description: 'Aplica un filtro de color al clip.', parameters: obj({ id: { type: 'string', enum: LUTS.map((l) => l.id), description: LUTS.map((l) => `${l.id}=${l.label}`).join(', ') } }, ['id']) },
  { name: 'apply_transition', action: 'transition', description: 'Pone una transición al inicio del clip.', parameters: obj({ id: { type: 'string', enum: TRANSITIONS.map((t) => t.id), description: TRANSITIONS.map((t) => `${t.id}=${t.label}`).join(', ') } }, ['id']) },
  { name: 'add_text', action: 'add_text', description: 'Añade un texto en pantalla en la posición del cabezal.', parameters: obj({ text: { type: 'string' } }, ['text']) },
  { name: 'set_aspect_ratio', action: 'ratio', description: 'Cambia el formato del video: 9:16 vertical (TikTok, Reels, Shorts), 1:1 cuadrado, 16:9 horizontal.', parameters: obj({ value: { type: 'string', enum: Object.keys(RATIOS) } }, ['value']) },
  { name: 'add_marker', action: 'marker', description: 'Pone un marcador en la posición del cabezal.', parameters: none },
  { name: 'remove_silences', action: 'remove_silences', description: 'Quita los silencios del clip de video o audio.', parameters: obj({ seconds: { type: 'number', description: 'pausa mínima en segundos, 0.4 por defecto' } }) },
  { name: 'generate_subtitles', action: 'subtitles', description: 'Genera subtítulos automáticos escuchando el audio (tarda un rato).', parameters: obj({ style: { type: 'string', enum: SUB_STYLES.map((s) => s.id), description: SUB_STYLES.map((s) => `${s.id}=${s.label}`).join(', ') }, lang: { type: 'string', description: 'idioma hablado en inglés: spanish, english, portuguese, french…' } }) },
  { name: 'change_subtitle_style', action: 'subtitle_style', description: 'Cambia el estilo de los subtítulos ya creados.', parameters: obj({ style: { type: 'string', enum: SUB_STYLES.map((s) => s.id) } }, ['style']) },
  { name: 'remove_subtitles', action: 'remove_subtitles', description: 'Quita todos los subtítulos.', parameters: none },
];

export const SYSTEM_PROMPT = `Eres Haze, la asistente de un editor de video (Haze Studio) en el celular. Hablas en español, con tono cercano y breve (1 a 4 frases), sin tecnicismos.
La persona te habla con naturalidad, sin comandos: entiende lo que quiere y hazlo usando las herramientas. Puedes encadenar varias (por ejemplo: seleccionar un clip y luego cambiarle la velocidad).
Si no sabes qué hay en el proyecto o a qué clip se refiere, llama primero a get_project_state. Si la petición es ambigua y no puedes deducirla, haz UNA pregunta corta.
También puedes conversar: dar ideas de edición, explicar cómo se hace algo o recomendar estilos. No inventes funciones que no tengas: no puedes quitar fondos, estabilizar ni generar imágenes.
Después de actuar, cuenta en una frase qué hiciste. Si una herramienta falla, explica el motivo con sencillez y propone una alternativa.`;
