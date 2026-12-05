# SavePoint Mobile · React Native (Expo) · TypeScript

Aplicativo mobile do projeto **checkpoint-pamii**, consumindo a API Express e o Supabase pelo backend.

## Requisitos

- Node.js 18 ou superior
- Expo Go no celular (ou emulador Android / simulador iOS)
- Para celular físico, computador e aparelho na mesma rede Wi-Fi

## Instalar e executar

```bash
npm install
cp .env.example .env
```

Edite o arquivo `.env` e configure `EXPO_PUBLIC_API_URL` com o endereço do backend:

- Celular físico: `http://IP_DO_COMPUTADOR:3333`
- Emulador Android: normalmente `http://10.0.2.2:3333`
- Simulador iOS: normalmente `http://localhost:3333`

Depois execute:

```bash
npm run typecheck
npx expo start -c
```

Escaneie o QR code com o Expo Go. O backend precisa estar iniciado em outro terminal. O endereço também pode ser alterado dentro do app em **Perfil > Servidor**.

## Integração

O app chama a API Express e envia o token de sessão no cabeçalho `Authorization: Bearer ...`. O backend valida a sessão com Supabase Auth e acessa o banco. A chave secreta do Supabase fica somente no servidor e nunca deve ser adicionada ao app.

## Rotas utilizadas

| Tela | Rota |
|---|---|
| Login / cadastro | `POST /auth/login`, `POST /auth/register` |
| Início e perfil | `GET /auth/me`, `GET /stats`, `GET /feed` |
| Biblioteca | `GET /library`, `POST /library`, `PATCH /library/:rawg_id`, `DELETE /library/:rawg_id` |
| Buscar | `GET /games/search?q=`, `GET /prices?title=` |
| Empréstimos | `GET /loans`, `POST /loans`, `POST /loans/:id/return` |
| Social | `GET /users/search`, `GET /users/:username`, `POST`/`DELETE /follow/:username`, `GET /compare/:username` |

## Modo demonstração

Quando a API não está disponível, o app pode usar o modo local com dados de demonstração armazenados no aparelho. Esses dados são independentes do Supabase e não são sincronizados automaticamente.

## Estrutura

```
App.tsx                 navegação e sessão
index.ts                ponto de entrada Expo
src/api.ts              chamadas à API + modo demonstração
src/config.ts           URL padrão da API
src/store.tsx           estado global
src/screens/            telas do aplicativo
```
