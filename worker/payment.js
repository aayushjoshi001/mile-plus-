const bytes = s=>new TextEncoder().encode(s);
export const hex = buffer=>Array.from(new Uint8Array(buffer),v=>v.toString(16).padStart(2,'0')).join('');
export async function hash(value) {
  return hex(await crypto.subtle.digest('SHA-256',bytes(value)));
}
