// ==========================================
// BARBER MANAGEMENT (TERHUBUNG KE SUPABASE, KHUSUS OWNER CRUD)
// ==========================================

import type { FormEvent } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAdminAuth } from './AdminAuth'
import { useNotifications } from '../common/NotificationProvider'
import { supabase } from '../../supabase'
import {
  supabaseDb,
  type DbBarber,
  type DbBranch,
} from '../../services/supabaseDb'
import './BarberManagement.css'

type Barber = DbBarber
type Branch = DbBranch

type BarberForm = {
  name: string
  branch_id: string
  phone: string
  description: string
}

type BarberTab = 'active' | 'archived'

const emptyForm: BarberForm = {
  name: '',
  branch_id: '',
  phone: '',
  description: '',
}

export default function BarberManagement() {
  const { profile } = useAdminAuth()
  const { showConfirm, showToast } = useNotifications()
  const isOwner = profile?.role === 'owner'

  const [barbers, setBarbers] = useState<Barber[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<BarberTab>('active')

  const [saving, setSaving] = useState(false)
  const [updatingBarberId, setUpdatingBarberId] = useState<string | null>(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingBarber, setEditingBarber] = useState<Barber | null>(null)
  const [form, setForm] = useState<BarberForm>(emptyForm)

  const refreshData = useCallback(async () => {
    try {
      const [barberRows, branchRows] = await Promise.all([
        supabaseDb.getBarbers(),
        supabaseDb.getBranches(),
      ])
      setBarbers(barberRows)
      setBranches(branchRows)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat data kapster.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshData()
    }, 0)

    const channel = supabase
      .channel('barber-management-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'barbers' }, () => {
        void refreshData()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [refreshData])

  const roleScopedBarbers = useMemo(() => {
    if (isOwner || !profile?.branch_id) return barbers
    return barbers.filter((barber) => barber.branch_id === profile.branch_id)
  }, [barbers, isOwner, profile])

  const activeBarbers = useMemo(
    () => roleScopedBarbers.filter((barber) => !barber.is_archived),
    [roleScopedBarbers]
  )

  const archivedBarbers = useMemo(
    () => roleScopedBarbers.filter((barber) => barber.is_archived),
    [roleScopedBarbers]
  )

  const activeCount = useMemo(() => {
    return activeBarbers.filter((barber) => barber.is_active).length
  }, [activeBarbers])

  const archivedCount = archivedBarbers.length

  const filteredBarbers = useMemo(() => {
    const source =
      activeTab === 'archived'
        ? archivedBarbers
        : activeBarbers

    const keyword = search.toLowerCase().trim()

    return source.filter((barber) =>
      barber.name.toLowerCase().includes(keyword)
    )
  }, [activeTab, activeBarbers, archivedBarbers, search])

  const openAddModal = () => {
    if (!isOwner) return
    setEditingBarber(null)
    setForm({
      ...emptyForm,
      branch_id: branches[0]?.id ?? 'manislor',
    })

    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  const openEditModal = (barber: Barber) => {
    if (!isOwner || barber.is_archived) return

    setEditingBarber(barber)
    setForm({
      name: barber.name,
      branch_id: barber.branch_id,
      phone: barber.phone ?? '',
      description: barber.description ?? '',
    })

    setError('')
    setSuccess('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return

    setModalOpen(false)
    setEditingBarber(null)
    setForm(emptyForm)
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!profile || !isOwner) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      if (!form.name.trim()) {
        throw new Error('Nama kapster wajib diisi.')
      }

      if (editingBarber) {
        await supabaseDb.updateBarber(editingBarber.id, {
          name: form.name,
          branch_id: form.branch_id || editingBarber.branch_id,
          phone: form.phone,
          photo_url: null,
          description: form.description,
        })
        const msg = 'Profil kapster berhasil diperbarui.'
        setSuccess(msg)
        showToast({ title: 'Kapster Diperbarui', message: msg, type: 'success' })
      } else {
        const targetBranch = form.branch_id
        if (!targetBranch) {
          throw new Error('Pilih cabang penempatan kapster.')
        }

        await supabaseDb.addBarber({
          name: form.name,
          branch_id: targetBranch,
          phone: form.phone,
          photo_url: null,
          description: form.description,
        })
        const msg = 'Kapster berhasil ditambahkan.'
        setSuccess(msg)
        showToast({ title: 'Kapster Ditambahkan', message: msg, type: 'success' })
      }

      setModalOpen(false)
      setEditingBarber(null)
      setForm(emptyForm)

      await refreshData()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan data kapster.'
      )
    } finally {
      setSaving(false)
    }
  }

  const toggleBarberStatus = async (barber: Barber) => {
    if (!isOwner) {
      setError('Hanya Owner yang dapat mengubah status profil kapster.')
      return
    }

    if (barber.is_archived) return

    const nextStatus = !barber.is_active
    const action = nextStatus ? 'mengaktifkan' : 'menonaktifkan'

    const confirmed = await showConfirm({
      title: `${nextStatus ? 'Aktifkan' : 'Nonaktifkan'} Kapster?`,
      message: `Apakah kamu yakin ingin ${action} profil ${barber.name}?`,
      confirmLabel: nextStatus ? 'Aktifkan' : 'Nonaktifkan',
      danger: !nextStatus,
    })
    if (!confirmed) return

    setError('')
    setSuccess('')
    setUpdatingBarberId(barber.id)

    try {
      const updated = await supabaseDb.toggleBarberStatus(barber.id, barber.is_active)
      const msg = updated
        ? `Profil ${barber.name} berhasil diaktifkan kembali.`
        : `Profil ${barber.name} berhasil dinonaktifkan.`
      setSuccess(msg)
      showToast({ title: 'Status Kapster Diperbarui', message: msg, type: 'success' })
      await refreshData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status kapster.')
    } finally {
      setUpdatingBarberId(null)
    }
  }

  const archiveBarber = async (barber: Barber) => {
    if (!isOwner) {
      setError('Hanya Owner yang dapat mengarsipkan kapster.')
      return
    }

    if (barber.is_archived) return

    const confirmed = await showConfirm({
      title: `Arsipkan Kapster ${barber.name}?`,
      message:
        'Profil akan dinonaktifkan dan tidak digunakan untuk operasional baru. ' +
        'Riwayat booking, jadwal, dan ulasan tetap dipertahankan.',
      confirmLabel: 'Arsipkan',
      danger: true,
    })

    if (!confirmed) return

    setError('')
    setSuccess('')
    setUpdatingBarberId(barber.id)

    try {
      await supabaseDb.archiveBarber(barber.id)
      const msg = `${barber.name} berhasil diarsipkan.`
      setSuccess(msg)
      showToast({ title: 'Kapster Diarsipkan', message: msg, type: 'info' })
      setActiveTab('active')
      await refreshData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengarsipkan kapster.')
    } finally {
      setUpdatingBarberId(null)
    }
  }

  const restoreBarber = async (barber: Barber) => {
    if (!isOwner) {
      setError('Hanya Owner yang dapat memulihkan kapster.')
      return
    }

    if (!barber.is_archived) return

    const confirmed = await showConfirm({
      title: `Pulihkan Kapster ${barber.name}?`,
      message: 'Profil akan kembali aktif ke operasional.',
      confirmLabel: 'Pulihkan',
    })

    if (!confirmed) return

    setError('')
    setSuccess('')
    setUpdatingBarberId(barber.id)

    try {
      await supabaseDb.restoreBarber(barber.id, barber.branch_id)
      const msg = `${barber.name} berhasil dipulihkan.`
      setSuccess(msg)
      showToast({ title: 'Kapster Dipulihkan', message: msg, type: 'success' })
      setActiveTab('active')
      await refreshData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulihkan kapster.')
    } finally {
      setUpdatingBarberId(null)
    }
  }

  const deleteBarberPermanently = async (barber: Barber) => {
    if (!isOwner) {
      setError('Hanya Owner yang dapat menghapus permanen kapster.')
      return
    }

    if (!barber.is_archived) {
      setError('Arsipkan kapster terlebih dahulu.')
      return
    }

    const confirmed = await showConfirm({
      title: `Hapus Permanen ${barber.name}?`,
      message:
        `Apakah kamu yakin ingin menghapus ${barber.name} secara permanen?\n\n` +
        'Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Hapus Permanen',
      danger: true,
    })

    if (!confirmed) return

    setError('')
    setSuccess('')
    setUpdatingBarberId(barber.id)

    try {
      await supabaseDb.deleteBarberPermanently(barber.id)
      const msg = `${barber.name} berhasil dihapus secara permanen.`
      setSuccess(msg)
      showToast({ title: 'Kapster Dihapus', message: msg, type: 'warning' })
      await refreshData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kapster.')
    } finally {
      setUpdatingBarberId(null)
    }
  }

  const getBranchName = (branchId: string) => {
    return (
      branches.find((branch) => branch.id === branchId)?.name ??
      'Cabang tidak tersedia'
    )
  }

  const formatArchivedDate = (value: string | null) => {
    if (!value) return 'Tanggal tidak tersedia'

    return new Date(value).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  if (!profile) return null

  return (
    <div className="barber-management">
      <header className="barber-page-header">
        <div>
          <span className="barber-eyebrow">
            {isOwner ? 'OWNER PORTAL · ALL BRANCHES' : `CABANG ${profile.branch_id?.toUpperCase()}`}
          </span>
          <h1>{isOwner ? 'Manajemen Kapster' : 'Daftar Kapster Cabang'}</h1>
          <p>
            {isOwner
              ? 'Kelola profil dan penempatan kapster di seluruh cabang Cahaya Barber.'
              : `Lihat daftar kapster yang bertugas di Cabang ${getBranchName(profile.branch_id || '')}.`}
          </p>
        </div>

        {isOwner && activeTab === 'active' && (
          <button
            type="button"
            className="barber-primary-button"
            onClick={openAddModal}
          >
            + Tambah Kapster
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
            <strong>Mode Referensi Cabang:</strong> Penambahan dan pengelolaan
            profil kapster hanya dapat dilakukan oleh <strong>Owner</strong>.
          </span>
        </div>
      )}

      <section className="barber-summary">
        <div className="barber-summary-card">
          <span>{isOwner ? 'TOTAL KAPSTER' : 'TOTAL KAPSTER CABANG'}</span>
          <strong>{loading ? '...' : activeBarbers.length}</strong>
        </div>

        <div className="barber-summary-card">
          <span>{isOwner ? 'KAPSTER AKTIF' : 'KAPSTER TUGAS AKTIF'}</span>
          <strong>{loading ? '...' : activeCount}</strong>
        </div>

        {isOwner ? (
          <div className="barber-summary-card">
            <span>TOTAL CABANG</span>
            <strong>{branches.length}</strong>
          </div>
        ) : (
          <div className="barber-summary-card">
            <span>CABANG TUGAS</span>
            <strong style={{ fontSize: '18px', color: '#b88b43' }}>
              {getBranchName(profile.branch_id || '')}
            </strong>
          </div>
        )}

        {isOwner && (
          <div className="barber-summary-card barber-summary-archived">
            <span>KAPSTER DIARSIPKAN</span>
            <strong>{archivedCount}</strong>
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
            <span className="barber-eyebrow">BARBER DIRECTORY</span>
            <h2>Daftar Kapster</h2>
          </div>

          <input
            className="barber-search"
            type="search"
            placeholder="Cari nama kapster..."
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
            Kapster Aktif
            <span>{activeBarbers.length}</span>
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
              Arsip Kapster
              <span>{archivedCount}</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="barber-empty">Memuat data kapster...</div>
        ) : filteredBarbers.length === 0 ? (
          <div className="barber-empty">
            {search
              ? 'Kapster tidak ditemukan.'
              : activeTab === 'archived'
              ? 'Belum ada kapster yang diarsipkan.'
              : 'Belum ada data kapster.'}
          </div>
        ) : (
          <div className="barber-table-wrapper">
            <table className="barber-table">
              <thead>
                <tr>
                  <th>KAPSTER</th>
                  <th>TELEPON</th>
                  <th>CABANG</th>
                  <th>STATUS</th>
                  {activeTab === 'archived' && <th>TANGGAL ARSIP</th>}
                  {isOwner && <th>AKSI</th>}
                </tr>
              </thead>

              <tbody>
                {filteredBarbers.map((barber) => {
                  const isUpdating = updatingBarberId === barber.id

                  return (
                    <tr
                      key={barber.id}
                      className={
                        barber.is_archived ? 'barber-row-archived' : ''
                      }
                    >
                      <td>
                        <div className="barber-identity">
                          <div>
                            <strong>{barber.name}</strong>
                            <small>
                              {barber.description || 'Kapster Cahaya Barber'}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>{barber.phone || '—'}</td>

                      <td>
                        <span className="barber-branch-tag">
                          {getBranchName(barber.branch_id)}
                        </span>
                      </td>

                      <td>
                        {barber.is_archived ? (
                          <span className="barber-status archived">
                            Diarsipkan
                          </span>
                        ) : (
                          <span
                            className={
                              barber.is_active
                                ? 'barber-status active'
                                : 'barber-status inactive'
                            }
                          >
                            {barber.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        )}
                      </td>

                      {activeTab === 'archived' && (
                        <td>
                          <span className="barber-archive-date">
                            {formatArchivedDate(barber.archived_at)}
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
                                  onClick={() => openEditModal(barber)}
                                >
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  className={
                                    barber.is_active
                                      ? 'barber-profile-disable'
                                      : 'barber-profile-enable'
                                  }
                                  onClick={() => void toggleBarberStatus(barber)}
                                  disabled={isUpdating}
                                >
                                  {isUpdating
                                    ? 'Memproses...'
                                    : barber.is_active
                                    ? 'Nonaktifkan'
                                    : 'Aktifkan'}
                                </button>

                                <button
                                  type="button"
                                  className="barber-archive-button"
                                  onClick={() => void archiveBarber(barber)}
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
                                  onClick={() => void restoreBarber(barber)}
                                  disabled={isUpdating}
                                >
                                  {isUpdating ? 'Memproses...' : 'Pulihkan'}
                                </button>

                                <button
                                  type="button"
                                  className="barber-delete-button"
                                  onClick={() => void deleteBarberPermanently(barber)}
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

      {isOwner && modalOpen && (
        <div className="barber-modal-overlay">
          <div className="barber-modal">
            <div className="barber-modal-header">
              <div>
                <span className="barber-eyebrow">BARBER MANAGEMENT</span>
                <h2>{editingBarber ? 'Edit Kapster' : 'Tambah Kapster'}</h2>
              </div>

              <button
                className="barber-modal-close"
                onClick={closeModal}
                disabled={saving}
                type="button"
              >
                ×
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)}>
              <label>Nama Kapster *</label>
              <input
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="Masukkan nama kapster"
                required
              />

              <label>Nomor Telepon</label>
              <input
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
                placeholder="08xxxxxxxxxx"
              />

              <label>Deskripsi</label>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Deskripsi singkat kapster"
                rows={3}
              />

              <label>Cabang Penempatan *</label>
              <div>
                <select
                  value={form.branch_id}
                  onChange={(event) =>
                    setForm({ ...form, branch_id: event.target.value })
                  }
                  required
                >
                  <option value="">Pilih cabang</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
                {editingBarber && (
                  <small
                    style={{
                      color: '#888',
                      display: 'block',
                      marginTop: '4px',
                      fontSize: '11px',
                    }}
                  >
                    Owner dapat memutasi kapster ini ke cabang lain.
                  </small>
                )}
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

                <button
                  type="submit"
                  className="barber-primary-button"
                  disabled={saving}
                >
                  {saving
                    ? 'Menyimpan...'
                    : editingBarber
                    ? 'Simpan Perubahan'
                    : 'Tambah Kapster'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
