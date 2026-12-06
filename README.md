# SST Quiz · CETI Anísio Brito (Prof. Gilvane)

Projeto para a Vercel.

- `/quiz2` → página dos alunos do Quiz 2 (Sinalização e combate a incêndio)
- `/quiz2/resultados?chave=...` → resultados do professor
- `/api/quiz2/*` → API (corrige e salva no Vercel Blob)
- `/` → app do professor (PWA)

O gabarito não fica no código: é enviado ao Vercel Blob pela rota de administração, protegida pela chave.
