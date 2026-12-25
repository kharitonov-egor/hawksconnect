import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

export const supabase = createClient(url, publishableKey)

// Queries on `supabase` wait for an expired login to refresh, which retries for minutes
// when the database is down. Public pages read through this client so they fail fast.
export const publicSupabase = createClient(url, publishableKey, { accessToken: async () => null })
