// ==========================================
// KAPSTER PRIVATE VIEWS (TERHUBUNG KE SUPABASE)
// (Jadwal & Ringkasan, Data Booking, Rating & Ulasan Pribadi, Laporan Harian & Riwayat)
// ==========================================

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAdminAuth } from '../admin/AdminAuth'
import { useNotifications } from '../common/NotificationProvider'
import { supabase } from '../../supabase'
import {
  getBookingServiceSummary,
  supabaseDb,
  type DbBarber,
  type DbBooking,
  type DbReview,
  type DbService,
} from '../../services/supabaseDb'
import '../admin/AdminDashboard.css'
import '../admin/BarberManagement.css'

function toLocalDateKey(value: string): string {
  try {
    const d = new Date(value)
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
    }
  } catch {
    // fallback
  }
  return value.slice(0, 10)
}

function getTodayDateKey(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

function formatReadableDateLabel(dateKey: string): string {
  try {
    const [y, m, d] = dateKey.split('-').map(Number)
    if (!y || !m || !d) return dateKey
    const dt = new Date(Date.UTC(y, m - 1, d, 5, 0, 0))
    return dt.toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return dateKey
  }
}

function formatBookingTime(isoString: string): string {
  try {
    const date = new Date(isoString)
    const dateStr = date.toLocaleDateString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    const timeStr = date.toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    return `${dateStr} · ${timeStr} WIB`
  } catch {
    return isoString
  }
}

function formatHourOnly(isoString: string): string {
  try {
    const date = new Date(isoString)
    const timeStr = date.toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    return `${timeStr} WIB`
  } catch {
    return isoString
  }
}

function useKapsterPersonalData() {
  const { profile } = useAdminAuth()
  const barberId = profile?.role === 'kapster' ? profile.barber_id || '' : ''

  const [myBookings, setMyBookings] = useState<DbBooking[]>([])
  const [myReviews, setMyReviews] = useState<DbReview[]>([])
  const [services, setServices] = useState<DbService[]>([])
  const [liveBarber, setLiveBarber] = useState<DbBarber | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!barberId) {
      setLoading(false)
      return
    }
    try {
      const [bookingRows, reviewRows, serviceRows, barberRow] = await Promise.all([
        supabaseDb.getBookingsByBarber(barberId),
        supabaseDb.getReviewsByBarber(barberId),
        supabaseDb.getServices(),
        supabaseDb.getBarberById(barberId),
      ])
      setMyBookings(bookingRows)
      setMyReviews(reviewRows)
      setServices(serviceRows)
      setLiveBarber(barberRow)
    } catch (err) {
      console.error('Failed to load kapster data:', err)
    } finally {
      setLoading(false)
    }
  }, [barberId])

  useEffect(() => {
    const timer = setTimeout(() => {
      void refresh()
    }, 0)
    if (!barberId) {
      return () => clearTimeout(timer)
    }

    const channel = supabase
      .channel(`kapster-private-${barberId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings',
          filter: `barber_id=eq.${barberId}`,
        },
        () => {
          void refresh()
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reviews',
          filter: `barber_id=eq.${barberId}`,
        },
        () => {
          void refresh()
        }
      )
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [barberId, refresh])

  const avgRating = useMemo(() => {
    if (myReviews.length === 0) return '0.0'
    const sum = myReviews.reduce((acc, r) => acc + r.rating, 0)
    return (sum / myReviews.length).toFixed(1)
  }, [myReviews])

  return {
    profile,
    barberId,
    liveBarber,
    myBookings,
    myReviews,
    services,
    avgRating,
    loading,
    refresh,
  }
}

// ==========================================
// 1. DASHBOARD & JADWAL HARI INI KAPSTER
// ==========================================
export function KapsterDashboardView() {
  const { showAlert, showConfirm, showToast } = useNotifications()
  const {
    profile,
    liveBarber,
    myBookings,
    myReviews,
    services,
    avgRating,
    loading,
    refresh,
  } = useKapsterPersonalData()

  const todayKey = getTodayDateKey()
  const barberName = liveBarber?.name || profile?.full_name || ''

  const todayBookings = useMemo(() => {
    return myBookings
      .filter((b) => toLocalDateKey(b.starts_at) === todayKey && b.status !== 'cancelled')
      .sort(
        (a, b) =>
          new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
      )
  }, [myBookings, todayKey])

  const upcomingBookings = useMemo(() => {
    return myBookings
      .filter(
        (b) =>
          toLocalDateKey(b.starts_at) > todayKey &&
          (b.status === 'pending' || b.status === 'confirmed')
      )
      .sort(
        (a, b) =>
          new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
      )
  }, [myBookings, todayKey])

  if (!profile || profile.role !== 'kapster' || !profile.barber_id) return null

  const todayPendingCount = todayBookings.filter((b) => b.status === 'pending').length
  const todayConfirmedCount = todayBookings.filter((b) => b.status === 'confirmed').length
  const todayCompletedCount = todayBookings.filter((b) => b.status === 'completed').length

  const handleUpdateStatus = async (
    bookingId: string,
    nextStatus: DbBooking['status']
  ) => {
    try {
      await supabaseDb.updateBookingStatus(bookingId, nextStatus)
      await refresh()
      showToast({
        title: 'Status Booking Diperbarui',
        message:
          nextStatus === 'confirmed'
            ? 'Booking berhasil dikonfirmasi.'
            : 'Layanan telah ditandai selesai.',
        type: 'success',
      })
    } catch (err) {
      await showAlert({
        title: 'Gagal Memperbarui Status',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat memperbarui status.',
        type: 'error',
      })
    }
  }

  const handleCancelBooking = async (booking: DbBooking) => {
    const confirmed = await showConfirm({
      title: `Batalkan Booking ${booking.booking_code}?`,
      message: `Batalkan reservasi atas nama ${booking.customer_name}?\n\nSlot waktu akan dibebaskan kembali.`,
      confirmLabel: 'Ya, Batalkan',
      cancelLabel: 'Kembali',
      danger: true,
    })
    if (!confirmed) return

    try {
      await supabaseDb.updateBookingStatus(booking.id, 'cancelled')
      await refresh()
      showToast({
        title: 'Booking Dibatalkan',
        message: `Reservasi ${booking.booking_code} berhasil dibatalkan.`,
        type: 'warning',
      })
    } catch (err) {
      await showAlert({
        title: 'Gagal Membatalkan Booking',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat membatalkan booking.',
        type: 'error',
      })
    }
  }

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">RINGKASAN HARIAN KAPSTER</span>
          <h1>Selamat bertugas, {barberName}.</h1>
          <p>
            Pantau jadwal pelanggan hari ini, perbarui status booking, dan lihat ulasan serta rating pribadi Anda.
          </p>
        </div>
      </header>

      <section className="barber-summary">
        <div className="barber-summary-card">
          <span>PELANGGAN HARI INI</span>
          <strong>{loading ? '...' : todayBookings.length}</strong>
          <small style={{ color: '#888', marginTop: '6px' }}>
            {todayPendingCount} menunggu · {todayConfirmedCount} terkonfirmasi
          </small>
        </div>

        <div className="barber-summary-card">
          <span>SELESAI HARI INI</span>
          <strong style={{ color: '#2e7d32' }}>{loading ? '...' : todayCompletedCount}</strong>
          <small style={{ color: '#888', marginTop: '6px' }}>Layanan selesai hari ini</small>
        </div>

        <div className="barber-summary-card">
          <span>PERLU TINDAKAN</span>
          <strong style={{ color: '#b88b43' }}>
            {loading
              ? '...'
              : myBookings.filter((b) => b.status === 'pending' || b.status === 'confirmed').length}
          </strong>
          <small style={{ color: '#888', marginTop: '6px' }}>Total antrean aktif Anda</small>
        </div>

        <div className="barber-summary-card">
          <span>RATING PRIBADI SAYA</span>
          <strong style={{ color: '#b88b43' }}>
            {loading ? '...' : myReviews.length > 0 ? `★ ${avgRating}` : '—'}
          </strong>
          <small style={{ color: '#888', marginTop: '6px' }}>{myReviews.length} ulasan pelanggan</small>
        </div>
      </section>

      <section className="barber-content-card">
        <div className="barber-content-header">
          <div>
            <span className="barber-eyebrow">TODAY&apos;S SCHEDULE · {formatReadableDateLabel(todayKey).toUpperCase()}</span>
            <h2>Jadwal Saya Hari Ini ({todayBookings.length} Pelanggan)</h2>
          </div>
          <Link
            to="/kapster/bookings"
            style={{
              fontSize: '12px',
              color: '#b88b43',
              fontWeight: 'bold',
              textDecoration: 'none',
            }}
          >
            Lihat Semua Booking →
          </Link>
        </div>

        {loading ? (
          <div className="barber-empty">Memuat jadwal hari ini...</div>
        ) : todayBookings.length === 0 ? (
          <div className="barber-empty">
            Belum ada jadwal pelanggan untuk Anda hari ini.
          </div>
        ) : (
          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>JAM</th>
                  <th>KODE</th>
                  <th>PELANGGAN</th>
                  <th>LAYANAN</th>
                  <th>STATUS</th>
                  <th>UBAH STATUS</th>
                </tr>
              </thead>
              <tbody>
                {todayBookings.map((b) => {
                  const srvSummary = getBookingServiceSummary(b, services)
                  return (
                    <tr key={b.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong>{formatHourOnly(b.starts_at)}</strong>
                        <small style={{ display: 'block', color: '#888' }}>
                          {srvSummary.totalDuration} menit
                        </small>
                      </td>
                      <td>
                        <strong>{b.booking_code}</strong>
                      </td>
                      <td>
                        <strong>{b.customer_name}</strong>
                        <small style={{ display: 'block', color: '#777' }}>
                          {b.customer_phone}
                        </small>
                        {b.customer_note && (
                          <small
                            style={{
                              display: 'block',
                              color: '#666',
                              fontStyle: 'italic',
                            }}
                          >
                            &ldquo;{b.customer_note}&rdquo;
                          </small>
                        )}
                      </td>
                      <td>
                        {`${srvSummary.namesLabel} (Rp ${srvSummary.totalPrice.toLocaleString('id-ID')})`}
                      </td>
                      <td>
                        <span className={`booking-status ${b.status}`}>
                          {b.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {b.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="barber-primary-button"
                                onClick={() => void handleUpdateStatus(b.id, 'confirmed')}
                                style={{ padding: '6px 12px', fontSize: '11px' }}
                              >
                                Konfirmasi
                              </button>
                              <button
                                type="button"
                                className="barber-delete-button"
                                onClick={() => void handleCancelBooking(b)}
                                style={{ padding: '6px 12px', fontSize: '11px' }}
                              >
                                Batal
                              </button>
                            </>
                          )}
                          {b.status === 'confirmed' && (
                            <button
                              type="button"
                              className="barber-primary-button"
                              onClick={() => void handleUpdateStatus(b.id, 'completed')}
                              style={{
                                padding: '6px 14px',
                                fontSize: '11px',
                                background: '#2e7d32',
                                borderColor: '#2e7d32',
                                color: '#fff',
                              }}
                            >
                              Selesai ✓
                            </button>
                          )}
                          {b.status === 'completed' && (
                            <span style={{ color: '#2e7d32', fontSize: '12px', fontWeight: 600 }}>
                              Tuntas ✓
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {upcomingBookings.length > 0 && (
        <section className="barber-content-card" style={{ marginTop: '24px' }}>
          <div className="barber-content-header">
            <div>
              <span className="barber-eyebrow">UPCOMING SCHEDULE</span>
              <h2>Jadwal Mendatang ({upcomingBookings.length})</h2>
            </div>
          </div>

          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>WAKTU</th>
                  <th>KODE</th>
                  <th>PELANGGAN</th>
                  <th>LAYANAN</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {upcomingBookings.map((b) => {
                  const srvSummary = getBookingServiceSummary(b, services)
                  return (
                    <tr key={b.id}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatBookingTime(b.starts_at)}</td>
                      <td><strong>{b.booking_code}</strong></td>
                      <td>{b.customer_name}</td>
                      <td>{srvSummary.namesLabel}</td>
                      <td>
                        <span className={`booking-status ${b.status}`}>
                          {b.status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

// ==========================================
// 2. DATA BOOKING & UBAH STATUS (KAPSTER ONLY)
// ==========================================
export function KapsterBookingsView() {
  const { showAlert, showConfirm, showToast } = useNotifications()
  const { profile, myBookings, services, loading, refresh } = useKapsterPersonalData()

  const [filterStatus, setFilterStatus] = useState<'all' | 'today' | 'pending' | 'confirmed' | 'completed'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const sortedBookings = useMemo(() => {
    return [...myBookings].sort(
      (a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime()
    )
  }, [myBookings])

  if (!profile || profile.role !== 'kapster' || !profile.barber_id) return null

  const todayKey = getTodayDateKey()

  const handleUpdateStatus = async (
    bookingId: string,
    nextStatus: DbBooking['status']
  ) => {
    try {
      await supabaseDb.updateBookingStatus(bookingId, nextStatus)
      await refresh()
      showToast({
        title: 'Status Booking Diperbarui',
        message:
          nextStatus === 'confirmed'
            ? 'Booking berhasil dikonfirmasi.'
            : 'Layanan telah ditandai selesai.',
        type: 'success',
      })
    } catch (err) {
      await showAlert({
        title: 'Gagal Memperbarui Status',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat memperbarui status.',
        type: 'error',
      })
    }
  }

  const handleCancelBooking = async (booking: DbBooking) => {
    const confirmed = await showConfirm({
      title: `Batalkan Booking ${booking.booking_code}?`,
      message: `Batalkan reservasi atas nama ${booking.customer_name}?\n\nSlot waktu akan dibebaskan kembali.`,
      confirmLabel: 'Ya, Batalkan',
      cancelLabel: 'Kembali',
      danger: true,
    })
    if (!confirmed) return

    try {
      await supabaseDb.updateBookingStatus(booking.id, 'cancelled')
      await refresh()
      showToast({
        title: 'Booking Dibatalkan',
        message: `Reservasi ${booking.booking_code} berhasil dibatalkan.`,
        type: 'warning',
      })
    } catch (err) {
      await showAlert({
        title: 'Gagal Membatalkan Booking',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat membatalkan booking.',
        type: 'error',
      })
    }
  }

  const filtered = sortedBookings.filter((b) => {
    if (filterStatus === 'today') {
      if (toLocalDateKey(b.starts_at) !== todayKey || b.status === 'cancelled') {
        return false
      }
    } else if (filterStatus !== 'all' && b.status !== filterStatus) {
      return false
    }

    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      b.booking_code.toLowerCase().includes(q) ||
      b.customer_name.toLowerCase().includes(q) ||
      b.customer_phone.toLowerCase().includes(q)
    )
  })

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">KAPSTER RESERVATIONS</span>
          <h1>Data Booking &amp; Status Layanan Saya</h1>
          <p>
            Kelola antrean pelanggan khusus untuk jadwal Anda sendiri (Konfirmasi kedatangan, Selesai, atau Batal).
          </p>
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div className="barber-tabs" style={{ marginBottom: 0 }}>
          {(
            [
              { id: 'all', label: 'SEMUA' },
              { id: 'today', label: 'HARI INI' },
              { id: 'pending', label: 'PENDING' },
              { id: 'confirmed', label: 'CONFIRMED' },
              { id: 'completed', label: 'SELESAI' },
            ] as const
          ).map((tab) => {
            const count =
              tab.id === 'all'
                ? myBookings.length
                : tab.id === 'today'
                ? myBookings.filter(
                    (b) => toLocalDateKey(b.starts_at) === todayKey && b.status !== 'cancelled'
                  ).length
                : myBookings.filter((b) => b.status === tab.id).length

            return (
              <button
                key={tab.id}
                type="button"
                className={`barber-tab ${filterStatus === tab.id ? 'active' : ''}`}
                onClick={() => setFilterStatus(tab.id)}
              >
                {tab.label}
                <span>{count}</span>
              </button>
            )
          })}
        </div>

        <input
          className="barber-search"
          type="search"
          placeholder="Cari nama pelanggan, HP, atau kode..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <section className="barber-content-card">
        {loading ? (
          <div className="barber-empty">Memuat data booking...</div>
        ) : filtered.length === 0 ? (
          <div className="barber-empty">
            Tidak ada data booking pada filter ini.
          </div>
        ) : (
          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>KODE</th>
                  <th>PELANGGAN</th>
                  <th>WHATSAPP</th>
                  <th>LAYANAN</th>
                  <th>WAKTU BOOKING</th>
                  <th>STATUS</th>
                  <th>AKSI STATUS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => {
                  const srvSummary = getBookingServiceSummary(b, services)
                  const serviceLabel = `${srvSummary.namesLabel} (Rp ${srvSummary.totalPrice.toLocaleString('id-ID')})`

                  return (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.booking_code}</strong>
                      </td>
                      <td>
                        <strong>{b.customer_name}</strong>
                        {b.customer_note && (
                          <small
                            style={{
                              display: 'block',
                              color: '#666',
                              fontStyle: 'italic',
                              marginTop: '2px',
                            }}
                          >
                            &ldquo;{b.customer_note}&rdquo;
                          </small>
                        )}
                      </td>
                      <td>{b.customer_phone}</td>
                      <td>{serviceLabel}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatBookingTime(b.starts_at)}
                      </td>
                      <td>
                        <span className={`booking-status ${b.status}`}>
                          {b.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          {b.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="barber-primary-button"
                                onClick={() => void handleUpdateStatus(b.id, 'confirmed')}
                                style={{ padding: '6px 12px', fontSize: '11px' }}
                              >
                                Konfirmasi
                              </button>
                              <button
                                type="button"
                                className="barber-delete-button"
                                onClick={() => void handleCancelBooking(b)}
                                style={{ padding: '6px 12px', fontSize: '11px' }}
                              >
                                Batal
                              </button>
                            </>
                          )}
                          {b.status === 'confirmed' && (
                            <button
                              type="button"
                              className="barber-primary-button"
                              onClick={() => void handleUpdateStatus(b.id, 'completed')}
                              style={{
                                padding: '6px 14px',
                                fontSize: '11px',
                                background: '#2e7d32',
                                borderColor: '#2e7d32',
                                color: '#fff',
                              }}
                            >
                              Selesai ✓
                            </button>
                          )}
                          {b.status === 'completed' && (
                            <span style={{ color: '#2e7d32', fontSize: '12px', fontWeight: 600 }}>
                              Tuntas ✓
                            </span>
                          )}
                          {b.status === 'cancelled' && (
                            <span style={{ color: '#999', fontSize: '12px' }}>
                              Dibatalkan
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

// ==========================================
// 3. RATING & ULASAN PRIBADI KAPSTER (STRICTLY OWN ONLY)
// ==========================================
export function KapsterReviewsView() {
  const { profile, liveBarber, myReviews, avgRating, loading } = useKapsterPersonalData()

  const [filterRating, setFilterRating] = useState<'all' | '5' | '4' | 'low'>('all')
  const [search, setSearch] = useState('')

  const filteredReviews = useMemo(() => {
    return myReviews.filter((r) => {
      if (filterRating === '5' && r.rating !== 5) return false
      if (filterRating === '4' && r.rating !== 4) return false
      if (filterRating === 'low' && r.rating > 3) return false

      const q = search.trim().toLowerCase()
      if (q) {
        const matchName = r.customer_name.toLowerCase().includes(q)
        const matchComment = r.comment ? r.comment.toLowerCase().includes(q) : false
        const matchCode = r.booking_code?.toLowerCase().includes(q) || false
        if (!matchName && !matchComment && !matchCode) return false
      }
      return true
    })
  }, [myReviews, filterRating, search])

  if (!profile || profile.role !== 'kapster' || !profile.barber_id) return null

  const barberName = liveBarber?.name || profile.full_name
  const star5Count = myReviews.filter((r) => r.rating === 5).length
  const star4Count = myReviews.filter((r) => r.rating === 4).length
  const satisfactionRate =
    myReviews.length > 0
      ? Math.round(((star5Count + star4Count) / myReviews.length) * 100)
      : 100

  const formatDate = (isoString: string) => {
    try {
      return new Date(isoString).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    } catch {
      return isoString
    }
  }

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">PRIVATE BARBER RATING &amp; FEEDBACK</span>
          <h1>Rating &amp; Ulasan Pribadi ({barberName})</h1>
          <p>
            Hanya menampilkan rating dan ulasan pelanggan untuk layanan Anda sendiri. Rating kapster lain bersifat privat dan tidak ditampilkan.
          </p>
        </div>
      </header>

      <section className="barber-summary" style={{ marginBottom: '20px' }}>
        <div className="barber-summary-card">
          <span>RATING SAYA</span>
          <strong style={{ fontSize: '24px', color: '#b88b43' }}>
            {myReviews.length > 0 ? `⭐ ${avgRating}` : '—'}{' '}
            {myReviews.length > 0 && (
              <small style={{ fontSize: '13px', color: '#777', fontWeight: 400 }}>
                / 5.0
              </small>
            )}
          </strong>
        </div>

        <div className="barber-summary-card">
          <span>TOTAL ULASAN SAYA</span>
          <strong>{loading ? '...' : myReviews.length}</strong>
        </div>

        <div className="barber-summary-card">
          <span>KEPUASAN (4-5★)</span>
          <strong style={{ fontSize: '22px', color: '#2e7d32' }}>
            {myReviews.length > 0 ? `${satisfactionRate}%` : '—'}
          </strong>
        </div>

        <div className="barber-summary-card">
          <span>BINTANG 5 SEMPURNA</span>
          <strong>{star5Count} ulasan</strong>
        </div>
      </section>

      <section className="barber-content-card" style={{ marginBottom: '20px' }}>
        <div className="barber-content-header" style={{ marginBottom: '14px' }}>
          <div>
            <span className="barber-eyebrow">RATING BREAKDOWN</span>
            <h2>Distribusi Penilaian Saya</h2>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {[5, 4, 3, 2, 1].map((star) => {
            const count = myReviews.filter((r) => r.rating === star).length
            const pct = myReviews.length > 0 ? Math.round((count / myReviews.length) * 100) : 0
            return (
              <div
                key={star}
                style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px' }}
              >
                <span style={{ width: '56px', fontWeight: 700, color: '#b88b43' }}>
                  {star} ★
                </span>
                <div
                  style={{
                    flex: 1,
                    height: '8px',
                    background: '#efeae2',
                    borderRadius: '999px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: '#b88b43',
                      borderRadius: '999px',
                    }}
                  />
                </div>
                <span style={{ width: '75px', textAlign: 'right', color: '#666', fontSize: '12px' }}>
                  {count} ({pct}%)
                </span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="barber-content-card">
        <div className="barber-content-header">
          <div>
            <span className="barber-eyebrow">MY CUSTOMER REVIEWS</span>
            <h2>Ulasan Pelanggan untuk Saya</h2>
          </div>

          <input
            className="barber-search"
            type="search"
            placeholder="Cari nama pelanggan atau komentar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="barber-tabs" style={{ marginBottom: '20px' }}>
          <button
            type="button"
            className={`barber-tab ${filterRating === 'all' ? 'active' : ''}`}
            onClick={() => setFilterRating('all')}
          >
            Semua Ulasan
            <span>{myReviews.length}</span>
          </button>
          <button
            type="button"
            className={`barber-tab ${filterRating === '5' ? 'active' : ''}`}
            onClick={() => setFilterRating('5')}
          >
            5 Bintang ★★★★★
            <span>{star5Count}</span>
          </button>
          <button
            type="button"
            className={`barber-tab ${filterRating === '4' ? 'active' : ''}`}
            onClick={() => setFilterRating('4')}
          >
            4 Bintang ★★★★
            <span>{star4Count}</span>
          </button>
          <button
            type="button"
            className={`barber-tab ${filterRating === 'low' ? 'active' : ''}`}
            onClick={() => setFilterRating('low')}
          >
            1 - 3 Bintang
            <span>{myReviews.filter((r) => r.rating <= 3).length}</span>
          </button>
        </div>

        {loading ? (
          <div className="barber-empty">Memuat ulasan...</div>
        ) : filteredReviews.length === 0 ? (
          <div className="barber-empty">
            {myReviews.length === 0
              ? 'Belum ada ulasan pelanggan untuk Anda.'
              : 'Tidak ada ulasan yang sesuai dengan filter.'}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))',
              gap: '16px',
            }}
          >
            {filteredReviews.map((r) => (
              <div
                key={r.id}
                style={{
                  padding: '20px',
                  background: '#fff',
                  borderRadius: '8px',
                  border: '1px solid #e5dfd5',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      marginBottom: '8px',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '15px', color: '#262626' }}>
                        {r.customer_name}
                      </strong>
                      {r.booking_code && (
                        <small style={{ display: 'block', color: '#888', fontSize: '11px' }}>
                          Kode: {r.booking_code}
                        </small>
                      )}
                    </div>

                    <span
                      style={{
                        color: '#b88b43',
                        fontSize: '14px',
                        letterSpacing: '2px',
                      }}
                    >
                      {'★'.repeat(r.rating)}
                      <span style={{ color: '#ddd' }}>{'★'.repeat(5 - r.rating)}</span>
                    </span>
                  </div>

                  <p
                    style={{
                      color: r.comment ? '#444' : '#888',
                      fontSize: '13px',
                      lineHeight: '1.6',
                      margin: '12px 0 16px',
                      fontStyle: 'italic',
                    }}
                  >
                    {r.comment
                      ? `"${r.comment}"`
                      : '(Rating bintang tanpa ulasan tertulis)'}
                  </p>
                </div>

                <div
                  style={{
                    paddingTop: '12px',
                    borderTop: '1px solid #f0eeea',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '11px',
                    color: '#888',
                  }}
                >
                  <span>{r.service_name}</span>
                  <span>{formatDate(r.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

// ==========================================
// 4. LAPORAN HARIAN & RIWAYAT KAPSTER
// ==========================================
export function KapsterReportsView() {
  const { profile, liveBarber, myBookings, services, loading } = useKapsterPersonalData()

  const [reportMode, setReportMode] = useState<'daily' | 'history'>('daily')
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateKey())

  const scopedBookings = useMemo(() => {
    const base =
      reportMode === 'daily'
        ? myBookings.filter((b) => toLocalDateKey(b.starts_at) === selectedDate)
        : myBookings
    return [...base].sort(
      (a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime()
    )
  }, [myBookings, reportMode, selectedDate])

  if (!profile || profile.role !== 'kapster' || !profile.barber_id) return null

  const todayKey = getTodayDateKey()
  const barberName = liveBarber?.name || profile.full_name
  const completedList = scopedBookings.filter((b) => b.status === 'completed')
  const activeList = scopedBookings.filter(
    (b) => b.status === 'pending' || b.status === 'confirmed'
  )

  const totalRevenue = completedList.reduce((acc, b) => {
    return acc + getBookingServiceSummary(b, services).totalPrice
  }, 0)

  const formattedSelectedDate = formatReadableDateLabel(selectedDate)

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">DAILY REPORT &amp; HISTORY · {barberName.toUpperCase()}</span>
          <h1>Laporan Harian &amp; Riwayat Layanan</h1>
          <p>
            Pantau rekap jumlah pelanggan harian, estimasi pendapatan layanan, dan seluruh riwayat potongan Anda.
          </p>
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div className="barber-tabs" style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 'none' }}>
          <button
            type="button"
            className={`barber-tab ${reportMode === 'daily' ? 'active' : ''}`}
            onClick={() => setReportMode('daily')}
          >
            Laporan Harian
          </button>
          <button
            type="button"
            className={`barber-tab ${reportMode === 'history' ? 'active' : ''}`}
            onClick={() => setReportMode('history')}
          >
            Semua Riwayat
            <span>{myBookings.length}</span>
          </button>
        </div>

        {reportMode === 'daily' && (
          <div className="barber-date-toolbar">
            <label
              htmlFor="kapster-report-date"
              style={{ fontSize: '12px', fontWeight: 650, color: '#5b5247' }}
            >
              Tanggal Laporan:
            </label>
            <input
              id="kapster-report-date"
              type="date"
              className="barber-date-input"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value)
              }}
            />
            {selectedDate !== todayKey && (
              <button
                type="button"
                className="barber-edit-button"
                style={{ padding: '6px 10px', fontSize: '11px' }}
                onClick={() => setSelectedDate(todayKey)}
              >
                Hari Ini
              </button>
            )}
          </div>
        )}
      </div>

      <section className="barber-summary">
        <div className="barber-summary-card">
          <span>{reportMode === 'daily' ? 'TOTAL PELANGGAN TANGGAL INI' : 'TOTAL SELURUH BOOKING'}</span>
          <strong>{loading ? '...' : scopedBookings.length}</strong>
        </div>

        <div className="barber-summary-card">
          <span>LAYANAN SELESAI</span>
          <strong style={{ color: '#2e7d32' }}>{loading ? '...' : completedList.length}</strong>
        </div>

        <div className="barber-summary-card">
          <span>MASIH BERJALAN / PENDING</span>
          <strong style={{ color: '#b88b43' }}>{loading ? '...' : activeList.length}</strong>
        </div>

        <div className="barber-summary-card">
          <span>ESTIMASI PENDAPATAN SELESAI</span>
          <strong style={{ color: '#2e7d32', fontSize: '24px' }}>
            Rp {totalRevenue.toLocaleString('id-ID')}
          </strong>
        </div>
      </section>

      <section className="barber-content-card">
        <div className="barber-content-header">
          <div>
            <span className="barber-eyebrow">
              {reportMode === 'daily' ? formattedSelectedDate.toUpperCase() : 'ALL TIME HISTORY'}
            </span>
            <h2>
              {reportMode === 'daily'
                ? 'Rincian Aktivitas Harian'
                : 'Riwayat Layanan Keseluruhan'}
            </h2>
          </div>
          {reportMode === 'daily' && (
            <span className="barber-branch-tag">
              {selectedDate === todayKey ? 'HARI INI' : selectedDate}
            </span>
          )}
        </div>

        {loading ? (
          <div className="barber-empty">Memuat laporan...</div>
        ) : scopedBookings.length === 0 ? (
          <div className="barber-empty">
            {reportMode === 'daily'
              ? `Tidak ada catatan layanan pada ${formattedSelectedDate}.`
              : 'Belum ada riwayat booking tercatat.'}
          </div>
        ) : (
          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>KODE</th>
                  <th>WAKTU</th>
                  <th>PELANGGAN</th>
                  <th>LAYANAN</th>
                  <th>TARIF</th>
                  <th>STATUS</th>
                  <th>RATING</th>
                </tr>
              </thead>
              <tbody>
                {scopedBookings.map((b) => {
                  const srvSummary = getBookingServiceSummary(b, services)
                  return (
                    <tr key={b.id}>
                      <td><strong>{b.booking_code}</strong></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatBookingTime(b.starts_at)}</td>
                      <td>
                        <strong>{b.customer_name}</strong>
                        <small style={{ display: 'block', color: '#777' }}>
                          {b.customer_phone}
                        </small>
                      </td>
                      <td>{srvSummary.namesLabel}</td>
                      <td>
                        <strong>Rp {srvSummary.totalPrice.toLocaleString('id-ID')}</strong>
                      </td>
                      <td>
                        <span className={`booking-status ${b.status}`}>
                          {b.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {b.has_reviewed && b.review_rating ? (
                          <span style={{ color: '#b88b43', fontWeight: 700 }}>
                            ★ {b.review_rating}
                          </span>
                        ) : (
                          <span style={{ color: '#999', fontSize: '12px' }}>—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
