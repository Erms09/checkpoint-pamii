import { supabasePublic } from "../supabase.js";

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Token de acesso não informado." });

    const { data, error } = await supabasePublic.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ message: "Sessão inválida ou expirada." });
    }
    req.user = data.user;
    req.accessToken = token;
    next();
  } catch (error) {
    next(error);
  }
}
