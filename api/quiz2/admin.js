import { chaveOk, config, gravarJSON, apagar, slug, nomesRespondidos, lerCorpo, json } from '../../lib/quiz2.js';

// Configuração protegida pela chave do professor: gabarito, turma, abertura e prazo.
export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { ok: false });
  const b = await lerCorpo(req);
  if (!chaveOk(b.chave)) return json(res, 403, { ok: false });
  const c = await config();
  const novo = { gab: c.gab, alunos: c.alunos, abertura: c.abertura, prazo: c.prazo };
  if (Array.isArray(b.gab) && b.gab.every(v => Number.isInteger(v) && v >= 0 && v < 5)) novo.gab = b.gab;
  if (Array.isArray(b.alunos) && b.alunos.length && b.alunos.every(n => typeof n === 'string' && n.trim())) novo.alunos = b.alunos.map(n => n.trim());
  if (typeof b.abertura === 'string' && !isNaN(Date.parse(b.abertura))) novo.abertura = b.abertura;
  if (typeof b.prazo === 'string' && !isNaN(Date.parse(b.prazo))) novo.prazo = b.prazo;
  await gravarJSON('config.json', novo, true);
  if (b.apagarAluno) await apagar('resp/' + slug(b.apagarAluno) + '.json').catch(() => {});
  const feitos = await nomesRespondidos();
  json(res, 200, { ok: true, gab: novo.gab.length, alunos: novo.alunos.length, abertura: novo.abertura, prazo: novo.prazo, respostas: feitos.size });
}
