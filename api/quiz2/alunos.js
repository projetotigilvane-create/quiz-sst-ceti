import { config, nomesRespondidos, slug, json } from '../../lib/quiz2.js';

export default async function handler(req, res) {
  try {
    const c = await config();
    const feitos = await nomesRespondidos();
    json(res, 200, { abertura: c.abertura, prazo: c.prazo, alunos: c.alunos.map(n => ({ nome: n, feito: feitos.has(slug(n)) })) });
  } catch (e) {
    json(res, 500, { ok: false, erro: 'falha ao ler a turma' });
  }
}
