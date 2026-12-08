import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { fetchProfile, signInWithPassword, signOut as apiSignOut } from '../../api/auth'
import { supabase } from '../../lib/supabase'
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [initialized, setInitialized] = useState(!supabase)

  useEffect(() => {
    if (!supabase) return
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setInitialized(true)
    })
    // Jangan panggil fungsi supabase async di dalam callback ini (bisa deadlock) — cukup set state.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setInitialized(true)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id
  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    queryFn: () => fetchProfile(userId!),
    enabled: Boolean(userId),
    staleTime: 5 * 60_000,
  })

  const status: AuthStatus = !supabase
    ? 'unconfigured'
    : !initialized
      ? 'loading'
      : !session
        ? 'signed_out'
        : profileQuery.isPending
          ? 'loading'
          : profileQuery.isError
            ? 'error'
            : profileQuery.data
              ? 'signed_in'
              : 'no_profile'

  const signOut = useCallback(async () => {
    await apiSignOut()
    queryClient.clear()
  }, [queryClient])

  const retry = useCallback(() => {
    void profileQuery.refetch()
  }, [profileQuery])

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      profile: profileQuery.data ?? null,
      error: profileQuery.error?.message ?? null,
      signIn: signInWithPassword,
      signOut,
      retry,
    }),
    [status, session, profileQuery.data, profileQuery.error, signOut, retry],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
