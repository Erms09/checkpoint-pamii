// Configure EXPO_PUBLIC_API_URL no .env para cada ambiente.
// Em celular físico, use o IP da máquina que executa o backend.
const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_URL: string = (
  configuredUrl || "http://192.168.0.218:3333"
).replace(/\/$/, "");
