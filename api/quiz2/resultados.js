import { chaveOk, config, respostas, apagar, slug } from '../../lib/quiz2.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const L = 'ABCDE';
const fmtN = v => v.toFixed(1).replace('.', ',');
const fmtT = s => Math.floor(s / 60) + 'min ' + String(s % 60).padStart(2, '0') + 's';
const fmtD = iso => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' });
const curto = n => n.split(' ').filter(w => !['DE', 'DA', 'DO', 'DOS', 'DAS', 'E'].includes(w.toUpperCase())).slice(0, 2).map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');

export default async function handler(req, res) {
  const q = req.query || {};
  res.setHeader('Cache-Control', 'no-store');
  if (!chaveOk(q.chave)) { res.statusCode = 403; res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end('<h1 style="font-family:sans-serif">Acesso negado</h1>'); }
  const c = await config();
  let aviso = '';
  if (q.apagar) { await apagar('resp/' + slug(q.apagar) + '.json').catch(() => {}); aviso = 'Resposta de ' + esc(q.apagar) + ' apagada. Esse aluno pode responder de novo.'; }
  const ALUNOS = c.alunos, GAB = c.gab, N = GAB.length;
  const R = await respostas(ALUNOS);
  const feitos = ALUNOS.filter(n => R[n]);
  const k = encodeURIComponent(q.chave);

  if (q.formato === 'csv') {
    const rows = [['N', 'Aluno', 'Nota (0-10)', 'Acertos', 'Tempo (s)', 'Enviado em', 'Critica/elogio/sugestao', ...GAB.map((_, i) => 'Q' + (i + 1))]];
    ALUNOS.forEach((n, i) => { const x = R[n]; rows.push([i + 1, n, x ? fmtN(x.nota) : 'Nao respondeu', x ? x.acertos + '/' + N : '', x ? x.seg : '', x ? fmtD(x.em) : '', x ? (x.com || '') : '', ...GAB.map((g, j) => x ? (x.r[j] == null ? 'sem resposta' : L[x.r[j]] + (x.det[j] ? ' (certo)' : ' (errado)')) : '')]); });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8'); res.setHeader('Content-Disposition', 'attachment; filename="notas-quiz2.csv"');
    return res.end('﻿' + rows.map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(';')).join('\r\n'));
  }

  const media = feitos.length ? feitos.reduce((a, n) => a + R[n].nota, 0) / feitos.length : 0;
  const porQ = GAB.map((g, j) => feitos.length ? Math.round(feitos.filter(n => R[n].det[j]).length / feitos.length * 100) : 0);
  const rank = feitos.map(n => [n, R[n].nota]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const corte = rank.length ? rank[Math.min(4, rank.length - 1)][1] : 0;
  const top = rank.filter(x => x[1] >= corte);
  const bot = [...rank].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, 5);
  const tituloTop = top.length > 5 ? `🏆 Melhores notas · ${top.length} alunos (empate)` : '🏆 5 melhores notas';
  const barras = (l, cor) => l.length ? l.map(([n, v]) => `<div class="gr" title="${esc(n)}"><span class="gn">${esc(curto(n))}</span><span class="gt"><i style="width:${v * 10}%;background:${cor}"></i></span><b>${fmtN(v)}</b></div>`).join('') : '<p class="m">Sem respostas ainda.</p>';
  const graf = `<div class="graf"><div class="gc"><h3>${tituloTop}</h3>${barras(top, '#1f9d55')}</div><div class="gc"><h3>⚠️ 5 piores notas</h3>${barras(bot, '#e03a3a')}</div></div>${feitos.length && feitos.length < 10 ? '<p class="leg">Com menos de 10 respostas, alguns alunos aparecem nas duas listas.</p>' : ''}`;
  const linhas = ALUNOS.map((n, i) => {
    const x = R[n];
    if (!x) return `<tr class="pend"><td>${i + 1}</td><td>${esc(n)}</td><td colspan="3"><span class="tag no">Não respondeu</span></td><td class="qs"></td><td></td></tr>`;
    const cls = x.nota >= 7 ? 'ok' : x.nota >= 5 ? 'mid' : 'bad';
    return `<tr><td>${i + 1}</td><td>${esc(n)}${x.com ? ' <span class="tag" title="deixou comentário">💬</span>' : ''}</td><td><b class="nota ${cls}">${fmtN(x.nota)}</b><br><small class="m">${x.acertos}/${N} acertos</small></td><td>${fmtT(x.seg)}</td><td>${fmtD(x.em)}</td><td class="qs">${x.det.map((d, j) => `<i class="${x.r[j] == null ? 's' : d ? 'c' : 'e'}" title="Q${j + 1}: ${x.r[j] == null ? 'sem resposta (tempo)' : 'marcou ' + L[x.r[j]]}, correta ${L[GAB[j]]}">${j + 1}</i>`).join('')}</td><td><a class="del" href="?chave=${k}&apagar=${encodeURIComponent(n)}" onclick="return confirm('Apagar a resposta de ${esc(n).replace(/'/g, '')}? O aluno poderá responder novamente.')">liberar</a></td></tr>`;
  }).join('');
  const coms = feitos.filter(n => R[n].com).map(n => `<div class="com"><b>${esc(n)}</b><p>${esc(R[n].com).replace(/\n/g, '<br>')}</p></div>`).join('') || '<p class="m">Nenhum comentário ainda.</p>';
  const out = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Resultados · Quiz 2</title><meta http-equiv="refresh" content="60">
