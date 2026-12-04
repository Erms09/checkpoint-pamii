# GameVault Backend

Backend em **Node.js + Express + Supabase** para o aplicativo React Native/Expo.

## Integração Supabase

Este repositório já está associado ao projeto **checkpoint-pamii**:

- Project URL: `https://dvmguwiyrfybnkkbdumo.supabase.co`
- O schema esperado contém `profiles`, `games`, `user_games`, `loans` e `follows`.
- O backend usa Supabase Auth para cadastro/login e o banco para biblioteca, empréstimos, perfis sociais e estatísticas.

### Configurar as chaves

1. Copie `.env.example` para `.env` (a URL do projeto já vem preenchida).
2. No Supabase, abra **Project Settings > API Keys**, copie a **Publishable key** para `SUPABASE_PUBLISHABLE_KEY` e crie uma **Secret API key** para este backend.
3. Coloque a Secret key somente em `SUPABASE_SECRET_KEY` no ambiente do servidor.
5. Preencha `RAWG_API_KEY` para habilitar pesquisa e sincronização de jogos pela RAWG. `SERPAPI_KEY` é opcional.

A Secret API key (ou a antiga `service_role`) ignora RLS. Ela é necessária neste desenho porque as consultas ao banco são executadas pelo servidor depois que o middleware valida o token Bearer do usuário. **Nunca** coloque essa chave no app mobile, no GitHub, em logs ou em mensagens. O backend também aceita `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_ANON_KEY` para compatibilidade com ambientes antigos.

As tabelas mantêm RLS habilitado e não têm políticas públicas: o app mobile deve chamar a API Express, não consultar essas tabelas diretamente com a publishable key.

## Instalar e executar

Na pasta `backend`:

```bash
npm install
cp .env.example .env
# Edite .env e informe SUPABASE_SECRET_KEY e RAWG_API_KEY
npm run dev
```

API: `http://localhost:3333`
Teste: `http://localhost:3333/health`
Frontend: `http://localhost:3333/` (servido de `../frontend`)

Para produção, configure as mesmas variáveis no serviço de hospedagem e restrinja `CORS_ORIGIN` aos domínios necessários.

## Configuração do aplicativo

No `App.js`, defina `API_URL` com o endereço do backend, por exemplo:

```js
const API_URL = 'http://SEU_IP_LOCAL:3333';
```

Em celular físico, use o IP local do computador na mesma rede Wi-Fi, não `localhost`. No emulador Android, normalmente use `http://10.0.2.2:3333`.

O app deve enviar o token recebido no login/cadastro no cabeçalho:

```
Authorization: Bearer SEU_ACCESS_TOKEN
```

## Rotas

Todas as rotas abaixo, exceto `/health`, `/auth/register` e `/auth/login`, exigem autenticação Bearer.

| Método | Rota | Função |
|---|---|---|
| GET | `/health` | Verificar API |
| POST | `/auth/register` | Cadastro |
| POST | `/auth/login` | Login |
| GET | `/auth/me` | Perfil autenticado |
| GET | `/games/search?q=zelda` | Pesquisar RAWG |
| GET/POST | `/library` | Listar/adicionar jogos |
| PATCH/DELETE | `/library/:rawg_id` | Atualizar/remover jogo |
| POST | `/library/sync` | Sincronizar biblioteca local |
| GET/POST | `/loans` | Listar/criar empréstimos |
| POST | `/loans/:loan_id/return` | Registrar devolução |
| GET | `/users/search?q=nome` | Buscar usuários |
| GET | `/users/:username` | Perfil social |
| POST/DELETE | `/follow/:username` | Seguir/deixar de seguir |
| GET | `/feed` | Feed |
| GET | `/compare/:username` | Comparar bibliotecas |
| GET | `/prices?title=elden%20ring` | Consultar preços |
| GET | `/stats` | Estatísticas |

## Banco e migrações

O arquivo `supabase/schema.sql` documenta o schema completo para instalações novas. Migrações incrementais ficam em `supabase/migrations/`. A migração `20261204001845_harden_backend_integration.sql` já foi aplicada ao projeto Supabase checkpoint-pamii para restringir a execução das funções internas, fixar o `search_path` e indexar as chaves estrangeiras usadas pelo backend.

## Observações

- A RAWG exige uma chave de API. Cadastre em https://rawg.io/apidocs.
- A SerpApi é opcional e só é necessária para `/prices`.
- O endpoint `/library/sync` recebe os dados do app e grava/atualiza os jogos na nuvem.
- As notificações de lembrete existentes no app são locais do dispositivo; não dependem de push notification no backend.
