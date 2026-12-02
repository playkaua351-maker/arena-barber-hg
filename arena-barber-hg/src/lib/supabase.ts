import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** true quando as variáveis de ambiente do Supabase foram preenchidas. */
export const supabaseConfigured = Boolean(url && anon)

// Somente a chave pública (anon). A service_role NUNCA deve entrar no frontend.
export const supabase = createClient(url ?? 'http://localhost:54321', anon ?? 'chave-nao-configurada', {
  auth: { persistSession: true, autoRefreshToken: true },
})