<style>body{margin:0;background:#eef0f3;color:#16181d;font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}.stripe{height:8px;background:repeating-linear-gradient(-45deg,#ffc20e 0 14px,#16181d 14px 28px)}header{background:radial-gradient(120% 140% at 85% 30%,#2fb35a 0%,#1a8a3f 45%,#0f6a2d 100%);color:#fff;padding:16px max(4vw,16px)}header h1{margin:0;font-size:22px}header p{margin:2px 0 0;color:#dff5e6}main{padding:16px max(4vw,16px) 40px;max-width:1280px;margin:0 auto}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}.k{background:#fff;border-radius:14px;padding:14px}.k b{display:block;font-size:28px}.k span{color:#5d6470;font-size:13px}.graf{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:12px;margin-bottom:8px;align-items:start}.gc{background:#fff;border-radius:14px;padding:14px 18px}.gc h3{margin:0 0 8px;font-size:16px}.gr{display:grid;grid-template-columns:minmax(110px,170px) 1fr 42px;gap:10px;align-items:center;margin:9px 0}.gn{font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gt{display:block;height:24px;background:#f1f2f4;border-radius:7px;overflow:hidden}.gt i{display:block;height:100%;border-radius:7px}.gr b{text-align:right;font-size:16px}.bar{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 6px}.btn{background:#ffc20e;color:#16181d;font-weight:800;text-decoration:none;padding:11px 16px;border-radius:12px}.btn.g{background:#1f9d55;color:#fff}.btn.d{background:#16181d;color:#fff}.btn.l{background:#fff;color:#16181d;border:1px solid #dfe3e8}.dica{font-size:12.5px;color:#5d6470;margin:0 0 14px}.box{background:#fff;border-radius:14px;overflow-x:auto}table{border-collapse:collapse;width:100%;min-width:1080px}th,td{padding:9px 10px;border-bottom:1px solid #e5e8ec;text-align:left;vertical-align:middle}th{font-size:12px;color:#5d6470;background:#f7f8fa}.nota{font-size:18px}.ok{color:#1f9d55}.mid{color:#c98a00}.bad{color:#e03a3a}.tag{font-size:11.5px;background:#fff4cc;border-radius:99px;padding:2px 8px;font-weight:700;white-space:nowrap}.tag.no{background:#f1f2f4;color:#5d6470}.pend td{color:#8a909b}.qs{min-width:400px}.qs i{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;margin:1px;font:700 10.5px/1 system-ui;font-style:normal;background:#f1f2f4;color:#aaa}.qs i.c{background:#1f9d55;color:#fff}.qs i.e{background:#e03a3a;color:#fff}.qs i.s{background:#c9ced8;color:#fff}.m{color:#8a909b}.del{color:#8a909b;font-size:12px}.aviso{background:#fff4cc;border-radius:12px;padding:10px 14px;margin-bottom:12px;font-weight:600}.pq{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:6px;margin:0 0 6px}.pq div{background:#fff;border-radius:10px;padding:8px;text-align:center;font-size:12px;color:#5d6470}.pq b{display:block;font-size:16px;color:#16181d}.leg{font-size:12.5px;color:#5d6470;margin:0 0 14px}h2{font-size:18px;margin:22px 0 10px}.coms{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:10px}.com{background:#fff;border-radius:14px;padding:12px 14px;border-left:4px solid #1f9d55}.com p{margin:4px 0 0;white-space:normal}</style></head><body><div class="stripe"></div>
<header><h1>Resultados · Quiz 2 · Sinalização e combate a incêndio</h1><p>CETI Anísio Brito · Curso Técnico de Segurança do Trabalho · Prof. Gilvane · 07/12, 18h–20h · atualiza a cada 60 s</p></header><main>
${aviso ? `<div class="aviso">${aviso}</div>` : ''}
<div class="kpis"><div class="k"><b>${feitos.length}/${ALUNOS.length}</b><span>alunos responderam</span></div><div class="k"><b>${fmtN(media)}</b><span>média da turma (0 a 10)</span></div><div class="k"><b>${feitos.filter(n => R[n].nota >= 7).length}</b><span>com nota 7 ou mais</span></div><div class="k"><b>${ALUNOS.length - feitos.length}</b><span>ainda não responderam</span></div></div>
${graf}
<div class="bar"><a class="btn g" href="/api/quiz2/planilha?chave=${k}" target="_blank" rel="noopener">⬇ Baixar planilha Excel (.xlsx)</a><a class="btn l" href="?chave=${k}&formato=csv" target="_blank" rel="noopener">CSV</a><a class="btn d" href="?chave=${k}">↻ Atualizar</a></div>
<p class="dica">Questões em cinza = sem resposta (tempo de 2 min esgotado).</p>
<p class="m" style="margin:0 0 6px">Acerto da turma por questão</p><div class="pq">${porQ.map((p, j) => `<div>Q${j + 1}<b>${p}%</b>gab. ${L[GAB[j]]}</div>`).join('')}</div><p class="leg">Q1–Q8: faixas e cores · Q9–Q18: extintores · Q19–Q27: saídas e rotas de emergência · Q28–Q30: placas</p>
<div class="box"><table><thead><tr><th>Nº</th><th>Aluno</th><th>Nota</th><th>Tempo</th><th>Enviado em</th><th>Questões (verde = certa)</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
<h2>💬 Críticas, elogios e sugestões</h2><div class="coms">${coms}</div>
</main></body></html>`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(out);
}
