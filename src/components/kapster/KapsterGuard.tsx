import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from '../admin/AdminAuth'
import { supabaseDb, type DbBarber } from '../../services/supabaseDb'

export default function KapsterGuard() {
  const { user, profile, loading } = useAdminAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [checkedBarberId, setCheckedBarberId] = useState<string | null>(null)
  const [liveBarber, setLiveBarber] = useState<DbBarber | null>(null)

  const barberId = profile?.role === 'kapster' ? profile.barber_id : null
  const checkingBarber = Boolean(barberId && checkedBarberId !== barberId)

  useEffect(() => {
    let active = true
    if (!barberId) {
      return
    }

    void (async () => {
      try {
        const barber = await supabaseDb.getBarberById(barberId)
        if (active) {
          setLiveBarber(barber)
          setCheckedBarberId(barberId)
        }
      } catch {
        if (active) {
          setLiveBarber(null)
          setCheckedBarberId(barberId)
        }
      }
    })()

    return () => {
      active = false
    }
  }, [barberId])

  if (loading || (barberId && checkingBarber)) {
    return (
      <div className="admin-auth-loading">
        <div className="admin-loader" />
        <p>Memeriksa akses kapster...</p>
      </div>
    )
  }

  if (!user) {
    return (
      <Navigate
        to="/kapster/login"
        replace
        state={{ from: location }}
      />
    )
  }

  if (!profile || !profile.is_active || profile.role !== 'kapster' || !profile.barber_id) {
    const isAdminOrOwner = profile && ['admin', 'owner'].includes(profile.role)
    return (
      <div className="admin-login-page">
        <div className="admin-login-card" style={{ textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Akses Ditolak</h2>
          <p style={{ color: '#aaa', fontSize: '13px', lineHeight: 1.6 }}>
            Halaman kapster bersifat privat dan hanya dapat dilihat oleh akun kapster yang sedang login.
          </p>
          <button
            type="button"
            className="admin-login-submit"
            onClick={() =>
              navigate(isAdminOrOwner ? '/admin/dashboard' : '/', { replace: true })
            }
          >
            {isAdminOrOwner ? 'Kembali ke Portal Admin' : 'Kembali ke Beranda'}
          </button>
        </div>
      </div>
    )
  }

  if (!liveBarber || liveBarber.is_archived || !liveBarber.is_active) {
    return (
      <div className="admin-login-page">
        <div className="admin-login-card" style={{ textAlign: 'center' }}>
          <h2 style={{ marginTop: 0 }}>Akun Kapster Nonaktif</h2>
          <p style={{ color: '#aaa', fontSize: '13px', lineHeight: 1.6 }}>
            Profil kapster Anda saat ini tidak aktif atau diarsipkan. Hubungi Owner untuk informasi lebih lanjut.
          </p>
          <button
            type="button"
            className="admin-login-submit"
            onClick={() => navigate('/kapster/login', { replace: true })}
          >
            Kembali ke Login
          </button>
        </div>
      </div>
    )
  }

  return <Outlet />
}
