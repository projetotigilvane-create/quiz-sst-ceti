// Núcleo do Quiz 2: armazenamento no Vercel Blob + regras de correção.
// O gabarito NÃO fica no código: é gravado em quiz2/config.json pelo professor (rota admin).
import { put, get, list, del } from '@vercel/blob';
import crypto from 'node:crypto';

const KEY_HASH = 'c81bc0f81c929069c5705dde169b151097a0777c9ecf3e1300246815ee23dc22';
export const chaveOk = k => crypto.createHash('sha256').update(String(k || '')).digest('hex') === KEY_HASH;

export const PADRAO = {
  abertura: '2026-12-07T21:00:00Z', // 07/12 18h (Brasília)
  prazo: '2026-12-07T23:00:00Z',    // 07/12 20h (Brasília)
  alunos: ['ADRIANA DE CARVALHO VIEIRA', 'ANTONIA EUZA DE ARAUJO CARVALHO', 'ANTONIA JANIELE DIAS FONTENELE', 'ANTONIA KARINE CARDOSO SOUSA',
    'ANTONIA SALINA DA SILVA RODRIGUES', 'ANTONIA SOUSA SILVA VASCONCELOS', 'FERNANDA BONIFÁCIO DE LIMA', 'FRANCISCA ALINE DA SILVA SANTOS',
    'GIOVANI RODRIGUES DE CARVALHO FILHO', 'JAKENILSIA FONTENELE CASTRO', 'JOSE PAULO MACHADO DA SILVA', 'LUCIELTON DE SOUSA BONIFACIO',
    'LYLLA SHEHERAZADE GOMES DE BRITO', 'MARA JORDANA DE ARAUJO LIMA', 'MARCIEL DE ANDRADE', 'MARIA FRANCIANE DE ARAUJO VERAS',
    'MARIA ORIETA PINHEIRO DA SILVA', 'MILSA MACHADO DE ALMEIDA', 'NAIANE SANTOS DA CONCEICAO', 'RAFAEL BRUNO CAVALCANTE MELO', 'TAMIRES LOPES DE SOUSA'],
  gab: [],
};

const P = 'quiz2/';
let MODO = null; // 'private' ou 'public', conforme o tipo do Blob store criado
async function comModo(fn) {
  if (MODO) return fn(MODO);
  try { const r = await fn('private'); MODO = 'private'; return r; }
  catch (e) {
    if (/access|private|public/i.test(String(e && e.message))) { const r = await fn('public'); MODO = 'public'; return r; }
    throw e;
  }
}
export const slug = n => String(n).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function lerJSON(nome) {
  return comModo(async access => {
    const r = await get(P + nome, { access, useCache: false });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  });
}
export async function gravarJSON(nome, obj, sobrescrever) {
  return comModo(access => put(P + nome, JSON.stringify(obj), {
    access, addRandomSuffix: false, allowOverwrite: !!sobrescrever, contentType: 'application/json', cacheControlMaxAge: 60,
  }));
}
export async function apagar(nome) { return del(P + nome); }

export async function config() {
  const c = (await lerJSON('config.json').catch(() => null)) || {};
  return { ...PADRAO, ...c };
}
export async function nomesRespondidos() {
  const out = []; let cursor;
  do {
    const r = await list({ prefix: P + 'resp/', cursor, limit: 1000 });
    r.blobs.forEach(b => out.push(b.pathname.slice((P + 'resp/').length).replace(/\.json$/, '')));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return new Set(out);
}
export async function respostas(alunos) {
  const feitos = await nomesRespondidos();
  const R = {};
  await Promise.all(alunos.filter(n => feitos.has(slug(n))).map(async n => { R[n] = await lerJSON('resp/' + slug(n) + '.json').catch(() => null); }));
  return R;
}

export function corrigir(gab, b) {
  const r = gab.map((_, i) => { const v = Array.isArray(b.respostas) ? b.respostas[i] : null; return Number.isInteger(v) && v >= 0 && v < 5 ? v : null; });
  const det = gab.map((g, i) => (r[i] === g ? 1 : 0));
  const acertos = det.reduce((a, x) => a + x, 0);
  const nota = gab.length ? Math.round(acertos * 100 / gab.length) / 10 : 0;
  return { r, det, acertos, nota };
}

export function lerCorpo(req) {
  return new Promise(res => {
    if (req.body && typeof req.body === 'object') return res(req.body);
    let d = ''; req.on('data', c => { d += c; if (d.length > 2e6) req.destroy(); });
    req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch { res({}); } });
  });
}
export function json(res, status, obj) {
  res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
