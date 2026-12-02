import { config } from "../config.js";

export async function rawg(path, params = {}) {
  if (!config.rawgApiKey) {
    const error = new Error("RAWG_API_KEY não configurada no servidor.");
    error.status = 503;
    throw error;
  }
  const url = new URL(`https://api.rawg.io/api${path}`);
  url.search = new URLSearchParams({ ...params, key: config.rawgApiKey }).toString();

  let response;
  try {
    response = await fetch(url);
  } catch {
    const error = new Error("Serviço RAWG indisponível.");
    error.status = 502;
    throw error;
  }
  if (response.status === 404) {
    const error = new Error("Jogo não encontrado na RAWG.");
    error.status = 404;
    throw error;
  }
  if (!response.ok) {
    const error = new Error("Erro ao consultar a RAWG.");
    error.status = 502;
    throw error;
  }
  return response.json();
}

export function simplifyRawgGame(game) {
  return {
    rawg_id: game.id,
    title: game.name,
    cover_url: game.background_image || null,
    platforms: (game.platforms || []).map((item) => item.platform?.name).filter(Boolean),
    released: game.released || null
  };
}
