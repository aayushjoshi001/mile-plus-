// Shared by the Worker and the static files Cloudflare serves directly.
export const security={
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  // Other sites must not frame the club site and trick an admin into clicking.
  'X-Frame-Options':'SAMEORIGIN','Strict-Transport-Security':'max-age=31536000',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()',
  'Content-Security-Policy':"default-src 'self'; connect-src 'self' https://*.supabase.co; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; media-src 'self' https:; frame-src https://www.instagram.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
};
