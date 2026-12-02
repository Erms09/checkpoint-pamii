import { Router } from "express";
import { supabaseAdmin, supabasePublic } from "../supabase.js";
import { registerSchema } from "../utils/validation.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

router.post("/register", async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(422).json({ message: "Dados inválidos.", errors: parsed.error.flatten() });

    const { username, email, password } = parsed.data;
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from("profiles").select("id").ilike("username", username).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing) return res.status(409).json({ message: "Nome de usuário já cadastrado." });

    const { data, error } = await supabasePublic.auth.signUp({
      email: email.toLowerCase(),
      password,
      options: { data: { username } }
    });
    if (error) {
      if (/already registered|already been registered/i.test(error.message)) {
        return res.status(409).json({ message: "E-mail já cadastrado." });
      }
      throw error;
    }

    if (!data.user) return res.status(400).json({ message: "Não foi possível criar a conta." });

    const { error: profileError } = await supabaseAdmin.from("profiles").upsert({
      id: data.user.id,
      username,
      email: email.toLowerCase()
    });
    if (profileError) throw profileError;

    if (!data.session?.access_token) {
      return res.status(201).json({
        requires_email_confirmation: true,
        message: "Conta criada. Confirme o e-mail para entrar."
      });
    }
    return res.status(201).json({
      access_token: data.session.access_token,
      token_type: "bearer",
      user: { id: data.user.id, username, email: email.toLowerCase() }
    });
  } catch (error) { next(error); }
});

router.post("/login", async (req, res, next) => {
  try {
    const identifier = String(req.body.username || req.body.email || "").trim();
    const password = String(req.body.password || "");
    if (!identifier || !password) return res.status(422).json({ message: "Informe usuário/e-mail e senha." });

    let email = identifier;
    if (!identifier.includes("@")) {
      const { data: profile, error: profileError } = await supabaseAdmin
        .from("profiles").select("email").ilike("username", identifier).maybeSingle();
      if (profileError) throw profileError;
      if (!profile?.email) return res.status(401).json({ message: "Usuário ou senha incorretos." });
      email = profile.email;
    }

    const { data, error } = await supabasePublic.auth.signInWithPassword({ email, password });
    if (error || !data.session) return res.status(401).json({ message: "Usuário ou senha incorretos." });

    const { data: profile } = await supabaseAdmin.from("profiles")
      .select("username,email").eq("id", data.user.id).maybeSingle();

    return res.json({
      access_token: data.session.access_token,
      token_type: "bearer",
      user: { id: data.user.id, username: profile?.username || data.user.user_metadata?.username, email: data.user.email }
    });
  } catch (error) { next(error); }
});

const meHandler = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin.from("profiles")
      .select("id,username,email,created_at").eq("id", req.user.id).single();
    if (error) throw error;
    res.json(data);
  } catch (error) { next(error); }
};
router.get("/me", authenticate, meHandler);

export default router;
