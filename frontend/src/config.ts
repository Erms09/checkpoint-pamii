// Configure EXPO_PUBLIC_API_URL no .env para cada ambiente.
const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

// O endereço público do backend é o padrão para builds web e mobile publicados.
// Em desenvolvimento local, defina EXPO_PUBLIC_API_URL no arquivo .env.
export const API_URL: string = (
  configuredUrl || "https://save-point-trgx.onrender.com"
).replace(/\/$/, "");
