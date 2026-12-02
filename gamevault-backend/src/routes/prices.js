import { Router } from "express";
import { config } from "../config.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
const cache = new Map();
router.get("/", authenticate, async (req, res, next) => {
  try {
    const title = String(req.query.title || "").trim();
    if (title.length < 2 || title.length > 120) return res.status(422).json({ message: "Título deve ter entre 2 e 120 caracteres." });
    const key = title.toLowerCase();
    const cached = cache.get(key);
    if (cached && Date.now() - cached.time < 6 * 60 * 60 * 1000) return res.json(cached.data);
    if (!config.serpApiKey) return res.status(503).json({ message: "SERPAPI_KEY não configurada no servidor." });
    const url = new URL("https://serpapi.com/search.json");
    url.search = new URLSearchParams({
      engine: "google_shopping", q: title, gl: "br", hl: "pt-br",
      google_domain: "google.com.br", api_key: config.serpApiKey
    }).toString();
    const response = await fetch(url);
    if (!response.ok) return res.status(502).json({ message: "Erro ao consultar preços." });
    const json = await response.json();
    const result = (json.shopping_results || []).filter((x) => x.extracted_price && x.source)
      .map((x) => ({ store: x.source, price: x.extracted_price, link: x.product_link || x.link }));
    cache.set(key, { time: Date.now(), data: result });
    res.json(result);
  } catch (error) { next(error); }
});
export default router;
