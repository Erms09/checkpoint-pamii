# GamerLife

App de gerenciamento da vida gamer: biblioteca de jogos, lista de desejos, empréstimos, estatísticas e recursos sociais.

```text
gamerlife/
├── backend/   API em FastAPI (Docker + PostgreSQL) — veja backend/README.md
└── app/       Aplicativo mobile em React Native / Expo (App.js)
```

## Como rodar

**Backend**
```bash
cd backend
cp .env.example .env     # preencha SECRET_KEY e RAWG_KEY
docker compose up --build
```

**App**
```bash
cd app
npm install
npx expo start
```
No topo do `App.js`, defina `RAWG_KEY` (modo demonstração se vazio) e `API_URL` com o endereço do backend (vazio = modo local, dados só no celular).

## Observações
- O servidor busca título, capa e plataformas na RAWG pelo `rawg_id`, então o backend precisa da `RAWG_KEY` para sincronizar.
- `is_owned` separa "tenho o jogo" de "está na lista de desejos"; o app permite filtrar e alterar isso.
- Se você já tinha um banco criado antes do `is_owned`, rode `backend/migrations/001_add_is_owned.sql`.
