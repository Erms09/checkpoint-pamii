# GameVault Backend

Backend em **Node.js + Express + Supabase** para o aplicativo React Native/Expo.

## 1. O que está incluído

- Cadastro e login pelo Supabase Auth.
- Perfil do usuário.
- Pesquisa de jogos na RAWG (chave protegida no servidor).
- Biblioteca: listar, adicionar, editar, remover e sincronizar.
- Empréstimos: criar, listar, devolver e identificar atrasos.
- Social: procurar usuários, seguir/deixar de seguir, feed, perfil e comparação.
- Estatísticas.
- Consulta de preços pela SerpApi (opcional).
- Validação dos dados e autenticação Bearer.

## 2. Configurar o Supabase

1. Crie um projeto em https://supabase.com/.
2. Abra **SQL Editor**.
3. Execute todo o arquivo `supabase/schema.sql`.
4. Em **Project Settings > API**, copie:
   - Project URL
   - anon/public key
   - service_role key (secret)

A `service_role` só pode ficar no servidor. Nunca coloque essa chave no aplicativo React Native nem envie para o GitHub.

## 3. Configurar o backend

Na pasta `gamevault-backend`:

```bash
npm install
```

Copie `.env.example` para `.env` e preencha:

```env
PORT=3333
CORS_ORIGIN=*
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_ANON_KEY=SUA_CHAVE_ANON
SUPABASE_SERVICE_ROLE_KEY=SUA_CHAVE_SERVICE_ROLE
RAWG_API_KEY=SUA_CHAVE_RAWG
SERPAPI_KEY=
```

Para desenvolvimento local:

```bash
npm run dev
```

API: `http://localhost:3333`
Teste: `http://localhost:3333/health`

## 4. Configuração do app

No `App.js`, altere:

```js
const API_URL = '';
```

para o endereço do backend, por exemplo:

```js
const API_URL = 'http://SEU_IP_LOCAL:3333';
```

Em celular físico, use o IP local do computador na mesma rede Wi-Fi, não `localhost`.
No emulador Android, normalmente use `http://10.0.2.2:3333`.
O app atual já envia o login como `application/x-www-form-urlencoded` e o cadastro em JSON; as rotas são compatíveis com esses formatos.

## 5. Cadastro e confirmação de e-mail

O Supabase pode exigir confirmação de e-mail. Para testes escolares, se quiser receber o token imediatamente após o cadastro, desative temporariamente **Authentication > Providers > Email > Confirm email** no painel do Supabase. Em produção, mantenha a confirmação ativada e implemente o fluxo de confirmação.

## 6. Rotas

Todas as rotas abaixo, exceto `/health` e `/auth/register` e `/auth/login`, exigem:

`Authorization: Bearer SEU_ACCESS_TOKEN`

| Método | Rota | Função |
|---|---|---|
| GET | `/health` | Verificar API |
| POST | `/auth/register` | Cadastro |
| POST | `/auth/login` | Login |
| GET | `/auth/me` | Perfil autenticado |
| GET | `/games/search?q=zelda` | Pesquisar RAWG |
| GET | `/library` | Listar biblioteca |
| GET | `/library?status=playing` | Filtrar por status |
| POST | `/library` | Adicionar jogo por RAWG ID |
| PATCH | `/library/:rawg_id` | Atualizar jogo |
| DELETE | `/library/:rawg_id` | Remover jogo |
| POST | `/library/sync` | Sincronizar biblioteca local |
| GET | `/loans` | Listar empréstimos |
| GET | `/loans?active=true` | Somente ativos |
| POST | `/loans` | Registrar empréstimo |
| POST | `/loans/:loan_id/return` | Registrar devolução |
| GET | `/users/search?q=nome` | Buscar usuários |
| GET | `/users/:username` | Perfil social |
| POST | `/follow/:username` | Seguir |
| DELETE | `/follow/:username` | Deixar de seguir |
| GET | `/feed` | Feed |
| GET | `/compare/:username` | Comparar bibliotecas |
| GET | `/prices?title=elden%20ring` | Consultar preços |
| GET | `/stats` | Estatísticas |

## 7. Observações importantes

- A RAWG exige uma chave de API. Cadastre em https://rawg.io/apidocs.
- A SerpApi é opcional e só é necessária para `/prices`.
- O endpoint `/library/sync` é compatível com a sincronização atual do App.js. Ele recebe os dados do app e grava/atualiza os jogos na nuvem.
- As notificações de lembrete existentes no app são locais do dispositivo; não dependem de push notification no backend.
- Esta é uma base funcional para desenvolvimento e testes. Antes de publicar, configure CORS para os domínios necessários, políticas de privacidade, limites de requisição, logs e fluxo de recuperação/confirmação de conta.
