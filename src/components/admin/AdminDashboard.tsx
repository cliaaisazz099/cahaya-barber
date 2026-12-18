// ==========================================
// ADMIN DASHBOARD (TERHUBUNG KE SUPABASE)
// ==========================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAdminAuth } from './AdminAuth'
import { useNotifications } from '../common/NotificationProvider'
import { supabase } from '../../supabase'
import {
  computeBarberRankings,
  supabaseDb,
  type DbBarber,
  type DbBooking,
  type DbBranch,
  type DbReview,
  type DbService,
} from '../../services/supabaseDb'
import './AdminDashboard.css'

export default function AdminDashboard() {
  const { profile } = useAdminAuth()
  const { showAlert, showConfirm, showToast } = useNotifications()
  const isOwner = profile?.role === 'owner'
  const branchFilter = isOwner ? null : profile?.branch_id || null

  const [bookings, setBookings] = useState<DbBooking[]>([])
  const [barbers, setBarbers] = useState<DbBarber[]>([])
  const [services, setServices] = useState<DbService[]>([])
  const [reviews, setReviews] = useState<DbReview[]>([])
  const [branches, setBranches] = useState<DbBranch[]>([])
  const [loading, setLoading] = useState(true)

  const [closedReasonInput, setClosedReasonInput] = useState('')
  const [branchStatusMsg, setBranchStatusMsg] = useState('')
  const [togglingBranch, setTogglingBranch] = useState(false)

  const loadDashboard = useCallback(async () => {
    try {
      const [bookingRows, barberRows, serviceRows, reviewRows, branchRows] =
        await Promise.all([
          supabaseDb.getBookings(branchFilter),
          supabaseDb.getBarbers(),
          supabaseDb.getServices(),
          supabaseDb.getReviews(branchFilter),
          supabaseDb.getBranches(),
        ])

      setBookings(bookingRows)
      setBarbers(barberRows)
      setServices(serviceRows)
      setReviews(reviewRows)
      setBranches(branchRows)
    } catch (err) {
      console.error('Failed to load admin dashboard:', err)
    } finally {
      setLoading(false)
    }
  }, [branchFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard()
    }, 0)

    const channel = supabase
      .channel(`admin-dashboard-sync-${branchFilter || 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void loadDashboard()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'branches' }, () => {
        void loadDashboard()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
        void loadDashboard()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [branchFilter, loadDashboard])

  const stats = useMemo(() => {
    const activeBarbersCount = branchFilter
      ? barbers.filter(
          (b) => b.branch_id === branchFilter && b.is_active && !b.is_archived
        ).length
      : barbers.filter((b) => b.is_active && !b.is_archived).length

    const completedBookings = bookings.filter((b) => b.status === 'completed')

    return {
      bookingCount: bookings.length,
      completedCount: completedBookings.length,
      barberCount: activeBarbersCount,
      serviceCount: services.filter((s) => s.is_active && !s.is_archived).length,
      recentBookings: bookings.slice(0, 5),
    }
  }, [bookings, barbers, services, branchFilter])

  const rankings = useMemo(() => {
    return computeBarberRankings(
      barbers,
      bookings,
      services,
      reviews,
      branches,
      branchFilter
    )
  }, [barbers, bookings, services, reviews, branches, branchFilter])

  const currentBranch = useMemo(() => {
    if (isOwner || !profile?.branch_id) return null
    return branches.find((b) => b.id === profile.branch_id) || null
  }, [branches, isOwner, profile])

  const handleToggleBranchBooking = async () => {
    if (!currentBranch || togglingBranch) return
    const nextEnabled = currentBranch.booking_enabled === false
    const confirmed = await showConfirm({
      title: nextEnabled
        ? `Buka Booking Cabang ${currentBranch.name}?`
        : `Tutup Booking Cabang ${currentBranch.name}?`,
      message: nextEnabled
        ? `Aktifkan kembali booking pelanggan untuk Cabang ${currentBranch.name}?`
        : `Nonaktifkan booking pelanggan untuk Cabang ${currentBranch.name}?\n\nPelanggan tidak akan bisa memilih cabang ini saat melakukan booking selama cabang ditutup.`,
      confirmLabel: nextEnabled ? 'Aktifkan Booking' : 'Nonaktifkan Booking',
      danger: !nextEnabled,
    })

    if (!confirmed) return

    setTogglingBranch(true)
    try {
      await supabaseDb.updateBranchBookingStatus(
        currentBranch.id,
        nextEnabled,
        nextEnabled ? null : closedReasonInput
      )
      await loadDashboard()
      const msg = nextEnabled
        ? `Booking Cabang ${currentBranch.name} berhasil diaktifkan kembali.`
        : `Booking Cabang ${currentBranch.name} telah dinonaktifkan (Cabang Tutup).`
      setBranchStatusMsg(msg)
      showToast({
        title: nextEnabled ? 'Cabang Dibuka' : 'Booking Dinonaktifkan',
        message: msg,
        type: nextEnabled ? 'success' : 'warning',
      })
      if (nextEnabled) {
        setClosedReasonInput('')
      }
    } catch (err) {
      await showAlert({
        title: 'Gagal Memperbarui Status Cabang',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan status cabang.',
        type: 'error',
      })
    } finally {
      setTogglingBranch(false)
    }
  }

  const formatDate = (value: string) => {
    try {
      const date = new Date(value)
      const dateStr = date.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
      const hours = String(date.getHours()).padStart(2, '0')
      const mins = String(date.getMinutes()).padStart(2, '0')
      return `${dateStr} · ${hours}:${mins} WIB`
    } catch {
      return value
    }
  }

  if (!profile) return null

  return (
    <div>
      <section className="admin-welcome">
        <div>
          <span>OVERVIEW</span>
          <h1>Selamat datang, {profile.full_name}.</h1>
          <p>
            Pantau aktivitas operasional Cahaya Barber
            {isOwner ? ' seluruh cabang.' : ` cabang ${profile.branch_id?.toUpperCase()}.`}
          </p>
        </div>
      </section>

      {!isOwner && currentBranch && (
        <section
          className="admin-content-card"
          style={{
            marginTop: 0,
            marginBottom: '24px',
            borderLeft:
              currentBranch.booking_enabled === false
                ? '4px solid #dc2626'
                : '4px solid #2e7d32',
          }}
        >
          <div
            className="admin-content-heading"
            style={{ flexWrap: 'wrap', gap: '14px', marginBottom: '12px' }}
          >
            <div>
              <span>OPERATIONAL STATUS · CABANG {currentBranch.name.toUpperCase()}</span>
              <h3 style={{ margin: '6px 0 4px' }}>
                Kontrol Booking Pelanggan Cabang
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: '#666' }}>
                Nonaktifkan booking pelanggan sementara jika cabang sedang tutup atau ada keperluan urgent.
              </p>
            </div>

            <span
              style={{
                padding: '6px 14px',
                borderRadius: '20px',
                fontSize: '12px',
                fontWeight: 700,
                background:
                  currentBranch.booking_enabled === false ? '#fdeaea' : '#e8f4eb',
                color:
                  currentBranch.booking_enabled === false ? '#c62828' : '#2e7d32',
                border:
                  currentBranch.booking_enabled === false
                    ? '1px solid #f5c2c2'
                    : '1px solid #b7dfc0',
              }}
            >
              {currentBranch.booking_enabled === false
                ? 'CABANG TUTUP · BOOKING NONAKTIF'
                : 'CABANG BUKA · BOOKING AKTIF'}
            </span>
          </div>

          {branchStatusMsg && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '6px',
                marginBottom: '12px',
                fontSize: '12px',
                background: '#faf6ee',
                border: '1px solid #e6d6bc',
                color: '#705121',
              }}
            >
              {branchStatusMsg}
            </div>
          )}

          {currentBranch.booking_enabled === false ? (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                padding: '14px',
                background: '#fff5f5',
                border: '1px solid #f3d2d2',
                borderRadius: '8px',
              }}
            >
              <div>
                <strong style={{ color: '#b71c1c', fontSize: '13px', display: 'block' }}>
                  Booking pelanggan untuk cabang {currentBranch.name} sedang dimatikan.
                </strong>
                <small style={{ color: '#666', fontSize: '12px' }}>
                  Alasan: {currentBranch.closed_reason || 'Cabang tutup sementara.'}
                </small>
              </div>
              <button
                type="button"
                disabled={togglingBranch}
                onClick={() => void handleToggleBranchBooking()}
                style={{
                  padding: '10px 18px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#2e7d32',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {togglingBranch ? 'Memproses...' : 'Aktifkan Booking Kembali (Buka Cabang)'}
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <input
                type="text"
                placeholder="Alasan tutup / urgent (opsional, misal: Tutup sementara karena keperluan urgent)"
                value={closedReasonInput}
                onChange={(e) => setClosedReasonInput(e.target.value)}
                disabled={togglingBranch}
                style={{
                  flex: '1 1 280px',
                  padding: '10px 14px',
                  borderRadius: '6px',
                  border: '1px solid #d5cfc5',
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                disabled={togglingBranch}
                onClick={() => void handleToggleBranchBooking()}
                style={{
                  padding: '10px 18px',
                  borderRadius: '6px',
                  border: 'none',
                  background: '#c62828',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {togglingBranch ? 'Memproses...' : 'Nonaktifkan Booking (Cabang Tutup)'}
              </button>
            </div>
          )}
        </section>
      )}

      <section className="admin-stats-grid">
        <div className="admin-stat-card">
          <span>TOTAL BOOKING</span>
          <strong>{loading ? '...' : stats.bookingCount}</strong>
          <small>Total reservasi tercatat</small>
        </div>

        <div className="admin-stat-card">
          <span>TOTAL KAPSTER</span>
          <strong>{loading ? '...' : stats.barberCount}</strong>
          <small>Kapster dengan jadwal aktif</small>
        </div>

        <div className="admin-stat-card">
          <span>LAYANAN AKTIF</span>
          <strong>{loading ? '...' : stats.serviceCount}</strong>
          <small>Layanan tersedia</small>
        </div>

        <div className="admin-stat-card">
          <span>BOOKING SELESAI</span>
          <strong>{loading ? '...' : stats.completedCount}</strong>
          <small>Reservasi selesai</small>
        </div>
      </section>

      <section className="admin-content-card">
        <div className="admin-content-heading">
          <div>
            <span>RESERVATION MANAGEMENT</span>
            <h3>Booking Terbaru</h3>
          </div>
        </div>

        {loading ? (
          <p className="admin-empty-state">Memuat data booking...</p>
        ) : stats.recentBookings.length === 0 ? (
          <p className="admin-empty-state">Belum ada data booking.</p>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-booking-table">
              <thead>
                <tr>
                  <th>KODE</th>
                  <th>PELANGGAN</th>
                  <th>TELEPON</th>
                  <th>WAKTU</th>
                  <th>STATUS</th>
                </tr>
              </thead>

              <tbody>
                {stats.recentBookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <strong>{booking.booking_code}</strong>
                    </td>
                    <td>{booking.customer_name}</td>
                    <td>{booking.customer_phone || '—'}</td>
                    <td>{formatDate(booking.starts_at)}</td>
                    <td>
                      <span className={`booking-status ${booking.status}`}>
                        {booking.status.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-content-card" style={{ marginTop: '24px' }}>
        <div className="admin-content-heading">
          <div>
            <span>PERFORMANCE &amp; POPULARITY</span>
            <h3>Perangkingan Kapster Terfavorit</h3>
            <p style={{ color: '#666', fontSize: '13px', margin: '4px 0 0' }}>
              {isOwner
                ? 'Peringkat kapster di seluruh cabang berdasarkan total booking selesai dan omzet.'
                : `Peringkat kapster yang bertugas di Cabang ${profile.branch_id?.toUpperCase()}.`}
            </p>
          </div>
          <Link
            to="/admin/rankings"
            style={{
              fontSize: '12px',
              color: '#b88b43',
              fontWeight: 'bold',
              textDecoration: 'none',
            }}
          >
            Lihat Detail Peringkat →
          </Link>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-booking-table">
            <thead>
              <tr>
                <th>RANK</th>
                <th>KAPSTER</th>
                <th>CABANG</th>
                <th>BOOKING SELESAI</th>
                <th>ESTIMASI OMZET</th>
                <th>KEPUASAN (RATING)</th>
              </tr>
            </thead>
            <tbody>
              {rankings.map((r) => {
                const badgeColor =
                  r.rank === 1
                    ? '#fbbf24'
                    : r.rank === 2
                    ? '#94a3b8'
                    : r.rank === 3
                    ? '#d97706'
                    : '#999'
                const rankIcon =
                  r.rank === 0
                    ? '-'
                    : r.rank === 1
                    ? '🥇'
                    : r.rank === 2
                    ? '🥈'
                    : r.rank === 3
                    ? '🥉'
                    : `#${r.rank}`

                return (
                  <tr key={r.barber_id}>
                    <td>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontWeight: 700,
                          fontSize: '14px',
                          color: badgeColor,
                        }}
                      >
                        {rankIcon}
                      </span>
                    </td>
                    <td>
                      <strong>{r.barber_name}</strong>
                    </td>
                    <td>
                      <span className="booking-status active">
                        {r.branch_name}
                      </span>
                    </td>
                    <td>
                      <strong style={{ color: '#2e7d32', fontSize: '14px' }}>
                        {r.total_completed} Selesai
                      </strong>
                    </td>
                    <td>Rp {r.total_revenue.toLocaleString('id-ID')}</td>
                    <td>
                      {r.review_count > 0 ? (
                        <span style={{ color: '#eab308', fontWeight: 650 }}>
                          ★ {r.avg_rating}
                        </span>
                      ) : (
                        <span style={{ color: '#999', fontWeight: 600 }}>-</span>
                      )}{' '}
                      <small style={{ color: '#888' }}>({r.review_count} ulasan)</small>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      {isOwner && (
        <section className="admin-content-card" style={{ marginTop: '24px' }}>
          <div className="admin-content-heading">
            <div>
              <span>BRANCH MANAGEMENT</span>
              <h3>Daftar Cabang Aktif</h3>
            </div>
          </div>

          <div className="admin-branch-list">
            {branches.map((branch) => {
              const isClosed = branch.booking_enabled === false
              return (
                <div key={branch.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span>{branch.name}</span>
                    <strong
                      style={{
                        fontSize: '10px',
                        padding: '2px 8px',
                        borderRadius: '10px',
                        background: isClosed ? '#fdeaea' : '#e8f4eb',
                        color: isClosed ? '#c62828' : '#2e7d32',
                      }}
                    >
                      {isClosed ? 'TUTUP' : 'BUKA'}
                    </strong>
                  </div>
                  <small>{branch.location}</small>
                  {isClosed && branch.closed_reason && (
                    <small style={{ color: '#c62828', display: 'block', marginTop: '4px' }}>
                      {branch.closed_reason}
                    </small>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
