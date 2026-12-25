export const headers = {
  'cache-control': 'private,no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex,nofollow,noarchive',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' data: ws: wss:; base-uri 'none'; object-src 'none'; form-action 'self'",
  'Permissions-Policy': 'camera=(),microphone=(),geolocation=()',
}
