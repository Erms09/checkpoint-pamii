# SavePoint Mobile · React Native (Expo) · TypeScript

App mobile nativo do projeto **checkpoint-pamii** (https://github.com/Erms09/checkpoint-pamii),
consumindo o backend `gamevault-backend` (Node.js + Express + Supabase).

Mesmo visual do front web: temas (cor Roxo, Rosa ou Azul, e modo Escuro ou Claro), ícones, nível e XP, conquistas.

## Requisitos
- Node.js 18 ou superior
- App **Expo Go** no celular (Play Store / App Store)
- Computador e celular na mesma rede Wi-Fi (ou use `--tunnel`)

## Como rodar
```
npm install
npm run typecheck
npx expo start -c
```
`npm run typecheck` verifica os tipos sem gerar arquivos.
Escaneie o QR code com o Expo Go.

## Conectar ao backend
1. Suba o backend (`npm run dev` em `gamevault-backend`, porta 3333).
2. No celular, descubra o IP do computador (`ipconfig`, Endereço IPv4).
3. No app, abra **Perfil > Servidor**, informe `http://SEU_IP:3333` e toque em **Salvar e testar**.

Sem o backend, o app usa o **modo local** (dados salvos no aparelho). Isso aparece no topo da aba Perfil.

Conta de teste no modo local: `demo` / `12345678`.

## Estrutura
```
App.tsx                 navegação (abas), tema e tela de login
index.ts               ponto de entrada (Expo)
src/api.ts             chamadas ao backend + modo local
src/config.ts          endereço padrão do backend
src/store.tsx           estado global (sessão, tema, servidor, avisos)
src/theme.ts           paleta (cor x modo)
src/logic.ts           XP, nível, conquistas e status
src/icons.tsx           ícones SVG e sprite em pixel art
src/components.tsx      componentes visuais reutilizáveis
src/types.ts           tipos dos dados (jogo, empréstimo, estatísticas, perfil...)
src/screens/           Auth, Home, Library, Search, Loans, Stats, Social, Profile (.tsx)
```

## Rotas do backend usadas
| Tela | Rota |
|---|---|
| Login / cadastro | `POST /auth/login`, `POST /auth/register` |
| Início e perfil | `GET /auth/me`, `GET /stats`, `GET /feed` |
| Biblioteca | `GET /library`, `POST /library`, `PATCH /library/:rawg_id`, `DELETE /library/:rawg_id` |
| Buscar | `GET /games/search?q=`, `GET /prices?title=` |
| Empréstimos | `GET /loans`, `POST /loans`, `POST /loans/:id/return` |
| Social | `GET /users/search`, `GET /users/:username`, `POST`/`DELETE /follow/:username`, `GET /compare/:username` |

## Observações
- Preços dependem da SerpApi configurada no backend.
- Em celular físico, use o IP do computador, nunca `localhost`.
