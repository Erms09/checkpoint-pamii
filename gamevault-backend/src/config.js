import "dotenv/config";

export const config = {
  port: Number(process.env.PORT || 3333),
  corsOrigin: process.env.CORS_ORIGIN || "*",
  supabaseUrl: process.env.SUPABASE_URL,
  // Prefer the current Supabase publishable key; keep anon-key compatibility.
  supabasePublishableKey:
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY,
  // Secret keys are preferred. The legacy service_role key remains supported.
  supabaseSecretKey:
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
  rawgApiKey: process.env.RAWG_API_KEY,
  serpApiKey: process.env.SERPAPI_KEY
};
