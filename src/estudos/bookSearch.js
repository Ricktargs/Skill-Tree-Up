import { tx } from '../i18n/index.jsx'
// =========================================================
// 🔎 BUSCA DE LIVROS NA INTERNET (Open Library, Apple Books, Wikipédia/Wikidata:
// grátis, sem chave). Ao digitar o título, sugere livros das duas fontes;
// ao escolher, junta o que cada uma sabe (capa, autor, editora, ano,
// páginas, gêneros e descrição). A capa é baixada e guardada no
// aparelho (funciona sem internet e vai junto no backup/nuvem).
// =========================================================
const OL = 'https://openlibrary.org';
export const coverUrl = (id, size = 'M') => (id ? `https://covers.openlibrary.org/b/id/${id}-${size}.jpg` : '');

/** Livros parecidos com o texto (prefere edições em português) */
export async function searchBooks(q, signal) {
  const text = String(q || '').trim();
  if (text.length < 3) return [];
  const fields = 'key,title,author_name,cover_i,number_of_pages_median,first_publish_year,publisher,editions,editions.title,editions.cover_i,editions.number_of_pages,editions.publisher,editions.publish_date';
  const res = await fetch(`${OL}/search.json?q=${encodeURIComponent(text)}&lang=por&limit=6&fields=${fields}`, { signal });
  if (!res.ok) throw new Error(`busca ${res.status}`);
  const data = await res.json();
  return (data.docs || []).map((d) => {
    const ed = (d.editions && d.editions.docs && d.editions.docs[0]) || {};
    const edYear = String((ed.publish_date || [])[0] || '').match(/\d{4}/);
    return {
      source: 'ol',
      key: d.key || '',
      title: ed.title || d.title || '',
      author: (d.author_name || []).slice(0, 3).join(', '),
      pages: ed.number_of_pages || d.number_of_pages_median || 0,
      year: (edYear && Number(edYear[0])) || d.first_publish_year || null,
      publisher: (ed.publisher || [])[0] || (d.publisher || [])[0] || '',
      coverId: ed.cover_i || d.cover_i || null
    };
  });
}

/** Descrição e assuntos do livro ({ description, subjects }) */
export async function fetchWork(workKey, signal) {
  if (!workKey) return { description: '', subjects: [] };
  try {
    const res = await fetch(`${OL}${workKey}.json`, { signal });
    if (!res.ok) return { description: '', subjects: [] };
    const d = await res.json();
    const raw = typeof d.description === 'string' ? d.description : (d.description && d.description.value) || '';
    // tira links e marcações do fim ("([source][1])", "----------")
    const description = raw.split(/\n-{3,}|\n\[1\]|\(\[source\]/)[0].replace(/\r/g, '').trim().slice(0, 1500);
    return { description, subjects: Array.isArray(d.subjects) ? d.subjects.map(String) : [] };
  } catch {
    return { description: '', subjects: [] };
  }
}

// assuntos da Open Library (inglês/português) → gêneros do ORBE-G
const GENRE_RULES = [
  ['Romance', /\b(romance|love stor|romântic|amor)/i],
  ['Fábula', /fábula|fable|conto de fadas|fairy tale/i],
  ['Infantil', /infantil|children|juvenil|young adult/i],
  ['Fantasia', /fantas/i],
  ['Ficção científica', /science fiction|ficção científica|sci-fi|dystop|distop/i],
  ['Suspense', /thriller|suspense|mystery|detective|mistério|policia|crime/i],
  ['Terror', /horror|terror|ghost/i],
  ['Aventura', /adventure|aventura/i],
  ['Clássico', /classic|clássic/i],
  ['Poesia', /poetry|poesia|poems|poemas/i],
  ['Biografia', /biograph|autobiograph|memoir|biografia/i],
  ['História', /\bhistory\b|história|historical/i],
  ['Filosofia', /philosoph|filosof/i],
  ['Psicologia', /psycholog|psicolog/i],
  ['Autoajuda', /self-help|self help|autoajuda|personal development|success/i],
  ['Educação', /educa|pedagog|teaching|ensino/i],
  ['Ciência', /\bscience\b|ciência|physics|biology|astronom/i],
  ['Negócios', /business|management|marketing|entrepreneur|negócio|empreend/i],
  ['Religião', /religio|christian|bible|bíblia|theolog|espiritual/i],
  ['Mangá', /manga|mangá/i],
  ['HQ', /comic|graphic novel|quadrinho|cartoon/i],
  ['Sociologia', /sociolog|social science|ciências sociais/i]
];
/** Até 3 gêneros pelo que a Open Library diz do livro */
export function genresFromSubjects(subjects = []) {
  const text = subjects.slice(0, 40).join(' | ');
  const score = GENRE_RULES.map(([g, re]) => [g, subjects.slice(0, 40).filter((s) => re.test(s)).length]).filter(([, n]) => n > 0);
  if (!text) return [];
  return score.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g]) => g);
}

