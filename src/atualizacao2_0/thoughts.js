// =========================================================
// 💭 PENSAMENTOS — captura rápida pelo balão do herói
// A ideia vira uma nota na pasta "💭 Pensamentos" (fora do mapa)
// sem abrir nada. Depois, com um clique, ela vira:
//   ✅ tarefa (na lista aberta do Checklist), 🧠 neurônio (vai para o mapa)
//   ou 🎴 flashcard (no deck "💭 Pensamentos").
// Tarefas e cartas são criadas pelo App (onde ficam os dados delas),
// pelo evento 'orbe-thought-to'.
// =========================================================
import { neuroniosActions as store, peekNeuronios, escapeHtml, plainText } from '../modes/neuronios/store.js';

export const THOUGHTS_FOLDER = '💭 Pensamentos';

/** A pasta dos pensamentos (cria na primeira vez; junta pastas repetidas). */
export function thoughtsFolder() {
  const data = peekNeuronios();
  const all = (data.folders || []).filter((x) => x.pensamentos || x.name === THOUGHTS_FOLDER);
  if (all.length) {
    const main = all[0];
    all.slice(1).forEach((dup) => {
      (data.notes || []).filter((n) => n.folderId === dup.id).forEach((n) => store.updateNote(n.id, { folderId: main.id }));
      store.deleteFolder(dup.id);
    });
    return main;
  }
  const nf = store.addFolder(THOUGHTS_FOLDER);
  store.updateFolder(nf.id, { pensamentos: true, color: '#74c0fc' });
  return nf;
}

const titleOf = (text) => {
  const first = text.split('\n')[0].trim();
  return first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first;
};

/** Guarda um pensamento agora (emoji = humor do momento). */
export function addThought(text, mood) {
  const t = String(text || '').trim();
  if (!t) return null;
  const folder = thoughtsFolder();
  const note = store.addNote({
    title: titleOf(t),
    content: t
      .split('\n')
      .map((l) => `<p>${escapeHtml(l) || '<br>'}</p>`)
      .join(''),
    isNeuron: false,
    folderId: folder.id,
    ...(mood && mood.length <= 16 ? { emoji: mood } : {})
  });
  store.updateNote(note.id, { keepNote: true, thought: true });
  return note;
}

/** Os últimos pensamentos (mais novos primeiro). */
export function recentThoughts(limit = 30) {
  const data = peekNeuronios();
  const folder = (data.folders || []).find((x) => x.pensamentos || x.name === THOUGHTS_FOLDER);
  if (!folder) return [];
  return (data.notes || [])
    .filter((n) => n.folderId === folder.id && !n._locked)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, limit)
    .map((n) => ({ id: n.id, title: n.title, text: plainText(n.content || '').trim() || n.title, at: n.createdAt, emoji: n.emoji, done: [].concat(n.thoughtTo || []), isNeuron: n.isNeuron !== false }));
}

/** Vira neurônio: vai para o mapa (continua guardado na pasta). */
export function thoughtToNeuron(id) {
  store.setNeuron(id, true);
  mark(id, 'neuron');
}

/** Vira tarefa ou flashcard (quem cria é o App). */
export function thoughtTo(kind, id, text, back) {
  window.dispatchEvent(new CustomEvent('orbe-thought-to', { detail: { kind, text, back } }));
  mark(id, kind);
}
// guarda tudo o que a ideia já virou (tarefa, neurônio, flashcard)
function mark(id, kind) {
  const n = (peekNeuronios().notes || []).find((x) => x.id === id);
  const done = [].concat((n && n.thoughtTo) || []);
  store.updateNote(id, { thoughtTo: done.includes(kind) ? done : [...done, kind] });
}

export function deleteThought(id) {
  store.deleteNote(id);
}
