export const logger = {
  info: (msg: string) => console.log(`[info] ${msg}`),
  warn: (msg: string) => console.warn(`[warn] ${msg}`),
  error: (msg: string, err?: unknown) => console.error(`[error] ${msg}`, err instanceof Error ? err.message : typeof err === 'string' ? err : ''),
};
