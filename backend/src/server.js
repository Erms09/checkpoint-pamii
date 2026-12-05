import app from "./app.js";
import { config } from "./config.js";

// Escuta em todas as interfaces para permitir acesso de outros dispositivos
// da rede local (por exemplo, um celular físico conectado à mesma Wi-Fi).
const host = process.env.HOST || "0.0.0.0";

app.listen(config.port, host, () => {
  console.log(`SavePoint API rodando na porta ${config.port}`);
  console.log(`Teste local: http://localhost:${config.port}/health`);
  console.log(`Acesso pela rede: http://IP_DO_COMPUTADOR:${config.port}/health`);
});
