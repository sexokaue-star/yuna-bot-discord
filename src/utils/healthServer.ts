import { createServer } from 'node:http';

export function startHealthServer(): void {
  const port = Number(process.env.PORT ?? 10000);
  createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Kurova online 🖤');
  }).listen(port, () => {
    console.log(`Health server na porta ${port}.`);
  });
}