/** Cor que mais aparece na capa (ignora branco, preto e cinza), em #rrggbb */
export async function dominantColor(src) {
  if (!src) return '';
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((ok, fail) => {
      img.onload = ok;
      img.onerror = fail;
      img.src = src;
    });
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 32, 32);
    const px = g.getImageData(0, 0, 32, 32).data;
    const box = new Map();
    for (let i = 0; i < px.length; i += 4) {
      const [r, gg, bl] = [px[i], px[i + 1], px[i + 2]];
      const max = Math.max(r, gg, bl);
      const min = Math.min(r, gg, bl);
      const sat = max ? (max - min) / max : 0;
      if (max < 40 || (sat < 0.18 && max > 200) || sat < 0.12) continue; // preto, branco, cinza
      const key = ((r >> 4) << 8) | ((gg >> 4) << 4) | (bl >> 4);
      const cur = box.get(key) || { n: 0, r: 0, g: 0, b: 0, w: 0 };
      const w = 1 + sat * 2;
      box.set(key, { n: cur.n + 1, r: cur.r + r * w, g: cur.g + gg * w, b: cur.b + bl * w, w: cur.w + w });
    }
    let best = null;
    box.forEach((v) => {
      if (!best || v.w > best.w) best = v;
    });
    if (!best) return '';
    const hex = (n) => Math.round(n / best.w).toString(16).padStart(2, '0');
    return `#${hex(best.r)}${hex(best.g)}${hex(best.b)}`;
  } catch {
    return '';
  }
}

/** Imagem (arquivo ou link) → JPEG pequeno em data URL (para guardar no aparelho) */
export async function shrinkImage(src, maxW = 320) {
  let blob = src;
  if (typeof src === 'string') {
    const res = await fetch(src);
    if (!res.ok) throw new Error('capa');
    blob = await res.blob();
  }
  const bmp = await createImageBitmap(blob);
  // capas "em branco" da Open Library vêm com 1×1
  if (bmp.width < 20 || bmp.height < 20) throw new Error(tx('sem capa'));
  const scale = Math.min(1, maxW / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.84);
}

