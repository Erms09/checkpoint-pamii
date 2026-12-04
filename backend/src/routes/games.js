import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { rawg, simplifyRawgGame } from "../services/rawg.js";

const router = Router();
router.get("/search", authenticate, async (req, res, next) => {
  try {
    const q = String(req.query.q || "").trim();
    if (q.length < 2) return res.status(422).json({ message: "A pesquisa precisa ter ao menos 2 caracteres." });
    const result = await rawg("/games", { search: q, page_size: "15" });
    res.json((result.results || []).map(simplifyRawgGame));
  } catch (error) { next(error); }
});
export default router;
