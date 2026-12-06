# SavePoint Mobile + Web · React Native (Expo) · TypeScript

Aplicativo mobile e versão web do projeto **checkpoint-pamii**, consumindo a API Express e o Supabase pelo backend.

## Requisitos

- Node.js 22.13.0 ou superior
- Expo Go instalado no celular e compatível com o SDK do projeto
- Para desenvolvimento local em celular físico, computador e aparelho na mesma rede Wi-Fi

## Instalar e executar

Na primeira instalação ou após atualizar as dependências:

```bash
npm install
npx expo install --fix
npx expo-doctor
npm run typecheck
```

Crie o arquivo local de ambiente:

```bash
cp .env.example .env
```

No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edite `.env` e configure `EXPO_PUBLIC_API_URL` com o endereço do backend. O padrão do projeto aponta para a API hospedada no Render:

```env
EXPO_PUBLIC_API_URL=https://save-point-trgx.onrender.com
```

Para executar no celular:

```bash
npx expo start -c
```

Escaneie o QR code com o Expo Go.

## Versão web

O projeto usa Expo Web (React Native Web) para reutilizar as telas do app no navegador.

Para executar localmente:

```bash
npm install
npx expo start --web
```

Para gerar a versão de produção:

```bash
npm run build:web
```

O comando gera os arquivos estáticos na pasta `dist/`.

## Hospedar na Vercel

1. Importe o repositório `Erms09/checkpoint-pamii` na Vercel.
2. Configure **Root Directory** como `frontend`.
3. Use o preset **Other** (ou deixe a Vercel detectar o projeto).
4. Build Command: `npm run build:web`.
5. Output Directory: `dist`.
6. Install Command: `npm install`.
7. Em **Environment Variables**, adicione `EXPO_PUBLIC_API_URL` com o valor `https://save-point-trgx.onrender.com`.
8. Faça o deploy.

O arquivo `vercel.json` desta pasta configura o fallback de rotas para o app de página única. Depois do deploy, a Vercel fornecerá o link público.

## Backend e Supabase

O app chama a API Express e envia o token de sessão no cabeçalho `Authorization: Bearer ...`. O backend valida a sessão com Supabase Auth e acessa o banco. A chave secreta do Supabase fica somente no servidor e nunca deve ser adicionada ao app.

O backend está hospedado em `https://save-point-trgx.onrender.com`. Teste a saúde em `/health`; a resposta esperada contém `"ok": true`.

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

Quando a API não está disponível, o app pode usar o modo local com dados de demonstração armazenados no aparelho/navegador. Esses dados são independentes do Supabase e não são sincronizados automaticamente.

## Estrutura

```
App.tsx                 navegação e sessão
index.ts                ponto de entrada Expo
src/api.ts              chamadas à API + modo demonstração
src/config.ts           URL padrão da API
src/store.tsx           estado global
src/screens/            telas do aplicativo
vercel.json             configuração de hospedagem web
```
