/** Allowed website origins, from CORS_ORIGIN (comma-separated). */
export function corsOrigins(): string[] {
  const list = (process.env.CORS_ORIGIN || 'http://localhost:5000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return list.length ? list : ['http://localhost:5000'];
}
