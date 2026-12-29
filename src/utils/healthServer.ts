import { createServer } from "node:http";
import { logger } from "./logger.js";

/** Servidor HTTP mínimo p/ Render (porta) + keep-alive ping. */
export function startHealthServer(isReady: () => boolean): void {
  const port = Number(process.env.PORT ?? 3000);
  createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.end(isReady() ? "Kurova online 🖤" : "Kurova iniciando…");
  }).listen(port, () => logger.info(`Health server na porta ${port}.`));
}
