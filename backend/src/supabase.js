import { createClient } from "@supabase/supabase-js";
import { config } from "./config.js";

const missing = [
  ["SUPABASE_URL", config.supabaseUrl],
  ["SUPABASE_PUBLISHABLE_KEY", config.supabasePublishableKey],
  ["SUPABASE_SECRET_KEY", config.supabaseSecretKey]
]
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missing.length) {
  throw new Error(
    `Configure estas variáveis no ambiente do backend: ${missing.join(", ")}. ` +
    "A chave secreta nunca deve ser enviada ao aplicativo mobile ou ao GitHub."
  );
}

// Cliente administrativo: a chave secreta fica somente no servidor.
// Todas as rotas protegidas validam o Bearer token antes de consultar dados.
export const supabaseAdmin = createClient(
  config.supabaseUrl,
  config.supabaseSecretKey,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

// Cliente público usado somente nos fluxos de autenticação.
export const supabasePublic = createClient(
  config.supabaseUrl,
  config.supabasePublishableKey,
  { auth: { autoRefreshToken: false, persistSession: false } }
);
