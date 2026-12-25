// ==========================================
// ADMIN & OWNER VIEWS (TERHUBUNG KE SUPABASE)
// (Booking, Layanan, Ulasan, Chat Pelanggan, Chat Owner, Peringkat Kapster)
// ==========================================

import { useState, useMemo, useEffect, useCallback, type FormEvent } from 'react'
import { supabase } from '../../supabase'
import {
  computeBarberRankings,
  getBookingServiceSummary,
  supabaseDb,
  type BarberRankingStat,
  type CustomerChatThread,
  type DbBarber,
  type DbBooking,
  type DbBranch,
  type DbChatMessage,
  type DbReview,
  type DbService,
} from '../../services/supabaseDb'
import { useAdminAuth } from './AdminAuth'
import { useNotifications } from '../common/NotificationProvider'
import './BarberManagement.css'

// ==========================================
// 1. BOOKING VIEW (ADMIN CABANG KELOLA; OWNER PANTAU READ-ONLY)
// ==========================================
export function AdminBookingsView() {
  const { profile } = useAdminAuth()
  const { showAlert, showConfirm, showToast } = useNotifications()
  const isOwner = profile?.role === 'owner'
  const branchFilter = isOwner ? null : profile?.branch_id || null

  const [bookings, setBookings] = useState<DbBooking[]>([])
  const [barbers, setBarbers] = useState<DbBarber[]>([])
  const [services, setServices] = useState<DbService[]>([])
  const [branches, setBranches] = useState<DbBranch[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null)

  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const loadBookingsData = useCallback(async () => {
    try {
      const [bookingRows, barberRows, serviceRows, branchRows] = await Promise.all([
        supabaseDb.getBookings(branchFilter),
        supabaseDb.getBarbers(),
        supabaseDb.getServices(),
        supabaseDb.getBranches(),
      ])
      setBookings(bookingRows)
      setBarbers(barberRows)
      setServices(serviceRows)
      setBranches(branchRows)
    } catch (err) {
      console.error('Failed to load bookings view:', err)
    } finally {
      setLoading(false)
    }
  }, [branchFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBookingsData()
    }, 0)

    const channel = supabase
      .channel(`admin-bookings-sync-${branchFilter || 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void loadBookingsData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'branches' }, () => {
        void loadBookingsData()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [branchFilter, loadBookingsData])

  const currentBranchStatus = useMemo(() => {
    if (isOwner || !profile?.branch_id) return null
    return branches.find((br) => br.id === profile.branch_id) || null
  }, [branches, isOwner, profile])

  const handleUpdateStatus = async (
    bookingId: string,
    nextStatus: DbBooking['status']
  ) => {
    if (isOwner) return
    setUpdatingBookingId(bookingId)
    try {
      await supabaseDb.updateBookingStatus(bookingId, nextStatus)
      await loadBookingsData()
      showToast({
        title: 'Status Booking Diperbarui',
        message:
          nextStatus === 'confirmed'
            ? 'Booking berhasil dikonfirmasi.'
            : nextStatus === 'completed'
            ? 'Booking berhasil ditandai selesai.'
            : 'Status booking diperbarui.',
        type: 'success',
      })
    } catch (err) {
      await showAlert({
        title: 'Gagal Memperbarui Status',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat memperbarui status booking.',
        type: 'error',
      })
    } finally {
      setUpdatingBookingId(null)
    }
  }

  const handleCancelBooking = async (booking: DbBooking) => {
    if (isOwner) return
    const confirmed = await showConfirm({
      title: `Batalkan Booking ${booking.booking_code}?`,
      message: `Batalkan reservasi atas nama ${booking.customer_name}?\n\nSlot waktu akan dibebaskan kembali.`,
      confirmLabel: 'Ya, Batalkan',
      cancelLabel: 'Kembali',
      danger: true,
    })
    if (!confirmed) return

    setUpdatingBookingId(booking.id)
    try {
      await supabaseDb.updateBookingStatus(booking.id, 'cancelled')
      await loadBookingsData()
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
    } finally {
      setUpdatingBookingId(null)
    }
  }

  const formatBookingTime = (isoString: string) => {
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

  const filtered = bookings.filter((b) => {
    const statusMatch = filterStatus === 'all' ? true : b.status === filterStatus
    if (!statusMatch) return false
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    const barberName = barbers.find((br) => br.id === b.barber_id)?.name.toLowerCase() || ''
    return (
      b.booking_code.toLowerCase().includes(q) ||
      b.customer_name.toLowerCase().includes(q) ||
      b.customer_phone.toLowerCase().includes(q) ||
      barberName.includes(q)
    )
  })

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">
            {isOwner ? 'RESERVATION SYSTEM · MONITORING' : 'RESERVATION SYSTEM · BRANCH MANAGEMENT'}
          </span>
          <h1>{isOwner ? 'Daftar Booking & Riwayat Selesai' : 'Manajemen Booking & Riwayat Selesai'}</h1>
          <p>
            {isOwner
              ? 'Pantau daftar reservasi pelanggan dan riwayat layanan selesai di seluruh cabang. Pengelolaan status dilakukan oleh Admin Cabang atau Kapster.'
              : 'Kelola status reservasi cabang Anda (Konfirmasi, Selesai, atau Batal) serta pantau riwayat layanan yang sudah selesai.'}
          </p>
        </div>
      </header>

      {currentBranchStatus && currentBranchStatus.booking_enabled === false && (
        <div className="barber-alert barber-alert-error" style={{ marginBottom: '16px' }}>
          <strong>Booking Cabang Sedang Dinonaktifkan:</strong>{' '}
          {currentBranchStatus.closed_reason || 'Cabang tutup sementara.'} (Atur kembali melalui halaman Dashboard).
        </div>
      )}

      {isOwner && (
        <div
          className="barber-alert"
          style={{
            background: '#faf6ee',
            border: '1px solid #e6d6bc',
            color: '#705121',
            marginBottom: '16px',
          }}
        >
          <strong>Mode Pantau (Read-Only):</strong> Owner hanya memantau daftar reservasi. Konfirmasi, penyelesaian, atau pembatalan status dilakukan oleh Admin Cabang atau Kapster yang bersangkutan.
        </div>
      )}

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
          {['all', 'pending', 'confirmed', 'completed'].map((status) => (
            <button
              key={status}
              type="button"
              className={`barber-tab ${filterStatus === status ? 'active' : ''}`}
              onClick={() => setFilterStatus(status)}
            >
              {status === 'completed' ? 'RIWAYAT SELESAI' : status.toUpperCase()}
              <span>
                {
                  bookings.filter((b) =>
                    status === 'all' ? true : b.status === status
                  ).length
                }
              </span>
            </button>
          ))}
        </div>

        <input
          className="barber-search"
          type="search"
          placeholder="Cari nama, nomor HP, kode, atau kapster..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <section className="barber-content-card">
        {loading ? (
          <div className="barber-empty">Memuat data booking...</div>
        ) : filtered.length === 0 ? (
          <div className="barber-empty">Belum ada data booking untuk filter ini.</div>
        ) : (
          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>KODE</th>
                  <th>PELANGGAN</th>
                  <th>WHATSAPP</th>
                  <th>KAPSTER</th>
                  <th>LAYANAN</th>
                  <th>CABANG</th>
                  <th>WAKTU BOOKING</th>
                  <th>STATUS</th>
                  <th>{isOwner ? 'PENGELOLA STATUS' : 'AKSI'}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => {
                  const barberName =
                    barbers.find((br) => br.id === b.barber_id)?.name || b.barber_id
                  const srvSummary = getBookingServiceSummary(b, services)
                  const serviceLabel = `${srvSummary.namesLabel} (Rp ${srvSummary.totalPrice.toLocaleString('id-ID')})`

                  return (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.booking_code}</strong>
                      </td>
                      <td>
                        <div>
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
                        </div>
                      </td>
                      <td>{b.customer_phone}</td>
                      <td>
                        <span
                          style={{
                            fontWeight: 700,
                            color: '#b88b43',
                            background: '#faf6ee',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            border: '1px solid #ebdcc5',
                            display: 'inline-block',
                          }}
                        >
                          {barberName}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: '13px', color: '#444' }}>
                          {serviceLabel}
                        </span>
                      </td>
                      <td>
                        <span className="barber-branch-tag">
                          {b.branch_id.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatBookingTime(b.starts_at)}
                      </td>
                      <td>
                        <span className={`booking-status ${b.status}`}>
                          {b.status.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {isOwner ? (
                          <span
                            style={{
                              fontSize: '12px',
                              color: b.status === 'completed' ? '#2e7d32' : '#777',
                              fontWeight: 600,
                            }}
                          >
                            {b.status === 'completed'
                              ? 'Selesai ✓'
                              : b.status === 'cancelled'
                              ? 'Dibatalkan'
                              : `Dikelola Admin / ${barberName}`}
                          </span>
                        ) : (
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            {b.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  className="barber-primary-button"
                                  disabled={updatingBookingId === b.id}
                                  onClick={() => void handleUpdateStatus(b.id, 'confirmed')}
                                  style={{ padding: '6px 12px', fontSize: '11px' }}
                                >
                                  Konfirmasi
                                </button>
                                <button
                                  type="button"
                                  className="barber-delete-button"
                                  disabled={updatingBookingId === b.id}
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
                                disabled={updatingBookingId === b.id}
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

// ==========================================
// 2. SERVICES MANAGEMENT VIEW (OWNER ONLY CRUD)
// ==========================================
export function AdminServicesView() {
  const { profile } = useAdminAuth()
  const { showConfirm, showToast } = useNotifications()
  const isOwner = profile?.role === 'owner'

  const [services, setServices] = useState<DbService[]>([])
  const [loading, setLoading] = useState(true)

  const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active')
  const [search, setSearch] = useState('')
  const [updatingServiceId, setUpdatingServiceId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingService, setEditingService] = useState<DbService | null>(null)
  const [form, setForm] = useState({
    name: '',
    description: '',
    time: 30,
    price: 40000,
  })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const refreshServices = useCallback(async () => {
    try {
      const list = await supabaseDb.getServices()
      setServices(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data layanan.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshServices()
    }, 0)

    const channel = supabase
      .channel('admin-services-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, () => {
        void refreshServices()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [refreshServices])

  const activeServices = useMemo(
    () => services.filter((s) => !s.is_archived),
    [services]
  )

  const archivedServices = useMemo(
    () => services.filter((s) => s.is_archived),
    [services]
  )

  const currentList = activeTab === 'active' ? activeServices : archivedServices

  const filteredServices = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return currentList
    return currentList.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    )
  }, [currentList, search])

  const formatArchivedDate = (isoString: string | null) => {
    if (!isoString) return '-'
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

  const openAddModal = () => {
    setEditingService(null)
    setForm({
      name: '',
      description: '',
      time: 30,
      price: 40000,
    })
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  const openEditModal = (service: DbService) => {
    setEditingService(service)
    setForm({
      name: service.name,
      description: service.description,
      time: service.time,
      price: service.price,
    })
    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditingService(null)
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isOwner) return

    setError('')
    setSuccess('')
    setSaving(true)

    try {
      if (!form.name.trim()) {
        throw new Error('Nama layanan wajib diisi.')
      }

      const numTime = Number(form.time)
      const numPrice = Number(form.price)

      if (isNaN(numTime) || numTime < 15) {
        throw new Error('Durasi layanan minimal 15 menit.')
      }

      if (isNaN(numPrice) || numPrice < 0) {
        throw new Error('Tarif harga layanan tidak valid.')
      }

      if (editingService) {
        await supabaseDb.updateService(editingService.id, {
          name: form.name,
          description: form.description,
          time: numTime,
          price: numPrice,
        })
        const msg = `Layanan "${form.name}" berhasil diperbarui.`
        setSuccess(msg)
        showToast({ title: 'Layanan Diperbarui', message: msg, type: 'success' })
      } else {
        await supabaseDb.addService({
          name: form.name,
          description: form.description,
          time: numTime,
          price: numPrice,
        })
        const msg = `Layanan "${form.name}" berhasil ditambahkan ke katalog.`
        setSuccess(msg)
        showToast({ title: 'Layanan Ditambahkan', message: msg, type: 'success' })
      }

      setModalOpen(false)
      setEditingService(null)
      await refreshServices()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan data layanan.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (service: DbService) => {
    if (!isOwner || service.is_archived) return

    const action = service.is_active ? 'menonaktifkan' : 'mengaktifkan'
    const confirmed = await showConfirm({
      title: `${service.is_active ? 'Nonaktifkan' : 'Aktifkan'} Layanan?`,
      message: `Apakah Anda yakin ingin ${action} layanan "${service.name}"?`,
      confirmLabel: service.is_active ? 'Nonaktifkan' : 'Aktifkan',
      danger: service.is_active,
    })
    if (!confirmed) return

    setUpdatingServiceId(service.id)
    try {
      const nextStatus = await supabaseDb.toggleServiceStatus(
        service.id,
        service.is_active
      )
      const msg = `Layanan "${service.name}" berhasil ${
        nextStatus ? 'diaktifkan' : 'dinonaktifkan'
      }.`
      setSuccess(msg)
      showToast({
        title: 'Status Layanan Diperbarui',
        message: msg,
        type: 'success',
      })
      await refreshServices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status layanan.')
    } finally {
      setUpdatingServiceId(null)
    }
  }

  const handleArchive = async (service: DbService) => {
    if (!isOwner) {
      setError('Hanya Owner yang dapat mengarsipkan layanan.')
      return
    }
    if (service.is_archived) return

    const confirmed = await showConfirm({
      title: `Arsipkan Layanan "${service.name}"?`,
      message:
        'Layanan akan dipindahkan ke tab Arsip, dinonaktifkan dari pilihan booking pelanggan, ' +
        'dan tidak muncul di katalog kasir. Riwayat booking masa lalu tetap aman dipertahankan.',
      confirmLabel: 'Arsipkan',
      danger: true,
    })
    if (!confirmed) return

    setError('')
    setSuccess('')
    setUpdatingServiceId(service.id)

    try {
      await supabaseDb.archiveService(service.id)
      const msg = `Layanan "${service.name}" berhasil diarsipkan.`
      setSuccess(msg)
      showToast({ title: 'Layanan Diarsipkan', message: msg, type: 'info' })
      setActiveTab('active')
      await refreshServices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengarsipkan layanan.')
    } finally {
      setUpdatingServiceId(null)
    }
  }

  const handleRestore = async (service: DbService) => {
    if (!isOwner) {
      setError('Hanya Owner yang dapat memulihkan layanan.')
      return
    }
    if (!service.is_archived) return

    const confirmed = await showConfirm({
      title: `Pulihkan Layanan "${service.name}"?`,
      message: 'Layanan akan kembali aktif di katalog dan dapat dipilih pelanggan.',
      confirmLabel: 'Pulihkan',
    })
    if (!confirmed) return

    setError('')
    setSuccess('')
    setUpdatingServiceId(service.id)

    try {
      await supabaseDb.restoreService(service.id)
      const msg = `Layanan "${service.name}" berhasil dipulihkan ke katalog aktif.`
      setSuccess(msg)
      showToast({ title: 'Layanan Dipulihkan', message: msg, type: 'success' })
      setActiveTab('active')
      await refreshServices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan layanan.')
    } finally {
      setUpdatingServiceId(null)
    }
  }

  const handleDeletePermanently = async (service: DbService) => {
    if (!isOwner) {
      setError('Hanya Owner yang dapat menghapus layanan secara permanen.')
      return
    }
    if (!service.is_archived) {
      setError('Arsipkan layanan terlebih dahulu sebelum menghapus permanen.')
      return
    }

    const confirmed = await showConfirm({
      title: 'Hapus Layanan Permanen?',
      message:
        `Apakah Anda yakin ingin menghapus layanan "${service.name}" secara permanen?\n\n` +
        'Tindakan ini akan menghapus data dari sistem secara total dan tidak dapat dibatalkan.',
      confirmLabel: 'Hapus Permanen',
      danger: true,
    })
    if (!confirmed) return

    setError('')
    setSuccess('')
    setUpdatingServiceId(service.id)

    try {
      await supabaseDb.deleteServicePermanently(service.id)
      const msg = `Layanan "${service.name}" berhasil dihapus secara permanen.`
      setSuccess(msg)
      showToast({ title: 'Layanan Dihapus', message: msg, type: 'warning' })
      await refreshServices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus layanan.')
    } finally {
      setUpdatingServiceId(null)
    }
  }

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">
            {isOwner ? 'OWNER PORTAL · MASTER PRICING' : 'CATALOG & PRICING'}
          </span>
          <h1>Daftar Layanan &amp; Harga</h1>
          <p>
            {isOwner
              ? 'Kelola paket treatment, durasi pengerjaan, patokan tarif harga, serta siklus arsip layanan.'
              : 'Katalog referensi paket treatment dan patokan tarif resmi Cahaya Barber.'}
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            className="barber-primary-button"
            onClick={openAddModal}
          >
            + Tambah Layanan
          </button>
        )}
      </header>

      {!isOwner && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '14px 18px',
            background: '#fff',
            border: '1px solid #e5dfd5',
            borderRadius: '8px',
            marginBottom: '20px',
            fontSize: '13px',
            color: '#706050',
          }}
        >
          <span style={{ fontSize: '18px', color: '#b88b43' }}>ⓘ</span>
          <span>
            <strong>Mode Referensi Kasir:</strong> Penetapan katalog paket
            layanan, durasi pengerjaan, dan tarif harga dikelola terpusat oleh{' '}
            <strong>Owner</strong>.
          </span>
        </div>
      )}

      <section className="barber-summary" style={{ marginBottom: '20px' }}>
        <div className="barber-summary-card">
          <span>TOTAL LAYANAN AKTIF</span>
          <strong>{loading ? '...' : activeServices.length}</strong>
        </div>

        <div className="barber-summary-card">
          <span>LAYANAN TERSEDIA</span>
          <strong>{loading ? '...' : activeServices.filter((s) => s.is_active).length}</strong>
        </div>

        <div className="barber-summary-card">
          <span>TARIF TERMURAH - TERTINGGI</span>
          <strong style={{ fontSize: '18px', color: '#b88b43' }}>
            {activeServices.length > 0
              ? `Rp ${Math.min(...activeServices.map((s) => s.price)).toLocaleString('id-ID')} – Rp ${Math.max(...activeServices.map((s) => s.price)).toLocaleString('id-ID')}`
              : 'Rp 0'}
          </strong>
        </div>

        {isOwner && (
          <div className="barber-summary-card barber-summary-archived">
            <span>LAYANAN DIARSIPKAN</span>
            <strong>{archivedServices.length}</strong>
          </div>
        )}
      </section>

      {error && (
        <div className="barber-alert barber-alert-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="barber-alert barber-alert-success" role="status">
          {success}
        </div>
      )}

      <section className="barber-content-card">
        <div className="barber-content-header">
          <div>
            <span className="barber-eyebrow">CATALOG &amp; PRICING</span>
            <h2>Daftar Paket Layanan</h2>
          </div>

          <input
            className="barber-search"
            type="search"
            placeholder="Cari nama atau deskripsi layanan..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="barber-tabs">
          <button
            type="button"
            className={`barber-tab ${activeTab === 'active' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('active')
              setSearch('')
              setError('')
              setSuccess('')
            }}
          >
            Layanan Aktif
            <span>{activeServices.length}</span>
          </button>

          {isOwner && (
            <button
              type="button"
              className={`barber-tab ${activeTab === 'archived' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('archived')
                setSearch('')
                setError('')
                setSuccess('')
              }}
            >
              Arsip Layanan
              <span>{archivedServices.length}</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="barber-empty">Memuat daftar layanan...</div>
        ) : filteredServices.length === 0 ? (
          <div className="barber-empty">
            {search
              ? 'Layanan tidak ditemukan.'
              : activeTab === 'archived'
              ? 'Belum ada layanan yang diarsipkan.'
              : 'Belum ada data layanan.'}
          </div>
        ) : (
          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>LAYANAN</th>
                  <th>DESKRIPSI</th>
                  <th>DURASI</th>
                  <th>TARIF HARGA</th>
                  {activeTab === 'active' ? <th>STATUS</th> : <th>TANGGAL ARSIP</th>}
                  {isOwner && <th>AKSI</th>}
                </tr>
              </thead>
              <tbody>
                {filteredServices.map((s) => {
                  const isUpdating = updatingServiceId === s.id
                  return (
                    <tr
                      key={s.id}
                      className={s.is_archived ? 'barber-row-archived' : undefined}
                    >
                      <td>
                        <strong>{s.name}</strong>
                      </td>
                      <td style={{ color: '#666', maxWidth: '320px' }}>
                        {s.description}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>± {s.time} Menit</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <strong style={{ color: '#b88b43' }}>
                          {s.description.toLowerCase().includes('mulai harga') ? 'Mulai ' : ''}
                          Rp {s.price.toLocaleString('id-ID')}
                        </strong>
                      </td>
                      {activeTab === 'active' ? (
                        <td>
                          <span
                            className={
                              s.is_active
                                ? 'barber-status active'
                                : 'barber-status inactive'
                            }
                          >
                            {s.is_active ? 'Tersedia' : 'Nonaktif'}
                          </span>
                        </td>
                      ) : (
                        <td>
                          <span className="barber-archive-date">
                            {formatArchivedDate(s.archived_at)}
                          </span>
                        </td>
                      )}
                      {isOwner && (
                        <td>
                          <div className="barber-action-group">
                            {activeTab === 'active' ? (
                              <>
                                <button
                                  type="button"
                                  className="barber-edit-button"
                                  onClick={() => openEditModal(s)}
                                  disabled={isUpdating}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className={
                                    s.is_active
                                      ? 'barber-profile-disable'
                                      : 'barber-profile-enable'
                                  }
                                  onClick={() => void handleToggleStatus(s)}
                                  disabled={isUpdating}
                                >
                                  {isUpdating
                                    ? 'Memproses...'
                                    : s.is_active
                                    ? 'Nonaktifkan'
                                    : 'Aktifkan'}
                                </button>
                                <button
                                  type="button"
                                  className="barber-archive-button"
                                  onClick={() => void handleArchive(s)}
                                  disabled={isUpdating}
                                >
                                  Arsipkan
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="barber-restore-button"
                                  onClick={() => void handleRestore(s)}
                                  disabled={isUpdating}
                                >
                                  {isUpdating ? 'Memproses...' : 'Pulihkan'}
                                </button>
                                <button
                                  type="button"
                                  className="barber-delete-button"
                                  onClick={() => void handleDeletePermanently(s)}
                                  disabled={isUpdating}
                                >
                                  {isUpdating ? 'Memproses...' : 'Hapus Permanen'}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && isOwner && (
        <div className="barber-modal-overlay">
          <div className="barber-modal">
            <div className="barber-modal-header">
              <div>
                <span className="barber-eyebrow">MASTER PRICING</span>
                <h2>{editingService ? 'Edit Layanan' : 'Tambah Layanan Baru'}</h2>
              </div>
              <button
                type="button"
                className="barber-modal-close"
                onClick={closeModal}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)}>
              <label>Nama Layanan *</label>
              <input
                type="text"
                placeholder="Contoh: Royal Beard Treatment"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />

              <label>Deskripsi Layanan *</label>
              <textarea
                placeholder="Deskripsi singkat mengenai perawatan dan produk yang digunakan"
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                required
              />

              <div className="barber-modal-grid-2">
                <div>
                  <label>Durasi (Menit) *</label>
                  <input
                    type="number"
                    min={15}
                    step={5}
                    placeholder="30"
                    value={form.time}
                    onChange={(e) =>
                      setForm({ ...form, time: Number(e.target.value) })
                    }
                    required
                  />
                </div>

                <div>
                  <label>Tarif Harga (Rp) *</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    placeholder="40000"
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: Number(e.target.value) })
                    }
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="barber-alert barber-alert-error">{error}</div>
              )}

              <div className="barber-modal-actions">
                <button
                  type="button"
                  className="barber-secondary-button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Batal
                </button>
                <button type="submit" className="barber-primary-button" disabled={saving}>
                  {saving
                    ? 'Menyimpan...'
                    : editingService
                    ? 'Simpan Perubahan'
                    : 'Tambah Layanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// ==========================================
// 3. REVIEWS VIEW (ROLE-AWARE: ADMIN VS OWNER)
// ==========================================
export function AdminReviewsView() {
  const { profile } = useAdminAuth()
  const isOwner = profile?.role === 'owner'
  const userBranchId = isOwner ? null : profile?.branch_id || null

  const [reviews, setReviews] = useState<DbReview[]>([])
  const [loading, setLoading] = useState(true)
  const [ratingTarget, setRatingTarget] = useState<'shop' | 'barber'>('shop')
  const [filterRating, setFilterRating] = useState<'all' | '5' | '4' | 'low'>('all')
  const [search, setSearch] = useState('')

  const loadReviews = useCallback(async () => {
    try {
      const list = await supabaseDb.getReviews(userBranchId)
      setReviews(list)
    } catch (err) {
      console.error('Failed to load reviews:', err)
    } finally {
      setLoading(false)
    }
  }, [userBranchId])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadReviews()
    }, 0)

    const channel = supabase
      .channel(`admin-reviews-sync-${userBranchId || 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
        void loadReviews()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [userBranchId, loadReviews])

  const getShopRating = (r: DbReview) => r.shop_rating ?? r.rating

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      const targetScore = ratingTarget === 'shop' ? getShopRating(r) : r.rating
      if (filterRating === '5' && targetScore !== 5) return false
      if (filterRating === '4' && targetScore !== 4) return false
      if (filterRating === 'low' && targetScore > 3) return false

      const q = search.trim().toLowerCase()
      if (q) {
        const matchName = r.customer_name.toLowerCase().includes(q)
        const matchComment = r.comment
          ? r.comment.toLowerCase().includes(q)
          : false
        const matchShopComment = r.shop_comment
          ? r.shop_comment.toLowerCase().includes(q)
          : false
        const matchBarber = r.barber_name.toLowerCase().includes(q)
        const matchCode = r.booking_code?.toLowerCase().includes(q)
        if (!matchName && !matchComment && !matchShopComment && !matchBarber && !matchCode) return false
      }

      return true
    })
  }, [reviews, ratingTarget, filterRating, search])

  const totalReviews = reviews.length
  const averageShopRating = useMemo(() => {
    if (reviews.length === 0) return '0.0'
    const sum = reviews.reduce((acc, r) => acc + (r.shop_rating ?? r.rating), 0)
    return (sum / reviews.length).toFixed(1)
  }, [reviews])

  const averageBarberRating = useMemo(() => {
    if (reviews.length === 0) return '0.0'
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0)
    return (sum / reviews.length).toFixed(1)
  }, [reviews])

  const shopStar5Count = reviews.filter((r) => (r.shop_rating ?? r.rating) === 5).length
  const star5Count = reviews.filter((r) =>
    (ratingTarget === 'shop' ? r.shop_rating ?? r.rating : r.rating) === 5
  ).length
  const star4Count = reviews.filter((r) =>
    (ratingTarget === 'shop' ? r.shop_rating ?? r.rating : r.rating) === 4
  ).length
  const lowStarCount = reviews.filter((r) =>
    (ratingTarget === 'shop' ? r.shop_rating ?? r.rating : r.rating) <= 3
  ).length
  const shopSatisfactionRate =
    reviews.length > 0
      ? Math.round(
          (reviews.filter((r) => (r.shop_rating ?? r.rating) >= 4).length /
            reviews.length) *
            100
        )
      : 100

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString)
      return d.toLocaleDateString('id-ID', {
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
          <span className="barber-eyebrow">
            {isOwner
              ? 'CUSTOMER SATISFACTION · ALL BRANCHES'
              : 'CUSTOMER FEEDBACK · CABANG ' +
                (profile?.branch_id?.toUpperCase() || '')}
          </span>
          <h1>Ulasan &amp; Kepuasan Pelanggan</h1>
          <p>
            {isOwner
              ? 'Pantau feedback pelanggan dan performa kepuasan kapster di seluruh cabang Cahaya Barber.'
              : 'Feedback asli dari pelanggan yang telah menyelesaikan reservasi di cabang Anda.'}
          </p>
        </div>
      </header>

      <section className="barber-summary" style={{ marginBottom: '20px' }}>
        <div className="barber-summary-card">
          <span>RATING TOKO / CABANG</span>
          <strong style={{ fontSize: '24px', color: '#b88b43' }}>
            🏪 {averageShopRating}{' '}
            <small
              style={{ fontSize: '13px', color: '#777', fontWeight: 400 }}
            >
              / 5.0
            </small>
          </strong>
          <small style={{ color: '#888', marginTop: '4px', fontSize: '11px' }}>
            Kepuasan toko (4-5★): {shopSatisfactionRate}%
          </small>
        </div>

        <div className="barber-summary-card">
          <span>RATING RATA-RATA KAPSTER</span>
          <strong style={{ fontSize: '24px', color: '#9a7037' }}>
            ✂ {averageBarberRating}{' '}
            <small
              style={{ fontSize: '13px', color: '#777', fontWeight: 400 }}
            >
              / 5.0
            </small>
          </strong>
          <small style={{ color: '#888', marginTop: '4px', fontSize: '11px' }}>
            Penilaian layanan cukur kapster
          </small>
        </div>

        <div className="barber-summary-card">
          <span>TOTAL ULASAN</span>
          <strong>{loading ? '...' : totalReviews}</strong>
          <small style={{ color: '#888', marginTop: '4px', fontSize: '11px' }}>
            Testimoni pelanggan terverifikasi
          </small>
        </div>

        <div className="barber-summary-card">
          <span>BINTANG 5 TOKO</span>
          <strong style={{ color: '#2e7d32' }}>{shopStar5Count} ulasan</strong>
          <small style={{ color: '#888', marginTop: '4px', fontSize: '11px' }}>
            Penilaian sempurna untuk cabang
          </small>
        </div>
      </section>

      <section className="barber-content-card">
        <div className="barber-content-header">
          <div>
            <span className="barber-eyebrow">VERIFIED REVIEWS</span>
            <h2>Daftar Testimoni (Kapster &amp; Toko Terpisah)</h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <select
              className="barber-assign-select"
              style={{ minWidth: '170px', maxWidth: '220px', padding: '10px 12px', fontSize: '12px' }}
              value={ratingTarget}
              onChange={(e) => setRatingTarget(e.target.value as 'shop' | 'barber')}
            >
              <option value="shop">Filter via Rating Toko</option>
              <option value="barber">Filter via Rating Kapster</option>
            </select>
            <input
              className="barber-search"
              type="search"
              placeholder="Cari pelanggan, kapster, atau komentar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="barber-tabs" style={{ marginBottom: '20px' }}>
          <button
            type="button"
            className={`barber-tab ${filterRating === 'all' ? 'active' : ''}`}
            onClick={() => setFilterRating('all')}
          >
            Semua Ulasan
            <span>{reviews.length}</span>
          </button>
          <button
            type="button"
            className={`barber-tab ${filterRating === '5' ? 'active' : ''}`}
            onClick={() => setFilterRating('5')}
          >
            5 Bintang ({ratingTarget === 'shop' ? 'Toko' : 'Kapster'})
            <span>{star5Count}</span>
          </button>
          <button
            type="button"
            className={`barber-tab ${filterRating === '4' ? 'active' : ''}`}
            onClick={() => setFilterRating('4')}
          >
            4 Bintang ({ratingTarget === 'shop' ? 'Toko' : 'Kapster'})
            <span>{star4Count}</span>
          </button>
          <button
            type="button"
            className={`barber-tab ${filterRating === 'low' ? 'active' : ''}`}
            onClick={() => setFilterRating('low')}
          >
            1 - 3 Bintang ({ratingTarget === 'shop' ? 'Toko' : 'Kapster'})
            <span>{lowStarCount}</span>
          </button>
        </div>

        {loading ? (
          <div className="barber-empty">Memuat ulasan pelanggan...</div>
        ) : filteredReviews.length === 0 ? (
          <div className="barber-empty">
            {search
              ? 'Tidak ada ulasan yang sesuai dengan pencarian.'
              : 'Belum ada ulasan untuk kategori ini.'}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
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
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <strong style={{ fontSize: '15px', color: '#262626' }}>
                          {r.customer_name}
                        </strong>
                        <span
                          style={{
                            fontSize: '10px',
                            padding: '2px 7px',
                            borderRadius: '12px',
                            background: '#e8f4eb',
                            color: '#2e7d32',
                            fontWeight: 700,
                          }}
                        >
                          ✓ Terverifikasi
                        </span>
                      </div>
                      {r.booking_code && (
                        <small style={{ color: '#888', fontSize: '11px' }}>
                          Kode: {r.booking_code}
                        </small>
                      )}
                    </div>

                    <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-end' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#8f6224',
                          background: '#faf5ec',
                          border: '1px solid #ead9ba',
                          padding: '2px 7px',
                          borderRadius: '4px',
                        }}
                      >
                        ✂ Kapster: ★ {r.rating}/5
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#2e7d32',
                          background: '#eff9f1',
                          border: '1px solid #c9e5cf',
                          padding: '2px 7px',
                          borderRadius: '4px',
                        }}
                      >
                        🏪 Toko: ★ {getShopRating(r)}/5
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', margin: '10px 0 16px' }}>
                    <div
                      style={{
                        padding: '9px 12px',
                        borderRadius: '6px',
                        background: '#faf7f2',
                        border: '1px solid #eee5d6',
                      }}
                    >
                      <small style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#8f6224', marginBottom: '3px' }}>
                        KETERANGAN KAPSTER ({r.barber_name})
                      </small>
                      <p
                        style={{
                          color: r.comment ? '#333' : '#888',
                          fontSize: '12.5px',
                          lineHeight: '1.5',
                          margin: 0,
                          fontStyle: 'italic',
                        }}
                      >
                        {r.comment ? `"${r.comment}"` : '(Tanpa keterangan kapster)'}
                      </p>
                    </div>

                    <div
                      style={{
                        padding: '9px 12px',
                        borderRadius: '6px',
                        background: '#f5faf6',
                        border: '1px solid #dceee0',
                      }}
                    >
                      <small style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: '#2e7d32', marginBottom: '3px' }}>
                        CATATAN TOKO (CABANG {r.branch_id.toUpperCase()})
                      </small>
                      <p
                        style={{
                          color: r.shop_comment ? '#333' : '#888',
                          fontSize: '12.5px',
                          lineHeight: '1.5',
                          margin: 0,
                          fontStyle: 'italic',
                        }}
                      >
                        {r.shop_comment ? `"${r.shop_comment}"` : '(Tanpa catatan cabang)'}
                      </p>
                    </div>
                  </div>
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
                  <div>
                    <span>
                      Kapster: <strong>{r.barber_name}</strong>
                    </span>
                    <span style={{ margin: '0 6px' }}>·</span>
                    <span>{r.service_name}</span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span
                      className="barber-branch-tag"
                      style={{ fontSize: '10px', padding: '3px 6px' }}
                    >
                      {r.branch_id.toUpperCase()}
                    </span>
                    <span>{formatDate(r.created_at)}</span>
                  </div>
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
// 4. CHAT PELANGGAN CABANG (PRIVAT PER PELANGGAN)
// ==========================================
export function AdminCustomerChatsView() {
  const { profile } = useAdminAuth()
  const isOwner = profile?.role === 'owner'

  const [branches, setBranches] = useState<DbBranch[]>([])
  const [selectedBranch, setSelectedBranch] = useState<string>(
    isOwner ? 'manislor' : profile?.branch_id || 'manislor'
  )
  const [allThreads, setAllThreads] = useState<CustomerChatThread[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('')
  const [messages, setMessages] = useState<DbChatMessage[]>([])
  const [searchCustomer, setSearchCustomer] = useState('')
  const [inputMessage, setInputMessage] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const list = await supabaseDb.getBranches()
        if (active) setBranches(list)
      } catch (err) {
        console.error('Failed to load branches:', err)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const loadThreads = useCallback(async () => {
    try {
      const list = await supabaseDb.getCustomerChatThreads(selectedBranch)
      setAllThreads(list)
    } catch (err) {
      console.error('Failed to load customer chat threads:', err)
    }
  }, [selectedBranch])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadThreads()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadThreads])

  const threads = useMemo(() => {
    const q = searchCustomer.trim().toLowerCase()
    if (!q) return allThreads
    return allThreads.filter(
      (t) =>
        t.customer_name.toLowerCase().includes(q) ||
        t.customer_phone.toLowerCase().includes(q)
    )
  }, [allThreads, searchCustomer])

  const activeThread = useMemo(() => {
    if (threads.length === 0) return null
    return (
      threads.find((t) => t.customer_id === selectedCustomerId) || threads[0]
    )
  }, [threads, selectedCustomerId])

  const loadMessages = useCallback(async () => {
    if (!activeThread) {
      setMessages([])
      return
    }
    try {
      const msgs = await supabaseDb.getCustomerPrivateMessages(
        selectedBranch,
        activeThread.customer_id
      )
      setMessages(msgs)
      await supabaseDb.markCustomerBranchChatRead(
        selectedBranch,
        activeThread.customer_id,
        isOwner ? 'owner' : 'admin'
      )
    } catch (err) {
      console.error('Failed to load private chat messages:', err)
    }
  }, [selectedBranch, activeThread, isOwner])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMessages()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadMessages])

  useEffect(() => {
    const channel = supabase
      .channel(`admin-customer-chats-${selectedBranch}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages',
          filter: `branch_id=eq.${selectedBranch}`,
        },
        () => {
          void loadThreads()
          void loadMessages()
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [selectedBranch, loadThreads, loadMessages])

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault()
    if (!inputMessage.trim() || !profile || !activeThread || sending) return

    setSending(true)
    try {
      await supabaseDb.sendChatMessage({
        channel_type: 'customer_branch',
        branch_id: selectedBranch,
        customer_id: activeThread.customer_id,
        sender_type: isOwner ? 'owner' : 'admin',
        sender_id: profile.id,
        sender_name: isOwner
          ? `${profile.full_name} (Owner)`
          : `Admin Cabang ${selectedBranch.toUpperCase()}`,
        message: inputMessage.trim(),
      })

      setInputMessage('')
      await Promise.all([loadMessages(), loadThreads()])
    } catch (err) {
      console.error('Failed to send reply:', err)
    } finally {
      setSending(false)
    }
  }

  const formatChatTime = (iso: string | null) => {
    if (!iso) return ''
    try {
      const d = new Date(iso)
      const hours = String(d.getHours()).padStart(2, '0')
      const mins = String(d.getMinutes()).padStart(2, '0')
      return `${hours}:${mins}`
    } catch {
      return ''
    }
  }

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">PRIVATE CUSTOMER IN-APP CHAT</span>
          <h1>Chat Pelanggan Cabang {selectedBranch.toUpperCase()}</h1>
          <p>
            Komunikasi 1-on-1 secara privat dengan masing-masing pelanggan di Cabang{' '}
            <strong>{selectedBranch.toUpperCase()}</strong> secara realtime.
          </p>
        </div>
      </header>

      {isOwner && (
        <div className="barber-tabs" style={{ marginBottom: '20px' }}>
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`barber-tab ${selectedBranch === b.id ? 'active' : ''}`}
              onClick={() => {
                setSelectedBranch(b.id)
                setSelectedCustomerId('')
              }}
            >
              Cabang {b.name}
            </button>
          ))}
        </div>
      )}

      <section className="barber-content-card admin-chat-split">
        <aside className="admin-chat-sidebar">
          <div style={{ padding: '14px', borderBottom: '1px solid #e5e0d8' }}>
            <strong
              style={{
                display: 'block',
                fontSize: '13px',
                color: '#1a1614',
                marginBottom: '8px',
              }}
            >
              Pelanggan Cabang {selectedBranch.toUpperCase()} ({threads.length})
            </strong>
            <input
              type="search"
              placeholder="Cari nama atau no. HP..."
              value={searchCustomer}
              onChange={(e) => setSearchCustomer(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px',
                border: '1px solid #d5cfc5',
                borderRadius: '6px',
                fontSize: '12px',
                outline: 'none',
                boxSizing: 'border-box',
                background: '#fff',
              }}
            />
          </div>

          <div style={{ flex: 1, overflowY: 'auto' }}>
            {threads.length === 0 ? (
              <div
                style={{
                  padding: '28px 16px',
                  textAlign: 'center',
                  color: '#888',
                  fontSize: '12px',
                }}
              >
                Belum ada pelanggan yang terhubung ke cabang ini.
              </div>
            ) : (
              threads.map((t) => {
                const isSelected = activeThread?.customer_id === t.customer_id
                return (
                  <button
                    key={t.customer_id}
                    type="button"
                    onClick={() => setSelectedCustomerId(t.customer_id)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '12px 14px',
                      border: 'none',
                      borderBottom: '1px solid #efeae2',
                      background: isSelected ? '#fff' : 'transparent',
                      borderLeft: isSelected
                        ? '4px solid #b88b43'
                        : '4px solid transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      gap: '10px',
                      alignItems: 'flex-start',
                    }}
                  >
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        background: isSelected ? '#241a13' : '#e5ded2',
                        color: isSelected ? '#c9a66b' : '#4a3f35',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '13px',
                        flexShrink: 0,
                      }}
                    >
                      {t.customer_name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <strong
                          style={{
                            fontSize: '13px',
                            color: '#1a1614',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {t.customer_name}
                        </strong>
                        <span style={{ fontSize: '10px', color: '#888', flexShrink: 0 }}>
                          {formatChatTime(t.last_message_at)}
                        </span>
                      </div>
                      <small
                        style={{
                          display: 'block',
                          fontSize: '11px',
                          color: '#b88b43',
                          marginTop: '1px',
                        }}
                      >
                        {t.customer_phone}
                      </small>
                      <small
                        style={{
                          display: 'block',
                          fontSize: '11px',
                          color: '#777',
                          marginTop: '3px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {t.last_message}
                      </small>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        <div className="admin-chat-panel">
          {activeThread ? (
            <>
              <div
                style={{
                  padding: '14px 20px',
                  borderBottom: '1px solid #e5e0d8',
                  background: '#faf8f5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <strong style={{ fontSize: '15px', color: '#1a1614' }}>
                    {activeThread.customer_name}
                  </strong>
                  <small style={{ display: 'block', color: '#666', marginTop: '2px' }}>
                    No. HP/WA: <strong>{activeThread.customer_phone}</strong> · Chat Privat Cabang {selectedBranch.toUpperCase()}
                  </small>
                </div>
                <span className="barber-branch-tag">
                  {selectedBranch.toUpperCase()}
                </span>
              </div>

              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  background: '#fcfbf9',
                }}
              >
                {messages.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      margin: 'auto',
                      color: '#999',
                      fontSize: '13px',
                    }}
                  >
                    Belum ada pesan dengan {activeThread.customer_name}.
                    <br />
                    Kirim pesan untuk menyapa pelanggan ini.
                  </div>
                ) : (
                  messages.map((m) => {
                    const isAdminMsg =
                      m.sender_type === 'admin' || m.sender_type === 'owner'
                    return (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: isAdminMsg ? 'flex-end' : 'flex-start',
                          maxWidth: '75%',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isAdminMsg ? 'flex-end' : 'flex-start',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '11px',
                            color: '#777',
                            marginBottom: '3px',
                          }}
                        >
                          {m.sender_name} · {formatChatTime(m.created_at)}
                        </span>
                        <div
                          style={{
                            padding: '10px 14px',
                            borderRadius: isAdminMsg
                              ? '12px 12px 2px 12px'
                              : '12px 12px 12px 2px',
                            background: isAdminMsg ? '#241a13' : '#fff',
                            color: isAdminMsg ? '#f5eee5' : '#1c1510',
                            border: isAdminMsg ? 'none' : '1px solid #e5e0d8',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                            fontSize: '13px',
                            lineHeight: 1.5,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {m.message}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <form
                onSubmit={(e) => void handleSendMessage(e)}
                style={{
                  display: 'flex',
                  padding: '14px',
                  borderTop: '1px solid #e5e0d8',
                  background: '#faf8f5',
                  gap: '10px',
                }}
              >
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder={`Balas chat ke ${activeThread.customer_name}...`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '10px 14px',
                    border: '1px solid #d5cfc5',
                    borderRadius: '6px',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  className="barber-primary-button"
                  disabled={!inputMessage.trim() || sending}
                  style={{ padding: '0 20px', height: '40px', fontSize: '13px' }}
                >
                  {sending ? 'Mengirim...' : 'Kirim Balasan'}
                </button>
              </form>
            </>
          ) : (
            <div
              style={{
                margin: 'auto',
                color: '#888',
                fontSize: '13px',
                textAlign: 'center',
              }}
            >
              Pilih salah satu pelanggan di panel kiri untuk memulai chat.
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

// ==========================================
// 5. CHAT ADMIN CABANG <-> OWNER
// ==========================================
export function AdminOwnerChatView() {
  const { profile } = useAdminAuth()
  const isOwner = profile?.role === 'owner'

  const [branches, setBranches] = useState<DbBranch[]>([])
  const [selectedBranch, setSelectedBranch] = useState<string>(
    isOwner ? 'manislor' : profile?.branch_id || 'manislor'
  )
  const [messages, setMessages] = useState<DbChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const list = await supabaseDb.getBranches()
        if (active) setBranches(list)
      } catch (err) {
        console.error('Failed to load branches:', err)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const loadMessages = useCallback(async () => {
    try {
      const list = await supabaseDb.getChatMessages('admin_owner', selectedBranch)
      setMessages(list)
      await supabaseDb.markAdminOwnerChatRead(
        selectedBranch,
        isOwner ? 'owner' : 'admin'
      )
    } catch (err) {
      console.error('Failed to load admin-owner chat:', err)
    }
  }, [selectedBranch, isOwner])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMessages()
    }, 0)

    const channel = supabase
      .channel(`admin-owner-chat-${selectedBranch}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages',
          filter: `branch_id=eq.${selectedBranch}`,
        },
        () => {
          void loadMessages()
        }
      )
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [selectedBranch, loadMessages])

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault()
    if (!inputMessage.trim() || !profile || sending) return

    setSending(true)
    try {
      await supabaseDb.sendChatMessage({
        channel_type: 'admin_owner',
        branch_id: selectedBranch,
        sender_type: isOwner ? 'owner' : 'admin',
        sender_id: profile.id,
        sender_name: isOwner
          ? `${profile.full_name} (Owner)`
          : `${profile.full_name} (Admin ${selectedBranch.toUpperCase()})`,
        message: inputMessage.trim(),
      })

      setInputMessage('')
      await loadMessages()
    } catch (err) {
      console.error('Failed to send message:', err)
    } finally {
      setSending(false)
    }
  }

  const formatChatTime = (iso: string) => {
    try {
      const d = new Date(iso)
      const hours = String(d.getHours()).padStart(2, '0')
      const mins = String(d.getMinutes()).padStart(2, '0')
      return `${hours}:${mins}`
    } catch {
      return ''
    }
  }

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">INTERNAL OPERATIONAL CHAT</span>
          <h1>{isOwner ? 'Chat Koordinasi Admin Cabang' : 'Chat Langsung ke Owner'}</h1>
          <p>
            {isOwner
              ? 'Pantau laporan operasional dan beri instruksi langsung ke masing-masing admin cabang.'
              : 'Saluran resmi komunikasi, kendala alat, dan permintaan stok langsung kepada Owner.'}
          </p>
        </div>
      </header>

      {isOwner && (
        <div className="barber-tabs" style={{ marginBottom: '20px' }}>
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`barber-tab ${selectedBranch === b.id ? 'active' : ''}`}
              onClick={() => setSelectedBranch(b.id)}
            >
              Admin Cabang {b.name}
            </button>
          ))}
        </div>
      )}

      <section className="barber-content-card admin-owner-chat-card">
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #e5e0d8',
            background: '#faf8f5',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <strong style={{ fontSize: '15px', color: '#1a1614' }}>
              {isOwner
                ? `Kanal Percakapan dengan Admin Cabang ${selectedBranch.toUpperCase()}`
                : 'Percakapan Langsung dengan Owner'}
            </strong>
            <small style={{ display: 'block', color: '#888', marginTop: '2px' }}>
              Pesan hanya dapat diakses oleh admin cabang terkait dan owner.
            </small>
          </div>
          <span className="barber-branch-tag">{selectedBranch.toUpperCase()}</span>
        </div>

        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            background: '#fcfbf9',
          }}
        >
          {messages.length === 0 ? (
            <div style={{ textAlign: 'center', margin: 'auto', color: '#999', fontSize: '13px' }}>
              Belum ada pesan koordinasi. Mulai percakapan sekarang.
            </div>
          ) : (
            messages.map((m) => {
              const isMe =
                (isOwner && m.sender_type === 'owner') ||
                (!isOwner && m.sender_type === 'admin')
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '75%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMe ? 'flex-end' : 'flex-start',
                  }}
                >
                  <span style={{ fontSize: '11px', color: '#777', marginBottom: '3px' }}>
                    {m.sender_name} · {formatChatTime(m.created_at)}
                  </span>
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: isMe ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                      background: isMe ? '#241a13' : '#fff',
                      color: isMe ? '#f5eee5' : '#1c1510',
                      border: isMe ? 'none' : '1px solid #e5e0d8',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                      fontSize: '13px',
                      lineHeight: 1.5,
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {m.message}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <form
          onSubmit={(e) => void handleSendMessage(e)}
          style={{
            display: 'flex',
            padding: '14px',
            borderTop: '1px solid #e5e0d8',
            background: '#faf8f5',
            gap: '10px',
          }}
        >
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            placeholder={
              isOwner
                ? `Ketik instruksi atau balasan untuk Admin ${selectedBranch.toUpperCase()}...`
                : 'Ketik pesan atau laporan operasional kepada Owner...'
            }
            style={{
              flex: 1,
              minWidth: 0,
              padding: '10px 14px',
              border: '1px solid #d5cfc5',
              borderRadius: '6px',
              fontSize: '13px',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            className="barber-primary-button"
            disabled={!inputMessage.trim() || sending}
            style={{ padding: '0 20px', height: '40px', fontSize: '13px' }}
          >
            {sending ? 'Mengirim...' : 'Kirim Pesan'}
          </button>
        </form>
      </section>
    </div>
  )
}

// ==========================================
// 6. PERANGKINGAN & PERFORMA KAPSTER (LEADERBOARD)
// ==========================================
export function AdminBarberRankingsView() {
  const { profile } = useAdminAuth()
  const isOwner = profile?.role === 'owner'

  const [branches, setBranches] = useState<DbBranch[]>([])
  const [barbers, setBarbers] = useState<DbBarber[]>([])
  const [bookings, setBookings] = useState<DbBooking[]>([])
  const [services, setServices] = useState<DbService[]>([])
  const [reviews, setReviews] = useState<DbReview[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>(
    isOwner ? 'all' : profile?.branch_id || 'all'
  )

  const loadRankingsData = useCallback(async () => {
    const branchParam = selectedBranchFilter === 'all' ? null : selectedBranchFilter
    try {
      const [branchRows, barberRows, bookingRows, serviceRows, reviewRows] =
        await Promise.all([
          supabaseDb.getBranches(),
          supabaseDb.getBarbers(),
          supabaseDb.getBookings(branchParam),
          supabaseDb.getServices(),
          supabaseDb.getReviews(branchParam),
        ])
      setBranches(branchRows)
      setBarbers(barberRows)
      setBookings(bookingRows)
      setServices(serviceRows)
      setReviews(reviewRows)
    } catch (err) {
      console.error('Failed to load barber rankings:', err)
    } finally {
      setLoading(false)
    }
  }, [selectedBranchFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRankingsData()
    }, 0)

    const channel = supabase
      .channel(`admin-rankings-sync-${selectedBranchFilter}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void loadRankingsData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
        void loadRankingsData()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [selectedBranchFilter, loadRankingsData])

  const rankings: BarberRankingStat[] = useMemo(() => {
    const branch = selectedBranchFilter === 'all' ? null : selectedBranchFilter
    return computeBarberRankings(
      barbers,
      bookings,
      services,
      reviews,
      branches,
      branch
    )
  }, [barbers, bookings, services, reviews, branches, selectedBranchFilter])

  const completedHistory = useMemo(() => {
    return bookings
      .filter((b) => b.status === 'completed')
      .sort(
        (a, b) =>
          new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime()
      )
  }, [bookings])

  const formatCompletedTime = (isoString: string) => {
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

  const totalCompletedSum = useMemo(() => {
    return rankings.reduce((acc, r) => acc + r.total_completed, 0)
  }, [rankings])

  const totalRevenueSum = useMemo(() => {
    return rankings.reduce((acc, r) => acc + r.total_revenue, 0)
  }, [rankings])

  const topBarber = rankings.find((r) => r.rank === 1)

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">BARBER PERFORMANCE &amp; RANKING</span>
          <h1>Papan Peringkat Kapster Terfavorit</h1>
          <p>
            {isOwner
              ? 'Transparansi performa kapster di seluruh cabang berdasarkan jumlah booking selesai dan kepuasan pelanggan.'
              : `Peringkat dan performa kapster yang bertugas di Cabang ${profile?.branch_id?.toUpperCase()}.`}
          </p>
        </div>
      </header>

      {isOwner && (
        <div className="barber-tabs" style={{ marginBottom: '20px' }}>
          <button
            type="button"
            className={`barber-tab ${selectedBranchFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedBranchFilter('all')}
          >
            Semua Cabang
          </button>
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`barber-tab ${selectedBranchFilter === b.id ? 'active' : ''}`}
              onClick={() => setSelectedBranchFilter(b.id)}
            >
              Cabang {b.name}
            </button>
          ))}
        </div>
      )}

      <section className="barber-summary" style={{ marginBottom: '24px' }}>
        <div className="barber-summary-card">
          <span>KAPSTER TERATAS (JUARA 1)</span>
          <strong style={{ color: topBarber ? '#b88b43' : '#999', fontSize: '20px' }}>
            {topBarber ? `🥇 ${topBarber.barber_name}` : '-'}
          </strong>
          <small style={{ color: '#888', marginTop: '4px' }}>
            {topBarber
              ? `${topBarber.total_completed} Reservasi Selesai (${topBarber.branch_name})`
              : 'Belum ada booking selesai atau ulasan pelanggan'}
          </small>
        </div>

        <div className="barber-summary-card">
          <span>TOTAL RESERVASI SELESAI</span>
          <strong>{loading ? '...' : totalCompletedSum}</strong>
          <small style={{ color: '#888', marginTop: '4px' }}>Layanan tuntas berhasil dilayani</small>
        </div>

        <div className="barber-summary-card">
          <span>TOTAL OMZET TERCATAT</span>
          <strong style={{ color: '#2e7d32', fontSize: '20px' }}>
            Rp {totalRevenueSum.toLocaleString('id-ID')}
          </strong>
          <small style={{ color: '#888', marginTop: '4px' }}>Akumulasi omzet kapster terpilih</small>
        </div>
      </section>

      <section className="barber-content-card">
        <div className="barber-content-header">
          <div>
            <span className="barber-eyebrow">LEADERBOARD DIRECTORY</span>
            <h2>Urutan Kapster Paling Banyak Dipilih</h2>
          </div>
        </div>

        <div className="barber-table-wrapper">
          <table className="barber-table">
            <thead>
              <tr>
                <th style={{ width: '80px' }}>PERINGKAT</th>
                <th>NAMA KAPSTER</th>
                <th>CABANG</th>
                <th>BOOKING SELESAI</th>
                <th>ESTIMASI OMZET</th>
                <th>RATING KAPSTER</th>
                <th>STATUS POPULARITAS</th>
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
                const rankText =
                  r.rank === 0
                    ? '-'
                    : r.rank === 1
                    ? '🥇 #1'
                    : r.rank === 2
                    ? '🥈 #2'
                    : r.rank === 3
                    ? '🥉 #3'
                    : `#${r.rank}`

                return (
                  <tr key={r.barber_id}>
                    <td>
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: '15px',
                          color: badgeColor,
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          background: r.rank === 0 ? '#f8f9fa' : '#faf7f2',
                        }}
                      >
                        {rankText}
                      </span>
                    </td>
                    <td>
                      <div className="barber-identity">
                        <div>
                          <strong>{r.barber_name}</strong>
                          <small>Kapster Cahaya Barber</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="barber-branch-tag">
                        {r.branch_name.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <strong style={{ color: '#2e7d32', fontSize: '15px' }}>
                        {r.total_completed} Layanan
                      </strong>
                    </td>
                    <td>
                      <span style={{ fontWeight: 650, color: '#333' }}>
                        Rp {r.total_revenue.toLocaleString('id-ID')}
                      </span>
                    </td>
                    <td>
                      {r.review_count > 0 ? (
                        <span style={{ color: '#eab308', fontWeight: 700 }}>
                          ★ {r.avg_rating}
                        </span>
                      ) : (
                        <span style={{ color: '#999', fontWeight: 600 }}>Belum ada rating</span>
                      )}{' '}
                      <small style={{ color: '#888' }}>({r.review_count} ulasan)</small>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: '20px',
                          background:
                            r.rank === 0
                              ? '#f8fafc'
                              : r.rank === 1
                              ? '#fef3c7'
                              : '#f1f5f9',
                          color:
                            r.rank === 0
                              ? '#64748b'
                              : r.rank === 1
                              ? '#92400e'
                              : '#475569',
                          border:
                            r.rank === 0
                              ? '1px solid #e2e8f0'
                              : r.rank === 1
                              ? '1px solid #fde68a'
                              : '1px solid #cbd5e1',
                        }}
                      >
                        {r.rank === 0
                          ? 'Belum Ada Data'
                          : r.rank === 1
                          ? '🔥 Paling Favorit'
                          : r.rank <= 3
                          ? '★ Top Kapster'
                          : 'Aktif'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="barber-content-card" style={{ marginTop: '24px' }}>
        <div className="barber-content-header">
          <div>
            <span className="barber-eyebrow">COMPLETED BOOKING HISTORY</span>
            <h2>Riwayat Data Booking yang Sudah Selesai</h2>
            <p style={{ color: '#666', fontSize: '13px', margin: '4px 0 0' }}>
              Daftar lengkap pelanggan, nomor WhatsApp, layanan, dan kapster pilihan sebagai dasar perhitungan peringkat di atas.
            </p>
          </div>
          <span className="barber-branch-tag">
            {completedHistory.length} SELESAI
          </span>
        </div>

        {completedHistory.length === 0 ? (
          <div className="barber-empty">
            Belum ada riwayat booking selesai untuk cabang ini.
          </div>
        ) : (
          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>KODE BOOKING</th>
                  <th>NAMA PELANGGAN</th>
                  <th>NO. WHATSAPP</th>
                  <th>KAPSTER DIPILIH</th>
                  <th>LAYANAN &amp; TARIF</th>
                  <th>CABANG</th>
                  <th>WAKTU LAYANAN</th>
                </tr>
              </thead>
              <tbody>
                {completedHistory.map((bk) => {
                  const barberName =
                    barbers.find((br) => br.id === bk.barber_id)?.name || bk.barber_id
                  const srvSummary = getBookingServiceSummary(bk, services)
                  const branchName =
                    branches.find((br) => br.id === bk.branch_id)?.name || bk.branch_id

                  return (
                    <tr key={bk.id}>
                      <td>
                        <strong>{bk.booking_code}</strong>
                      </td>
                      <td>
                        <div>
                          <strong>{bk.customer_name}</strong>
                          {bk.customer_note && (
                            <small
                              style={{
                                display: 'block',
                                color: '#666',
                                fontStyle: 'italic',
                                marginTop: '2px',
                              }}
                            >
                              &ldquo;{bk.customer_note}&rdquo;
                            </small>
                          )}
                        </div>
                      </td>
                      <td>{bk.customer_phone}</td>
                      <td>
                        <span
                          style={{
                            fontWeight: 700,
                            color: '#b88b43',
                            background: '#faf6ee',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            border: '1px solid #ebdcc5',
                            display: 'inline-block',
                          }}
                        >
                          {barberName}
                        </span>
                      </td>
                      <td>
                        <div>
                          <strong>{srvSummary.namesLabel}</strong>
                          <small style={{ display: 'block', color: '#2e7d32' }}>
                            Rp {srvSummary.totalPrice.toLocaleString('id-ID')}
                          </small>
                        </div>
                      </td>
                      <td>
                        <span className="barber-branch-tag">
                          {branchName.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {formatCompletedTime(bk.starts_at)}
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