/** Traduz um texto para a língua do programa (Google Tradutor). Devolve { text, from } */
export async function translateText(text, to = 'pt', signal) {
  const src = String(text || '').slice(0, 1800);
  if (!src.trim()) return { text: '', from: to };
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(src)}`;
  // às vezes a primeira tentativa falha (rede/limite momentâneo): tenta mais 2 vezes
  let res = null;
  for (let i = 0; i < 3 && !(res && res.ok); i += 1) {
    if (i) await new Promise((r) => setTimeout(r, 700 * i));
    res = await fetch(url, { signal }).catch((e) => {
      if (signal && signal.aborted) throw e;
      return null;
    });
  }
  if (!res || !res.ok) throw new Error('tradução');
  const d = await res.json();
  const out = (d[0] || []).map((p) => (p && p[0]) || '').join('');
  return { text: out.trim(), from: d[2] || '' };
}

/* ================= Wikipédia + Wikidata ================= */
const WP = 'https://pt.wikipedia.org/w/api.php';
const WD = 'https://www.wikidata.org/w/api.php';
// o que conta como "obra escrita" no Wikidata (livro, romance, HQ, mangá, artigo…)
const WRITTEN = new Set(['Q7725634', 'Q571', 'Q47461344', 'Q8261', 'Q1004', 'Q725377', 'Q21198342', 'Q14406742', 'Q49084', 'Q5185279', 'Q13442814', 'Q1667921', 'Q277759', 'Q12106333', 'Q732577', 'Q193934', 'Q17537576', 'Q3331189', 'Q838795', 'Q2831984', 'Q747381', 'Q187685']);
const ids = (claims, p) => ((claims || {})[p] || []).map((c) => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value).filter(Boolean);
const qids = (claims, p) => ids(claims, p).map((v) => v.id).filter(Boolean);
const yearOf = (claims) => {
  const t = ids(claims, 'P577').map((v) => v.time).filter(Boolean).sort()[0];
  const m = t && t.match(/[+-](\d{4})/);
  return m ? Number(m[1]) : null;
};
async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`wiki ${res.status}`);
  return res.json();
}
async function labels(list, signal) {
  const out = {};
  const uniq = [...new Set(list)].slice(0, 50);
  if (!uniq.length) return out;
  const d = await getJson(`${WD}?action=wbgetentities&ids=${uniq.join('|')}&props=labels&languages=pt|pt-br|en&format=json&origin=*`, signal);
  Object.entries(d.entities || {}).forEach(([id, e]) => {
    const l = e.labels || {};
    out[id] = (l.pt || l['pt-br'] || l.en || {}).value || '';
  });
  return out;
}

/** Livros da Wikipédia (só obras escritas, conferidas no Wikidata) */
export async function searchWiki(q, signal) {
  const text = String(q || '').trim();
  if (text.length < 3) return [];
  const d = await getJson(`${WP}?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(text)}&gsrlimit=8&prop=pageimages|pageprops|description&piprop=thumbnail|original&pithumbsize=500&ppprop=wikibase_item`, signal);
  const pages = Object.values((d.query && d.query.pages) || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  const qs = pages.map((p) => p.pageprops && p.pageprops.wikibase_item).filter(Boolean);
  if (!qs.length) return [];
  const ent = await getJson(`${WD}?action=wbgetentities&ids=${qs.join('|')}&props=claims&format=json&origin=*`, signal);
  const books = pages
    .map((p) => ({ p, e: (ent.entities || {})[p.pageprops && p.pageprops.wikibase_item] }))
    .filter(({ e }) => e && (qids(e.claims, 'P31').some((x) => WRITTEN.has(x)) || qids(e.claims, 'P50').length))
    .slice(0, 4);
  const names = await labels(books.flatMap(({ e }) => [...qids(e.claims, 'P50'), ...qids(e.claims, 'P123'), ...qids(e.claims, 'P136')]), signal);
  return books.map(({ p, e }) => ({
    source: 'wiki',
    key: `wiki:${p.title}`,
    page: p.title,
    title: p.title.replace(/\s*\((livro|romance|obra|banda desenhada|mangá|quadrinhos?|novela)[^)]*\)\s*$/i, ''),
    author: qids(e.claims, 'P50').map((x) => names[x]).filter(Boolean).slice(0, 3).join(', '),
    publisher: qids(e.claims, 'P123').map((x) => names[x]).filter(Boolean)[0] || '',
    year: yearOf(e.claims),
    pages: Number((ids(e.claims, 'P1104')[0] || {}).amount || 0) || 0,
    genreNames: qids(e.claims, 'P136').map((x) => names[x]).filter(Boolean),
    cover: (p.thumbnail && p.thumbnail.source) || (p.original && p.original.source) || '',
    thumb: (p.thumbnail && p.thumbnail.source) || ''
  }));
}

/** Resumo da página da Wikipédia (texto) */
export async function wikiExtract(page, signal) {
  if (!page) return '';
  try {
    const d = await getJson(`${WP}?action=query&format=json&origin=*&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(page)}`, signal);
    const pg = Object.values((d.query && d.query.pages) || {})[0] || {};
    return String(pg.extract || '').trim().slice(0, 1500);
  } catch {
    return '';
  }
}

const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** As duas fontes juntas: Open Library primeiro; da Wikipédia só o que não repete */
export async function searchAll(q, signal) {
  const [ol, ap, wk] = await Promise.all([searchBooks(q, signal).catch(() => []), searchApple(q, signal).catch(() => []), searchWiki(q, signal).catch(() => [])]);
  // intercala as fontes; o mesmo título+autor aparece uma vez só
  const seen = new Set();
  const out = [];
  const key = (r) => `${norm(r.title)}|${norm((r.author || '').split(',')[0])}`;
  const push = (r) => {
    if (!r || seen.has(key(r))) return;
    seen.add(key(r));
    out.push(r);
  };
  for (let i = 0; i < 6; i += 1) {
    push(ol[i]);
    push(ap[i]);
  }
  wk.forEach(push);
  return out.slice(0, 9);
}

/**
 * Tudo sobre o livro escolhido, juntando as fontes: o que faltar numa vem da outra.
 * Devolve { title, author, publisher, year, pages, description, coverSrc, genres }
 */
export async function bookDetails(r, signal) {
  const out = { title: r.title, author: r.author || '', publisher: r.publisher || '', year: r.year || null, pages: r.pages || 0, description: '', coverSrc: '', genres: [] };
  let wiki = r.source === 'wiki' ? r : null;
  let apple = r.source === 'ap' ? r : null;
  let subjects = [];
  const sameAs = (x) => {
    const t = norm(x.title);
    const rt = norm(r.title);
    const ln = norm((r.author || '').split(',')[0]).split(' ').pop();
    return (t.includes(rt) || rt.includes(t)) && (!ln || ln.length < 3 || norm(x.author).includes(ln));
  };
  if (!apple) apple = (await searchApple(`${r.title} ${(r.author || '').split(',')[0]}`.trim(), signal).catch(() => [])).find(sameAs) || null;
  if (r.source === 'ol') {
    const [work, wk] = await Promise.all([fetchWork(r.key, signal), searchWiki(`${r.title} ${r.author || ''}`.trim(), signal).catch(() => [])]);
    out.description = work.description;
    subjects = work.subjects;
    out.coverSrc = r.coverId ? coverUrl(r.coverId, 'L') : '';
    // mesma obra na Wikipédia: título parecido ou mesmo autor (o título pode estar no original)
    const sameTitle = (w) => norm(w.title).includes(norm(r.title)) || norm(r.title).includes(norm(w.title));
    const lastName = norm((r.author || '').split(',')[0]).split(' ').pop();
    const sameAuthor = (w) => lastName && lastName.length > 2 && norm(w.author).includes(lastName);
    wiki = wk.find(sameTitle) || wk.find(sameAuthor) || null;
  }
  if (wiki) {
    out.author = out.author || wiki.author;
    out.publisher = out.publisher || wiki.publisher;
    out.year = out.year || wiki.year;
    out.pages = out.pages || wiki.pages;
    out.coverSrc = out.coverSrc || wiki.cover;
    // a descrição da Wikipédia é em português: prefere ela
    const ext = await wikiExtract(wiki.page, signal);
    if (ext && (!out.description || r.source === 'wiki' || !/[ãõçáéíóú]/i.test(out.description))) out.description = ext;
    subjects = [...subjects, ...(wiki.genreNames || [])];
  }
  if (r.source === 'ap' && !wiki) wiki = (await searchWiki(`${r.title} ${r.author || ''}`.trim(), signal).catch(() => [])).find(sameAs) || null;
  if (r.source === 'ap' && wiki) {
    out.publisher = out.publisher || wiki.publisher;
    out.pages = out.pages || wiki.pages;
  }
  if (apple) {
    out.author = out.author || apple.author;
    out.year = out.year || apple.year;
    // capa grande da loja brasileira e sinopse em português têm prioridade
    out.coverSrc = apple.cover || out.coverSrc;
    if (apple.description) out.description = apple.description;
    subjects = [...subjects, ...(apple.genreNames || [])];
  }
  out.genres = genresFromSubjects([...(apple ? apple.genreNames || [] : []), ...(wiki ? wiki.genreNames || [] : []), ...subjects]);
  return out;
}

/* ================= Apple Books (loja brasileira) ================= */
const stripHtml = (h) => {
  const t = String(h || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '');
  const el = typeof document !== 'undefined' ? document.createElement('textarea') : null;
  if (!el) return t.trim();
  el.innerHTML = t;
  return el.value.replace(/\n{3,}/g, '\n\n').trim();
};
/** Livros da Apple Books do Brasil: capa grande, sinopse em português e gêneros */
export async function searchApple(q, signal) {
  const text = String(q || '').trim();
  if (text.length < 3) return [];
  const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(text)}&entity=ebook&country=br&lang=pt_br&limit=6`, { signal });
  if (!res.ok) throw new Error(`apple ${res.status}`);
  const d = await res.json();
  return (d.results || []).map((r) => ({
    source: 'ap',
    key: `ap:${r.trackId}`,
    title: r.trackName || '',
    author: r.artistName || '',
    year: r.releaseDate ? Number(String(r.releaseDate).slice(0, 4)) : null,
    publisher: '',
    pages: 0,
    cover: r.artworkUrl100 ? r.artworkUrl100.replace(/\/\d+x\d+bb\./, '/800x800bb.') : '',
    thumb: r.artworkUrl100 || '',
    description: stripHtml(r.description).slice(0, 1800),
    genreNames: (r.genres || []).filter((g) => g !== 'Livros')
  }));
}
