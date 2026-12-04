# Checkpoint / SavePoint

Gerenciamento da vida gamer: biblioteca de jogos, lista de desejos, empréstimos, estatísticas e recursos sociais.

```
checkpoint-pamii/
├── frontend/   index.html (SPA em HTML/CSS/JS puro)
└── backend/    API Node.js + Express + Supabase (Auth + Postgres)
```

## Como tudo se conecta

```
Navegador (frontend/index.html)
   │  fetch + Authorization: Bearer <token>
   ▼
API Express (backend/src)  ──►  Supabase Auth (cadastro/login, valida o token)
   │                       ──►  Supabase Postgres (profiles, games, user_games, loans, follows)
   └──►  RAWG (busca de jogos)   /   SerpApi (preços, opcional)
```

O frontend nunca fala com o Supabase direto: só com a API. A chave secreta do Supabase fica apenas no `.env` do servidor.

## Rodar

1. `cd backend && npm install`
2. `cp .env.example .env` e preencha `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` e `RAWG_API_KEY`.
3. `npm run dev`
4. Abra **http://localhost:3333**. O próprio backend serve o frontend, então não há CORS nem URL para configurar.

Se preferir hospedar o frontend separado (Netlify, GitHub Pages etc.), defina o endereço da API antes do `<script>` principal em `frontend/index.html`:

```html
<script>window.SAVEPOINT_API_URL = "https://sua-api.exemplo.com";</script>
```

e ajuste `CORS_ORIGIN` no backend para o domínio do frontend. Abrindo `index.html` direto do disco (`file://`), o app usa `http://localhost:3333` automaticamente.

## Banco de dados

O schema está em `backend/supabase/schema.sql` (instalação nova) e as migrações em `backend/supabase/migrations/`. Detalhes e tabela de rotas em [backend/README.md](./backend/README.md).

> Nunca envie a chave secreta do Supabase para o GitHub nem a coloque no frontend.
