// ==========================================
// SUPABASE AUTH & PROFILE CONTEXT
// ==========================================

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../../supabase'
import { supabaseDb, type UserRole } from '../../services/supabaseDb'

export type AdminProfile = {
  id: string
  user_id: string
  email: string | null
  full_name: string
  phone: string | null
  role: UserRole
  branch_id: string | null
  barber_id: string | null
  is_active: boolean
  created_at: string
}

type AdminAuthContextType = {
  user: User | null
  session: Session | null
  profile: AdminProfile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AdminAuthContext =
  createContext<AdminAuthContextType | undefined>(undefined)

export function AdminAuthProvider({
  children,
}: {
  children: ReactNode
}) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<AdminProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfileForUser = useCallback(async (authUser: User | null) => {
    if (!authUser) {
      setProfile(null)
      return null
    }

    try {
      const dbProfile = await supabaseDb.getProfileById(authUser.id)
      if (!dbProfile) {
        setProfile(null)
        return null
      }

      const mapped: AdminProfile = {
        id: dbProfile.id,
        user_id: dbProfile.id,
        email: dbProfile.email || authUser.email || null,
        full_name: dbProfile.full_name,
        phone: dbProfile.phone,
        role: dbProfile.role,
        branch_id: dbProfile.branch_id,
        barber_id: dbProfile.barber_id,
        is_active: dbProfile.is_active,
        created_at: dbProfile.created_at,
      }

      if (mapped.role === 'kapster' && mapped.barber_id) {
        try {
          const liveBarber = await supabaseDb.getBarberById(mapped.barber_id)
          if (liveBarber) {
            mapped.full_name = liveBarber.name
            mapped.branch_id = liveBarber.branch_id
          }
        } catch {
          // fallback to profile fields
        }
      }

      setProfile(mapped)
      return mapped
    } catch (err) {
      console.error('Failed to load profile:', err)
      setProfile(null)
      return null
    }
  }, [])

  useEffect(() => {
    let active = true

    const init = async () => {
      setLoading(true)
      try {
        const { data } = await supabase.auth.getSession()
        if (!active) return
        setSession(data.session)
        setUser(data.session?.user ?? null)
        await loadProfileForUser(data.session?.user ?? null)
      } finally {
        if (active) setLoading(false)
      }
    }

    void init()

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return
        setSession(nextSession)
        setUser(nextSession?.user ?? null)
        void (async () => {
          await loadProfileForUser(nextSession?.user ?? null)
          if (active) setLoading(false)
        })()
      }
    )

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [loadProfileForUser])

  const signIn = async (email: string, password: string) => {
    setLoading(true)
    try {
      const dbProfile = await supabaseDb.signInWithEmail(email, password)

      if (dbProfile.role === 'customer') {
        await supabaseDb.signOut()
        throw new Error(
          'Akun ini terdaftar sebagai Pelanggan. Silakan login melalui halaman beranda.'
        )
      }

      if (dbProfile.role === 'kapster') {
        if (!dbProfile.barber_id) {
          await supabaseDb.signOut()
          throw new Error('Akun kapster belum terhubung dengan data kapster.')
        }
        const liveBarber = await supabaseDb.getBarberById(dbProfile.barber_id)
        if (!liveBarber || liveBarber.is_archived || !liveBarber.is_active) {
          await supabaseDb.signOut()
          throw new Error(
            'Akun kapster ini sedang dinonaktifkan atau diarsipkan. Hubungi Owner.'
          )
        }
      }

      const { data } = await supabase.auth.getSession()
      setSession(data.session)
      setUser(data.session?.user ?? null)
      await loadProfileForUser(data.session?.user ?? null)
    } finally {
      setLoading(false)
    }
  }

  const signOut = async () => {
    await supabaseDb.signOut()
    setSession(null)
    setUser(null)
    setProfile(null)
  }

  const refreshProfile = async () => {
    await loadProfileForUser(user)
  }

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAdminAuth() {
  const context = useContext(AdminAuthContext)

  if (!context) {
    throw new Error(
      'useAdminAuth harus digunakan di dalam AdminAuthProvider.'
    )
  }

  return context
}
