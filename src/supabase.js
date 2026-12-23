import { createClient } from '@supabase/supabase-js'
// The publishable key is for public clients. Access is enforced in Postgres.
export const endpoint = 'https://uxskifsgllyeawqfyocc.supabase.co'
export const publishable = 'sb_publishable_jEKVUrHc1J_asOrsgPRigw_Mlm7zBDv'
export const cloud =
  typeof location !== 'undefined' && location.protocol !== 'file:'
    ? createClient(endpoint, publishable, {
        auth: { storageKey: 'solar-session-v6', detectSessionInUrl: false }
      })
    : null
