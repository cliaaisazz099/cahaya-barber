// ==========================================
// ADMIN LAYOUT - KONSISTEN UNTUK SEMUA HALAMAN ADMIN
// ==========================================

import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAdminAuth } from './AdminAuth'
import { supabase } from '../../supabase'
import { supabaseDb, type DbBranch } from '../../services/supabaseDb'
import './AdminDashboard.css'

export default function AdminLayout() {
  const { profile, signOut } = useAdminAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [activeBranch, setActiveBranch] = useState<DbBranch | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setMobileMenuOpen(false)
    }, 0)
    return () => clearTimeout(timer)
  }, [location.pathname])

  const isOwner = profile?.role === 'owner'
  const branchId = !isOwner ? profile?.branch_id || null : null

  const loadBranchStatus = useCallback(async () => {
    if (!branchId) {
      setActiveBranch(null)
      return
    }
    try {
      const branches = await supabaseDb.getBranches()
      setActiveBranch(branches.find((b) => b.id === branchId) || null)
    } catch (err) {
      console.error('Failed to load active branch status:', err)
    }
  }, [branchId])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBranchStatus()
    }, 0)
    if (!branchId) {
      return () => clearTimeout(timer)
    }

    const channel = supabase
      .channel(`admin-layout-branch-${branchId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'branches',
          filter: `id=eq.${branchId}`,
        },
        () => {
          void loadBranchStatus()
        }
      )
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [branchId, loadBranchStatus])

  const handleLogout = async () => {
    try {
      await signOut()
      navigate('/admin/login', { replace: true })
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  if (!profile) return null

  const branchLabel = isOwner
    ? 'Semua Cabang (Owner)'
    : profile.branch_id
      ? `Cabang ${profile.branch_id.toUpperCase()}`
      : 'Cabang Admin'

  return (
    <div className="admin-dashboard">
      <div className="admin-mobile-bar">
        <div className="admin-mobile-brand">
          <strong>CAHAYA</strong>
          <span>{isOwner ? 'OWNER PORTAL' : 'ADMIN CABANG'}</span>
        </div>

        <div className="admin-mobile-actions">
          <span className="admin-mobile-badge">
            {isOwner ? 'Owner' : profile.branch_id?.toUpperCase() || 'Cabang'}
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
            <span>BARBER SHOP</span>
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
          <span className="admin-sidebar-label">MENU UTAMA</span>

          <NavLink
            to="/admin/dashboard"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>▦</span>
            Dashboard
          </NavLink>

          <NavLink
            to="/admin/bookings"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>▣</span>
            Booking
          </NavLink>

          <NavLink
            to="/admin/barbers"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>♙</span>
            Kapster
          </NavLink>

          <NavLink
            to="/admin/services"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>✂</span>
            Layanan
          </NavLink>

          <NavLink
            to="/admin/reviews"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>☆</span>
            Ulasan
          </NavLink>
        </div>

        <div className="admin-sidebar-section">
          <span className="admin-sidebar-label">KOMUNIKASI &amp; PERFORMA</span>

          <NavLink
            to="/admin/customer-chats"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>💬</span>
            Chat Pelanggan
          </NavLink>

          <NavLink
            to="/admin/owner-chat"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>👥</span>
            {isOwner ? 'Chat Admin Cabang' : 'Chat ke Owner'}
          </NavLink>

          <NavLink
            to="/admin/rankings"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? 'active' : ''}`
            }
          >
            <span>🏆</span>
            Peringkat Kapster
          </NavLink>
        </div>

        <div className="admin-sidebar-bottom">
          <div className="admin-account">
            <div className="admin-avatar">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{profile.full_name}</strong>
              <span>{profile.role.toUpperCase()}</span>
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
            <span>MANAGEMENT PORTAL</span>
            <h2>Cahaya Barber Admin</h2>
          </div>

          <div className="admin-branch-badge">
            <span>LOKASI AKTIF</span>
            <strong>{branchLabel}</strong>
            {activeBranch && (
              <small
                style={{
                  display: 'block',
                  marginTop: '3px',
                  fontSize: '10px',
                  fontWeight: 700,
                  color:
                    activeBranch.booking_enabled === false ? '#dc2626' : '#2e7d32',
                }}
              >
                {activeBranch.booking_enabled === false
                  ? '● BOOKING TUTUP'
                  : '● BOOKING BUKA'}
              </small>
            )}
          </div>
        </header>

        <div style={{ marginTop: '24px' }}>
          <Outlet />
        </div>

        <footer className="admin-dashboard-footer" style={{ marginTop: '40px' }}>
          CAHAYA BARBER · MANAGEMENT SYSTEM
        </footer>
      </main>
    </div>
  )
}
