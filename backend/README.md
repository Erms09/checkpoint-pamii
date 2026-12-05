# SavePoint Backend

API em **Node.js + Express + Supabase** consumida pelo aplicativo mobile **React Native + Expo**.

## Supabase

O backend está conectado ao projeto **checkpoint-pamii**:

- Project ref: `dvmguwiyrfybnkkbdumo`
- Project URL: `https://dvmguwiyrfybnkkbdumo.supabase.co`
- Tabelas: `profiles`, `games`, `user_games`, `loans` e `follows`.

Todas as tabelas mantêm RLS habilitado. O aplicativo mobile **não** consulta o banco diretamente: ele chama a API Express. O servidor valida o token Bearer com Supabase Auth e usa a chave secreta apenas no ambiente do backend. As rotas de dados também filtram as operações pelo ID do usuário autenticado.

A migração `20261205214547_backend_service_role_grants.sql` concede à role `service_role` as permissões necessárias nas tabelas e sequências usadas pela API. Ela não concede acesso de dados a `anon` ou `authenticated`.

## Configurar o backend

Na pasta `backend`:

```bash
npm install
cp .env.example .env
```

No Windows PowerShell, se preferir copiar o arquivo de exemplo:

```powershell
Copy-Item .env.example .env
```

Preencha no arquivo `.env`:

- `SUPABASE_PUBLISHABLE_KEY`: chave publishable do projeto.
- `SUPABASE_SECRET_KEY`: chave secreta, exclusiva do servidor.
- `RAWG_API_KEY`: chave da RAWG para pesquisa de jogos.
- `SERPAPI_KEY`: opcional, usada na consulta de preços.

**Nunca** coloque `SUPABASE_SECRET_KEY` no aplicativo mobile, em variáveis `EXPO_PUBLIC_*`, no GitHub ou em logs.

Inicie a API:

```bash
npm run dev
```

O servidor escuta em `0.0.0.0` por padrão, permitindo conexões de outros dispositivos na rede local.

- API no próprio computador: `http://localhost:3333`
- Health check local: `http://localhost:3333/health`
- Health check pelo celular: `http://IP_DO_COMPUTADOR:3333/health`

### Acesso pelo Android físico (Windows)

1. Conecte o computador e o celular à mesma rede Wi-Fi. Redes de convidados podem bloquear a comunicação entre dispositivos.
2. No PowerShell, execute `ipconfig` e localize o **Endereço IPv4** do adaptador Wi-Fi ativo. Use esse endereço real, não um IP de exemplo.
3. No Chrome do Android, abra `http://SEU_IPV4:3333/health`.
4. Se o Windows bloquear a conexão, abra o PowerShell **como Administrador** e crie uma regra de entrada para a porta TCP 3333 em redes privadas:

```powershell
New-NetFirewallRule -DisplayName "SavePoint API (TCP 3333)" -Direction Inbound -Protocol TCP -LocalPort 3333 -Action Allow -Profile Private
```

Use essa regra apenas em uma rede privada confiável. Para removê-la depois:

```powershell
Remove-NetFirewallRule -DisplayName "SavePoint API (TCP 3333)"
```

Se ainda não conectar, confira se o perfil da Wi-Fi está como **Privado** nas configurações de rede do Windows e se o roteador não tem isolamento de clientes/AP isolation ativado. Não exponha a porta diretamente à internet.

## Configurar o aplicativo mobile

Em outro terminal, na pasta `frontend`:

```bash
npm install
cp .env.example .env
```

No Windows PowerShell, use `Copy-Item .env.example .env` no lugar do comando `cp`, se necessário.

Edite `.env` e configure `EXPO_PUBLIC_API_URL`:

- Celular físico: `http://IP_DO_COMPUTADOR:3333` (mesma rede Wi-Fi).
- Emulador Android: normalmente `http://10.0.2.2:3333`.
- Simulador iOS: normalmente `http://localhost:3333`.

Depois execute:

```bash
npm run typecheck
npx expo start -c
```

Reinicie o Expo sempre que alterar o arquivo `.env`. Também é possível alterar o endereço da API em **Perfil > Servidor**. Não use `localhost` no celular físico, pois ele apontaria para o próprio aparelho.

## Rotas

Todas as rotas abaixo, exceto `/health`, `/auth/register` e `/auth/login`, exigem autenticação Bearer.

| Método | Rota | Função |
|---|---|---|
| GET | `/health` | Verificar API |
| POST | `/auth/register` | Cadastro |
| POST | `/auth/login` | Login |
| GET | `/auth/me` | Perfil autenticado |
| GET | `/games/search?q=zelda` | Pesquisar jogos na RAWG |
| GET/POST | `/library` | Listar/adicionar jogos |
| PATCH/DELETE | `/library/:rawg_id` | Atualizar/remover jogo |
| POST | `/library/sync` | Sincronizar biblioteca |
| GET/POST | `/loans` | Listar/criar empréstimos |
| POST | `/loans/:loan_id/return` | Registrar devolução |
| GET | `/users/search?q=nome` | Buscar usuários |
| GET | `/users/:username` | Perfil social |
| POST/DELETE | `/follow/:username` | Seguir/deixar de seguir |
| GET | `/feed` | Feed |
| GET | `/compare/:username` | Comparar bibliotecas |
| GET | `/stats` | Estatísticas |
| GET | `/prices?title=elden%20ring` | Consultar preços (SerpApi) |

## Observações

- Sem uma `RAWG_API_KEY`, a pesquisa de jogos não funcionará.
- A SerpApi é opcional.
- O modo local de demonstração do app usa dados armazenados no aparelho quando a API não está disponível; esses dados não são sincronizados automaticamente com o banco.
- Para produção, publique o backend em um serviço HTTPS e configure o app com a URL pública correspondente.
