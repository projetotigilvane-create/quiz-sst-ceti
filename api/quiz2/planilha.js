import ExcelJS from 'exceljs';
import { chaveOk, config, respostas } from '../../lib/quiz2.js';

const L = 'ABCDE';
export default async function handler(req, res) {
  const q = req.query || {};
  if (!chaveOk(q.chave)) { res.statusCode = 403; return res.end('Acesso negado'); }
  const c = await config();
  const R = await respostas(c.alunos);
  const N = c.gab.length;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Notas');
  ws.columns = [
    { header: 'Nº', key: 'n', width: 5 }, { header: 'Aluno', key: 'aluno', width: 38 }, { header: 'Nota (0 a 10)', key: 'nota', width: 13 },
    { header: 'Acertos', key: 'ac', width: 9 }, { header: 'Total de questões', key: 'tot', width: 10 }, { header: 'Tempo (min)', key: 'tempo', width: 11 },
    { header: 'Enviado em', key: 'em', width: 20 }, { header: 'Crítica / elogio / sugestão', key: 'com', width: 40 },
    ...c.gab.map((_, j) => ({ header: 'Q' + (j + 1), key: 'q' + j, width: 12 })),
  ];
  c.alunos.forEach((n, i) => {
    const x = R[n];
    const row = { n: i + 1, aluno: n, nota: x ? x.nota : 'Não respondeu', ac: x ? x.acertos : '', tot: N, tempo: x ? Math.round(x.seg / 6) / 10 : '',
      em: x ? new Date(x.em).toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' }) : '', com: x ? (x.com || '') : '' };
    c.gab.forEach((g, j) => { row['q' + j] = x ? (x.r[j] == null ? 'sem resposta' : L[x.r[j]] + (x.det[j] ? ' certo' : ' errado')) : ''; });
    ws.addRow(row);
  });
  ws.getRow(1).font = { bold: true };
  const buf = await wb.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="notas-quiz2.xlsx"');
  res.setHeader('Cache-Control', 'no-store');
  res.end(Buffer.from(buf));
}
