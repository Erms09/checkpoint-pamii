# SavePoint Mobile · React Native (Expo) · TypeScript

Aplicativo mobile do projeto **checkpoint-pamii**, consumindo a API Express e o Supabase pelo backend.

## Requisitos

- Node.js 22.13.0 ou superior (exigido pelo React Native 0.88)
- Expo Go instalado no celular e compatível com o SDK do projeto
- Para celular físico, computador e aparelho na mesma rede Wi-Fi

## Instalar e executar

Na primeira instalação ou após atualizar as dependências:

```bash
npm install
npx expo install --fix
npx expo-doctor
npm run typecheck
```

O comando `expo install --fix` ajusta as versões dos módulos nativos para o SDK Expo instalado. Se ele alterar dependências, execute `npm install` novamente e rode `npx expo-doctor` mais uma vez.

Crie o arquivo local de ambiente:

```bash
cp .env.example .env
```

No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edite o arquivo `.env` e configure `EXPO_PUBLIC_API_URL` com o endereço do backend:

- Celular físico: `http://IP_DO_COMPUTADOR:3333`
- Emulador Android: normalmente `http://10.0.2.2:3333`
- Simulador iOS: normalmente `http://localhost:3333`

Depois inicie o Expo:

```bash
npx expo start -c
```

Escaneie o QR code com o Expo Go. O backend precisa estar iniciado em outro terminal para usar a integração real. O endereço também pode ser alterado dentro do app em **Perfil > Servidor**.

> Observação: o Expo Go só executa projetos compatíveis com o SDK incluído na versão instalada do aplicativo. Se aparecer uma mensagem de incompatibilidade de SDK, atualize o Expo Go ou use uma development build compatível.

## Backend e Supabase

O app chama a API Express e envia o token de sessão no cabeçalho `Authorization: Bearer ...`. O backend valida a sessão com Supabase Auth e acessa o banco. A chave secreta do Supabase fica somente no servidor e nunca deve ser adicionada ao app.

Para iniciar o backend, configure `backend/.env` usando `backend/.env.example` como modelo e execute, na pasta `backend`:

```bash
npm install
npm run dev
```

Teste o servidor em `http://localhost:3333/health`. A resposta esperada contém `"ok": true`.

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
