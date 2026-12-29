import { createServer } from 'node:http';
import { logger } from './logger.js';

export function startHealthServer(port: number): void {
  createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Kurova online 🖤');
  }).listen(port, () => logger.info(`Health server na porta ${port}.`));
}
