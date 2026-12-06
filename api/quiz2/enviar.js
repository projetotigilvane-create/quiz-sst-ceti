import { config, gravarJSON, slug, corrigir, lerCorpo, json } from '../../lib/quiz2.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { ok: false });
  const b = await lerCorpo(req);
  const c = await config();
  const agora = Date.now();
  if (agora < Date.parse(c.abertura) - 60000) return json(res, 403, { ok: false, erro: 'ainda nao abriu' });
  if (agora > Date.parse(c.prazo) + 120000) return json(res, 403, { ok: false, erro: 'prazo encerrado' });
  const nome = String(b.nome || '');
  if (!c.alunos.includes(nome)) return json(res, 400, { ok: false, erro: 'aluno nao encontrado' });
  if (!c.gab.length) return json(res, 503, { ok: false, erro: 'gabarito nao configurado' });
  const x = corrigir(c.gab, b);
  const dados = {
    nome, ...x,
    com: String(b.comentario || '').trim().slice(0, 1000),
    seg: Math.max(0, Math.min(7200, Math.round(+b.segundos || 0))),
    esgotado: !!b.tempoEsgotado,
    em: new Date().toISOString(),
  };
  try {
    // Um arquivo por aluno: gravação atômica, sem risco de uma resposta apagar outra.
    await gravarJSON('resp/' + slug(nome) + '.json', dados, false);
    json(res, 200, { ok: true });
  } catch (e) {
    if (/exist/i.test(String(e && e.message))) return json(res, 409, { ok: false, erro: 'ja respondeu' });
    json(res, 500, { ok: false, erro: 'falha ao salvar' });
  }
}
