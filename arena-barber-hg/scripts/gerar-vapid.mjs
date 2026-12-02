// Gera o par de chaves VAPID para o Web Push. Rode UMA vez, na sua máquina:
//   node scripts/gerar-vapid.mjs
// A chave pública vai no .env do site; a privada fica só nos secrets da Edge Function.
import { generateKeyPairSync } from 'node:crypto'

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
const pub = publicKey.export({ format: 'jwk' })
const priv = privateKey.export({ format: 'jwk' })

const b64u = (b) => Buffer.from(b).toString('base64url')
const publica = b64u(Buffer.concat([Buffer.from([0x04]), Buffer.from(pub.x, 'base64url'), Buffer.from(pub.y, 'base64url')]))
const privada = priv.d

console.log('\nVAPID gerado. Guarde com cuidado:\n')
console.log('# 1) No .env do site (pode ser pública):')
console.log(`VITE_VAPID_PUBLIC_KEY=${publica}\n`)
console.log('# 2) Nos secrets da Edge Function (NUNCA no frontend nem no Git):')
console.log(`supabase secrets set VAPID_PUBLIC_KEY=${publica} VAPID_PRIVATE_KEY=${privada} VAPID_SUBJECT=mailto:seu-email@exemplo.com WEBHOOK_SECRET=<um-segredo-longo-aleatorio>\n`)
