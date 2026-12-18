import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from '../admin/AdminAuth'
import { supabase } from '../../supabase'
import {
  supabaseDb,
  type DbBarber,
  type DbBranch,
} from '../../services/supabaseDb'
import '../admin/AdminDashboard.css'

export default function KapsterLayout() {
  const { profile, signOut } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [liveBarber, setLiveBarber] = useState<DbBarber | null>(null)
  const [branches, setBranches] = useState<DbBranch[]>([])
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setMobileMenuOpen(false)
    }, 0)
    return () => clearTimeout(timer)
  }, [location.pathname])

  const barberId = profile?.role === 'kapster' ? profile.barber_id : null

  const loadContextData = useCallback(async () => {
    if (!barberId) return
    try {
      const [barber, branchRows] = await Promise.all([
        supabaseDb.getBarberById(barberId),
        supabaseDb.getBranches(),
      ])
      setLiveBarber(barber)
      setBranches(branchRows)
    } catch (err) {
      console.error('Failed to load kapster layout data:', err)
    }
  }, [barberId])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadContextData()
    }, 0)
    if (!barberId) {
      return () => clearTimeout(timer)
    }

    const channel = supabase
      .channel(`kapster-layout-${barberId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'branches' }, () => {
        void loadContextData()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [barberId, loadContextData])

  if (!profile || profile.role !== 'kapster' || !profile.barber_id) return null

  const barberName = liveBarber?.name || profile.full_name
  const branchId = liveBarber?.branch_id || profile.branch_id || ''
  const branchObj = branches.find((br) => br.id === branchId)
  const branchLabel = branchObj
    ? `Cabang ${branchObj.name}`
    : branchId
      ? `Cabang ${branchId.toUpperCase()}`
      : 'Cabang'

  const handleLogout = async () => {
    try {
      await signOut()
      navigate('/kapster/login', { replace: true })
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  return (
    <div className="admin-dashboard">
      <div className="admin-mobile-bar">
        <div className="admin-mobile-brand">
          <strong>CAHAYA</strong>
          <span>PORTAL KAPSTER</span>
        </div>

        <div className="admin-mobile-actions">
          <span className="admin-mobile-badge">
            {barberName} · {branchId.toUpperCase()}
          </span>
          <button
            type="button"
            className="admin-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          className="admin-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-brand">
          <div>
            <h2>CAHAYA</h2>
            <span>PORTAL KAPSTER</span>
          </div>
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup navigasi"
          >
            ✕
          </button>
        </div>

        <div className="admin-sidebar-section">
          <span className="admin-sidebar-label">MENU KAPSTER</span>

          <NavLink
            to="/kapster/dashboard"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>▦</span>
            Jadwal &amp; Ringkasan
          </NavLink>

          <NavLink
            to="/kapster/bookings"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>▣</span>
            Data Booking
          </NavLink>

          <NavLink
            to="/kapster/reviews"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>★</span>
            Rating &amp; Ulasan Saya
          </NavLink>

          <NavLink
            to="/kapster/reports"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>▤</span>
            Laporan Harian &amp; Riwayat
          </NavLink>
        </div>

        <div className="admin-sidebar-bottom">
          <div className="admin-account">
            <div className="admin-avatar">
              {barberName.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{barberName}</strong>
              <span>KAPSTER · {branchId.toUpperCase()}</span>
            </div>
          </div>

          <button
            type="button"
            className="admin-logout"
            onClick={() => void handleLogout()}
          >
            ↪ Keluar
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span>KAPSTER PRIVATE PORTAL</span>
            <h2>Halo, {barberName}</h2>
          </div>

          <div className="admin-branch-badge">
            <span>PENUGASAN CABANG</span>
            <strong>{branchLabel}</strong>
            {branchObj && branchObj.booking_enabled === false && (
              <small
                style={{
                  display: 'block',
                  marginTop: '3px',
                  fontSize: '10px',
                  fontWeight: 700,
                  color: '#dc2626',
                }}
              >
                ● CABANG TUTUP SEMENTARA
              </small>
            )}
          </div>
        </header>

        <div style={{ marginTop: '24px' }}>
          <Outlet />
        </div>

        <footer className="admin-dashboard-footer" style={{ marginTop: '40px' }}>
          CAHAYA BARBER · PORTAL PRIVAT KAPSTER
        </footer>
      </main>
    </div>
  )
}
