import "dotenv/config";

const required = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
for (const key of required) {
  if (!process.env[key]) {
    console.warn(`[AVISO] ${key} não foi configurada no .env`);
  }
}

export const config = {
  port: Number(process.env.PORT || 3333),
  corsOrigin: process.env.CORS_ORIGIN || "*",
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  rawgApiKey: process.env.RAWG_API_KEY,
  serpApiKey: process.env.SERPAPI_KEY
};
