import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { supabase } from '../../supabase'
import {
  getBookingServiceSummary,
  supabaseDb,
  type BookedSlot,
  type DbBarber,
  type DbBooking,
  type DbBranch,
  type DbService,
} from '../../services/supabaseDb'
import { useAdminAuth } from '../admin/AdminAuth'
import CustomerChatPopup from './CustomerChatPopup'
import { useNotifications } from '../common/NotificationProvider'
import '../../App.css'
import '../../Booking.css'

function getToday() {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getAvailableTimes(duration: number) {
  const times: string[] = []
  for (let minutes = 10 * 60; minutes + duration <= 21 * 60; minutes += 30) {
    const hours = String(Math.floor(minutes / 60)).padStart(2, '0')
    const mins = String(minutes % 60).padStart(2, '0')
    times.push(`${hours}:${mins}`)
  }
  return times
}

function parseJakartaTimeParts(startsAt: string) {
  try {
    const d = new Date(startsAt)
    const jakartaDate = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
    const timeStr = d.toLocaleTimeString('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    const [hh, mm] = timeStr.split(':').map(Number)
    return {
      dateStr: jakartaDate,
      startMinutes: hh * 60 + mm,
      timeLabel: timeStr,
    }
  } catch {
    return {
      dateStr: startsAt.slice(0, 10),
      startMinutes: 0,
      timeLabel: '00:00',
    }
  }
}

function StarRatingInput({
  value,
  onChange,
}: {
  value: number
  onChange: (val: number) => void
}) {
  const [hover, setHover] = useState(0)
  const currentVal = hover || value
  const labels = ['', 'Buruk', 'Kurang', 'Cukup', 'Bagus', 'Sangat Puas']

  return (
    <div style={{ textAlign: 'center', margin: '12px 0' }}>
      <div
        style={{
          display: 'inline-flex',
          gap: '10px',
          fontSize: '34px',
          cursor: 'pointer',
        }}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <span
            key={star}
            onMouseEnter={() => setHover(star)}
            onMouseLeave={() => setHover(0)}
            onClick={() => onChange(star)}
            style={{
              color: star <= currentVal ? '#fbbf24' : '#4a3f35',
              transition: 'color 0.15s ease, transform 0.15s ease',
              transform: star <= currentVal ? 'scale(1.15)' : 'scale(1)',
              display: 'inline-block',
              userSelect: 'none',
              padding: '0 2px',
            }}
          >
            ★
          </span>
        ))}
      </div>
      <div
        style={{
          marginTop: '6px',
          fontSize: '13px',
          color: '#c9a66b',
          fontWeight: 650,
        }}
      >
        {labels[currentVal] || 'Pilih Bintang (1 - 5)'}
      </div>
    </div>
  )
}

export default function CustomerDashboard() {
  const navigate = useNavigate()
  const { user, profile, loading: authLoading, signOut } = useAdminAuth()
  const { showAlert, showConfirm, showToast } = useNotifications()

  const currentCustomer = useMemo(() => {
    if (!user || !profile || profile.role !== 'customer') return null
    return {
      id: profile.id,
      name: profile.full_name,
      phone: profile.phone || '',
    }
  }, [user, profile])

  const [activeTab, setActiveTab] = useState<'booking' | 'history'>('booking')

  // Data dari Supabase
  const [branches, setBranches] = useState<DbBranch[]>([])
  const [allBarbers, setAllBarbers] = useState<DbBarber[]>([])
  const [allServices, setAllServices] = useState<DbService[]>([])
  const [myBookingsList, setMyBookingsList] = useState<DbBooking[]>([])
  const [bookedSlots, setBookedSlots] = useState<BookedSlot[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [submittingBooking, setSubmittingBooking] = useState(false)

  // Booking wizard states
  const [step, setStep] = useState(1)
  const [selectedBranch, setSelectedBranch] = useState(() => {
    try {
      const saved = sessionStorage.getItem('cahaya_preselected_branch') || ''
      if (saved) sessionStorage.removeItem('cahaya_preselected_branch')
      return saved
    } catch {
      return ''
    }
  })
  const [selectedBarber, setSelectedBarber] = useState('')
  const [selectedServices, setSelectedServices] = useState<string[]>([])
  const [selectedDate, setSelectedDate] = useState(getToday())
  const [selectedTime, setSelectedTime] = useState('')

  const [customerNameOverride, setCustomerNameOverride] = useState<string | null>(null)
  const [customerPhoneOverride, setCustomerPhoneOverride] = useState<string | null>(null)
  const [customerNote, setCustomerNote] = useState('')

  const customerName = customerNameOverride ?? currentCustomer?.name ?? ''
  const customerPhone = customerPhoneOverride ?? currentCustomer?.phone ?? ''

  // Active ticket id
  const [activeBookingId, setActiveBookingId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('cahaya_customer_active_booking_id')
    } catch {
      return null
    }
  })

  // Review states (dipisah: rating + keterangan kapster & rating + catatan toko/cabang)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewShopRating, setReviewShopRating] = useState(5)
  const [reviewComment, setReviewComment] = useState('')
  const [reviewShopComment, setReviewShopComment] = useState('')
  const [reviewError, setReviewError] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  // Chat popup state
  const [chatOpen, setChatOpen] = useState(false)
  const [chatTargetBranch, setChatTargetBranch] = useState<string | null>(null)

  const loadCustomerData = useCallback(async () => {
    if (!currentCustomer) return
    try {
      const [branchRows, barberRows, serviceRows, myBkRows] = await Promise.all([
        supabaseDb.getBranches(),
        supabaseDb.getBarbers(),
        supabaseDb.getServices(),
        supabaseDb.getMyCustomerBookings(currentCustomer.id),
      ])
      setBranches(branchRows)
      setAllBarbers(barberRows)
      setAllServices(serviceRows)
      setMyBookingsList(myBkRows)

      setSelectedBranch((prev) => {
        if (!prev) return ''
        const found = branchRows.find((b) => b.id === prev)
        return found && found.booking_enabled === false ? '' : prev
      })
    } catch (err) {
      console.error('Failed to load customer dashboard data:', err)
    } finally {
      setDataLoading(false)
    }
  }, [currentCustomer])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCustomerData()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadCustomerData])

  // Realtime sync untuk bookings pelanggan dan status cabang
  useEffect(() => {
    if (!currentCustomer) return

    const channel = supabase
      .channel(`customer-dashboard-${currentCustomer.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'branches' },
        () => {
          void loadCustomerData()
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings',
          filter: `customer_id=eq.${currentCustomer.id}`,
        },
        () => {
          void loadCustomerData()
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [currentCustomer, loadCustomerData])

  // Muat slot terisi kapster menggunakan RPC get_booked_slots
  const loadSlots = useCallback(async () => {
    if (!selectedBarber || !selectedDate) {
      setBookedSlots([])
      return
    }
    setSlotsLoading(true)
    try {
      const slots = await supabaseDb.getBookedSlots(selectedBarber, selectedDate)
      setBookedSlots(slots)
    } catch (err) {
      console.error('Failed to fetch booked slots:', err)
      setBookedSlots([])
    } finally {
      setSlotsLoading(false)
    }
  }, [selectedBarber, selectedDate])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSlots()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadSlots])

  // Realtime sync slot terpakai jika ada pelanggan lain memesan kapster yang sama
  useEffect(() => {
    if (!selectedBarber) return
    const channel = supabase
      .channel(`barber-slots-${selectedBarber}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings',
          filter: `barber_id=eq.${selectedBarber}`,
        },
        () => {
          void loadSlots()
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [selectedBarber, loadSlots])

  const services = useMemo(
    () => allServices.filter((s) => s.is_active && !s.is_archived),
    [allServices]
  )

  const liveActiveBooking = useMemo(() => {
    if (activeBookingId) {
      const byId = myBookingsList.find((b) => b.id === activeBookingId)
      if (
        byId &&
        (byId.status === 'pending' ||
          byId.status === 'confirmed' ||
          (byId.status === 'completed' && !byId.has_reviewed))
      ) {
        return byId
      }
    }
    return (
      myBookingsList.find(
        (b) =>
          b.status === 'pending' ||
          b.status === 'confirmed' ||
          (b.status === 'completed' && !b.has_reviewed)
      ) || null
    )
  }, [activeBookingId, myBookingsList])

  if (authLoading || (currentCustomer && dataLoading)) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#100d0b',
          color: '#f5eee5',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div className="admin-loader" />
        <p style={{ color: '#c9a66b', fontSize: '13px' }}>
          Memuat portal pelanggan...
        </p>
      </div>
    )
  }

  if (!currentCustomer) {
    return <Navigate to="/" replace />
  }

  const availableBarbers = selectedBranch
    ? allBarbers.filter(
        (b) => b.branch_id === selectedBranch && b.is_active && !b.is_archived
      )
    : []

  const currentBranch = branches.find((b) => b.id === selectedBranch)
  const isSelectedBranchClosed = currentBranch?.booking_enabled === false
  const currentBarber = allBarbers.find((b) => b.id === selectedBarber)
  const selectedServiceItems = services.filter((s) =>
    selectedServices.includes(s.id)
  )
  const totalSelectedDuration =
    selectedServiceItems.length > 0
      ? selectedServiceItems.reduce((acc, s) => acc + s.time, 0)
      : 30
  const totalSelectedPrice = selectedServiceItems.reduce(
    (acc, s) => acc + s.price,
    0
  )
  const availableTimes = getAvailableTimes(totalSelectedDuration)

  const toggleSelectedService = (serviceId: string) => {
    setSelectedServices((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    )
    setSelectedTime('')
  }

  const isSlotBooked = (timeStr: string): boolean => {
    if (!selectedBarber || !selectedDate || !timeStr) return false
    const [slotH, slotM] = timeStr.split(':').map(Number)
    const slotStart = slotH * 60 + slotM
    const slotEnd = slotStart + totalSelectedDuration

    return bookedSlots.some((slot) => {
      const bInfo = parseJakartaTimeParts(slot.starts_at)
      if (bInfo.dateStr !== selectedDate) return false
      const bDuration = slot.duration_minutes || 30
      const bStart = bInfo.startMinutes
      const bEnd = bStart + bDuration
      return slotStart < bEnd && slotEnd > bStart
    })
  }

  const handleLogout = async () => {
    try {
      await signOut()
      localStorage.removeItem('cahaya_customer_active_booking_id')
      navigate('/', { replace: true })
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  const handleNewBooking = () => {
    setActiveBookingId(null)
    setStep(1)
    setSelectedBranch('')
    setSelectedBarber('')
    setSelectedServices([])
    setSelectedDate(getToday())
    setSelectedTime('')
    setCustomerNameOverride(currentCustomer.name)
    setCustomerPhoneOverride(currentCustomer.phone)
    setCustomerNote('')
    try {
      localStorage.removeItem('cahaya_customer_active_booking_id')
    } catch {
      // ignore
    }
  }

  const handleConfirmation = async () => {
    if (
      !customerName.trim() ||
      !customerPhone.trim() ||
      !selectedBranch ||
      !selectedBarber ||
      selectedServices.length === 0 ||
      !selectedDate ||
      !selectedTime
    ) {
      await showAlert({
        title: 'Data Belum Lengkap',
        message: 'Mohon lengkapi seluruh data booking.',
        type: 'warning',
      })
      return
    }

    setSubmittingBooking(true)
    try {
      // 1. Cek reservasi aktif milik pelanggan ini
      const latestMyBookings = await supabaseDb.getMyCustomerBookings(currentCustomer.id)
      const conflictBooking = latestMyBookings.find(
        (b) => b.status === 'pending' || b.status === 'confirmed'
      )

      if (conflictBooking) {
        await showAlert({
          title: 'Reservasi Masih Aktif',
          message:
            `Anda masih memiliki reservasi aktif dengan Kode: ${conflictBooking.booking_code}.\n\n` +
            `Tidak diperbolehkan membuat booking ganda sebelum reservasi aktif selesai atau dibatalkan.`,
          type: 'warning',
        })
        localStorage.setItem('cahaya_customer_active_booking_id', conflictBooking.id)
        setActiveBookingId(conflictBooking.id)
        setMyBookingsList(latestMyBookings)
        return
      }

      // 2. Cek status buka/tutup cabang terbaru di Supabase
      const latestBranches = await supabaseDb.getBranches()
      const targetBranch = latestBranches.find((b) => b.id === selectedBranch)
      if (!targetBranch || targetBranch.booking_enabled === false) {
        setBranches(latestBranches)
        await showAlert({
          title: 'Cabang Sedang Tutup',
          message:
            `Maaf, booking pelanggan untuk Cabang ${targetBranch?.name || selectedBranch} sedang dinonaktifkan.\n` +
            `Alasan: ${targetBranch?.closed_reason || 'Cabang tutup sementara.'}\n\n` +
            `Silakan pilih cabang lain yang masih buka.`,
          type: 'warning',
        })
        setSelectedBranch('')
        setSelectedBarber('')
        setSelectedTime('')
        setStep(1)
        return
      }

      // 3. Cek ulang ketersediaan slot via RPC get_booked_slots
      const freshSlots = await supabaseDb.getBookedSlots(selectedBarber, selectedDate)
      setBookedSlots(freshSlots)
      const [slotH, slotM] = selectedTime.split(':').map(Number)
      const slotStart = slotH * 60 + slotM
      const slotEnd = slotStart + totalSelectedDuration
      const slotBusy = freshSlots.some((slot) => {
        const bInfo = parseJakartaTimeParts(slot.starts_at)
        if (bInfo.dateStr !== selectedDate) return false
        const bEnd = bInfo.startMinutes + (slot.duration_minutes || 30)
        return slotStart < bEnd && slotEnd > bInfo.startMinutes
      })

      if (slotBusy) {
        await showAlert({
          title: 'Jadwal Tidak Tersedia',
          message:
            `Mohon maaf, jadwal kapster ${currentBarber?.name || ''} pada ${selectedDate} pukul ${selectedTime} WIB baru saja dipesan oleh pelanggan lain.\n\n` +
            `Silakan pilih jam lain.`,
          type: 'warning',
        })
        setStep(3)
        setSelectedTime('')
        return
      }

      // 4. Simpan ke Supabase (trigger validate_and_prepare_booking membuat booking_code otomatis)
      const newBooking = await supabaseDb.addCustomerBooking({
        customer_id: currentCustomer.id,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_note: customerNote.trim() || null,
        branch_id: selectedBranch,
        barber_id: selectedBarber,
        service_ids: selectedServices,
        starts_at: `${selectedDate}T${selectedTime}:00+07:00`,
      })

      localStorage.setItem('cahaya_customer_active_booking_id', newBooking.id)
      setActiveBookingId(newBooking.id)
      setChatTargetBranch(newBooking.branch_id)
      await loadCustomerData()
      showToast({
        title: 'Booking Berhasil Dibuat',
        message: `Kode Tiket: ${newBooking.booking_code} · Menunggu konfirmasi kapster.`,
        type: 'success',
      })
    } catch (err) {
      await showAlert({
        title: 'Gagal Membuat Booking',
        message: err instanceof Error ? err.message : 'Gagal membuat booking.',
        type: 'error',
      })
      await loadSlots()
    } finally {
      setSubmittingBooking(false)
    }
  }

  const handleDirectCancelBooking = async (bookingToCancel: DbBooking) => {
    const confirmed = await showConfirm({
      title: `Batalkan Reservasi ${bookingToCancel.booking_code}?`,
      message: 'Data booking akan langsung dihapus dari sistem dan slot waktu akan dibebaskan kembali.',
      confirmLabel: 'Ya, Batalkan',
      cancelLabel: 'Kembali',
      danger: true,
    })
    if (!confirmed) return

    try {
      await supabaseDb.cancelCustomerBooking(bookingToCancel.id)
      if (liveActiveBooking?.id === bookingToCancel.id) {
        setActiveBookingId(null)
        localStorage.removeItem('cahaya_customer_active_booking_id')
      }
      await loadCustomerData()
      await loadSlots()
      showToast({
        title: 'Reservasi Dibatalkan',
        message: `Booking ${bookingToCancel.booking_code} berhasil dihapus dari daftar.`,
        type: 'info',
      })
    } catch (err) {
      await showAlert({
        title: 'Gagal Membatalkan',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat membatalkan booking.',
        type: 'error',
      })
    }
  }

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!liveActiveBooking) return

    setReviewError('')
    setSubmittingReview(true)
    try {
      const barberName =
        allBarbers.find((b) => b.id === liveActiveBooking.barber_id)?.name || 'Kapster'
      const bookingServices = getBookingServiceSummary(liveActiveBooking, allServices)
      const serviceName = bookingServices.namesLabel || 'Layanan Grooming'

      await supabaseDb.submitBookingReview({
        booking: liveActiveBooking,
        customerId: currentCustomer.id,
        barberName,
        serviceName,
        rating: reviewRating,
        shopRating: reviewShopRating,
        comment: reviewComment,
        shopComment: reviewShopComment,
      })

      setReviewRating(5)
      setReviewShopRating(5)
      setReviewComment('')
      setReviewShopComment('')
      localStorage.removeItem('cahaya_customer_active_booking_id')
      await loadCustomerData()
      showToast({
        title: 'Ulasan Terkirim',
        message: 'Terima kasih atas penilaian Anda!',
        type: 'success',
      })
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Gagal mengirim ulasan.')
    } finally {
      setSubmittingReview(false)
    }
  }

  const ticketBranch =
    branches.find((b) => b.id === liveActiveBooking?.branch_id)?.name ||
    liveActiveBooking?.branch_id ||
    ''
  const ticketBarber =
    allBarbers.find((b) => b.id === liveActiveBooking?.barber_id)?.name || 'Kapster'
  const ticketServiceSummary = liveActiveBooking
    ? getBookingServiceSummary(liveActiveBooking, allServices)
    : null
  const ticketService = ticketServiceSummary
    ? `${ticketServiceSummary.namesLabel} (${ticketServiceSummary.totalDuration} menit · Rp ${ticketServiceSummary.totalPrice.toLocaleString('id-ID')})`
    : 'Layanan'
  const ticketParts = liveActiveBooking
    ? parseJakartaTimeParts(liveActiveBooking.starts_at)
    : null
  const ticketDate = ticketParts?.dateStr || ''
  const ticketTime = ticketParts?.timeLabel || ''

  const lockedChatBranch =
    chatTargetBranch || liveActiveBooking?.branch_id || selectedBranch || null

  const activeCount = myBookingsList.filter(
    (b) => b.status === 'pending' || b.status === 'confirmed'
  ).length
  const completedCount = myBookingsList.filter((b) => b.status === 'completed').length

  return (
    <div style={{ minHeight: '100vh', background: '#100d0b', color: '#f5eee5' }}>
      <header className="customer-dash-header">
        <div className="customer-dash-left">
          <Link to="/" className="logo" style={{ textDecoration: 'none' }}>
            <span>CAHAYA</span>
            <small>BARBER SHOP</small>
          </Link>

          <nav className="customer-dash-nav">
            <button
              type="button"
              onClick={() => setActiveTab('booking')}
              style={{
                padding: '8px 14px',
                borderRadius: '6px',
                border:
                  activeTab === 'booking'
                    ? '1px solid #c9a66b'
                    : '1px solid transparent',
                background:
                  activeTab === 'booking'
                    ? 'rgba(201, 166, 107, 0.14)'
                    : 'transparent',
                color: activeTab === 'booking' ? '#c9a66b' : '#b7a797',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              ✂ Reservasi &amp; Tiket
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              style={{
                padding: '8px 14px',
                borderRadius: '6px',
                border:
                  activeTab === 'history'
                    ? '1px solid #c9a66b'
                    : '1px solid transparent',
                background:
                  activeTab === 'history'
                    ? 'rgba(201, 166, 107, 0.14)'
                    : 'transparent',
                color: activeTab === 'history' ? '#c9a66b' : '#b7a797',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              📅 Riwayat Saya ({myBookingsList.length})
            </button>

            <Link
              to="/"
              style={{
                padding: '8px 12px',
                color: '#998a7b',
                fontSize: '13px',
                textDecoration: 'none',
              }}
            >
              ← Beranda Web
            </Link>
          </nav>
        </div>

        <div className="customer-dash-profile">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: '#c9a66b',
                color: '#1a120b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '13px',
                flexShrink: 0,
              }}
            >
              {currentCustomer.name.charAt(0).toUpperCase()}
            </div>
            <div style={{ lineHeight: 1.25, minWidth: 0 }}>
              <strong
                style={{
                  display: 'block',
                  fontSize: '13px',
                  color: '#f5eee5',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {currentCustomer.name}
              </strong>
              <small
                style={{
                  display: 'block',
                  color: '#998a7b',
                  fontSize: '11px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {currentCustomer.phone || profile?.email}
              </small>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            style={{
              marginLeft: '6px',
              padding: '7px 12px',
              borderRadius: '6px',
              border: '1px solid rgba(239, 68, 68, 0.45)',
              background: 'rgba(239, 68, 68, 0.1)',
              color: '#f87171',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Keluar
          </button>
        </div>
      </header>

      <main className="customer-dash-main">
        <section
          style={{
            background: '#17110d',
            border: '1px solid #493523',
            borderRadius: '12px',
            padding: 'clamp(16px, 3vw, 24px)',
            marginBottom: '24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 260px' }}>
            <span className="eyebrow" style={{ color: '#c9a66b' }}>
              PORTAL PELANGGAN CAHAYA BARBER
            </span>
            <h1 style={{ margin: '6px 0 4px', fontSize: 'clamp(20px, 3.5vw, 24px)', color: '#f5eee5' }}>
              Halo, {currentCustomer.name}
            </h1>
            <p style={{ margin: 0, color: '#998a7b', fontSize: '13px', lineHeight: 1.5 }}>
              Kelola jadwal potong rambut, pantau tiket aktif, atau chat langsung dengan admin cabang.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', width: 'auto' }}>
            <div
              style={{
                padding: '10px 16px',
                background: '#1c1510',
                border: '1px solid #443527',
                borderRadius: '8px',
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'block', fontSize: '10px', color: '#998a7b' }}>
                BOOKING AKTIF
              </span>
              <strong style={{ fontSize: '20px', color: '#c9a66b' }}>
                {activeCount}
              </strong>
            </div>
            <div
              style={{
                padding: '10px 16px',
                background: '#1c1510',
                border: '1px solid #443527',
                borderRadius: '8px',
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'block', fontSize: '10px', color: '#998a7b' }}>
                SELESAI
              </span>
              <strong style={{ fontSize: '20px', color: '#22c55e' }}>
                {completedCount}
              </strong>
            </div>
          </div>
        </section>

        {activeTab === 'booking' && (
          <>
            {!liveActiveBooking ? (
              <div className="booking-card" style={{ margin: 0, maxWidth: '100%' }}>
                <div className="booking-progress">
                  {[1, 2, 3, 4].map((number) => (
                    <div
                      className={`progress-item ${step >= number ? 'active' : ''}`}
                      key={number}
                    >
                      <div className="progress-circle">
                        {step > number ? '✓' : number}
                      </div>
                      <span>
                        {['Cabang', 'Layanan', 'Jadwal', 'Data'][number - 1]}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="booking-divider" />

                <AnimatePresence mode="wait">
                  <motion.div
                    key={step}
                    className="booking-step"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                  >
                    {step === 1 && (
                      <>
                        <span className="step-label">STEP 01</span>
                        <h3>Pilih Cabang</h3>
                        <p className="step-description">
                          Di cabang mana kamu ingin mendapatkan layanan?
                        </p>

                        <div className="booking-option-grid">
                          {branches.map((branch) => {
                            const isClosed = branch.booking_enabled === false
                            return (
                              <button
                                type="button"
                                key={branch.id}
                                disabled={isClosed}
                                className={`booking-option ${
                                  selectedBranch === branch.id ? 'selected' : ''
                                }`}
                                style={
                                  isClosed
                                    ? {
                                        opacity: 0.55,
                                        cursor: 'not-allowed',
                                        borderColor: 'rgba(239, 68, 68, 0.45)',
                                        background: 'rgba(239, 68, 68, 0.06)',
                                      }
                                    : undefined
                                }
                                onClick={() => {
                                  if (isClosed) return
                                  setSelectedBranch(branch.id)
                                  setSelectedBarber('')
                                  setSelectedTime('')
                                }}
                              >
                                <span className="option-icon">
                                  {isClosed ? '⛔' : '⌖'}
                                </span>
                                <strong>{branch.name}</strong>
                                <small>{branch.location}</small>
                                {isClosed && (
                                  <small
                                    style={{
                                      display: 'block',
                                      marginTop: '6px',
                                      color: '#f87171',
                                      fontWeight: 700,
                                      fontSize: '11px',
                                    }}
                                  >
                                    TUTUP · {branch.closed_reason || 'Booking dinonaktifkan sementara'}
                                  </small>
                                )}
                                {!isClosed && selectedBranch === branch.id && (
                                  <span className="option-check">✓</span>
                                )}
                              </button>
                            )
                          })}
                        </div>

                        {isSelectedBranchClosed && (
                          <div
                            style={{
                              marginTop: '14px',
                              padding: '12px 14px',
                              borderRadius: '8px',
                              background: 'rgba(239, 68, 68, 0.1)',
                              border: '1px solid rgba(239, 68, 68, 0.4)',
                              color: '#fca5a5',
                              fontSize: '12px',
                            }}
                          >
                            Cabang <strong>{currentBranch?.name}</strong> baru saja dinonaktifkan oleh admin ({currentBranch?.closed_reason || 'Cabang tutup sementara'}). Silakan pilih cabang lain yang masih buka.
                          </div>
                        )}

                        <h3 className="substep-title">Pilih Kapster</h3>
                        <p className="step-description">
                          {currentBranch
                            ? `Pilih kapster yang bertugas di Cabang ${currentBranch.name}.`
                            : 'Pilih cabang terlebih dahulu untuk melihat kapster yang bertugas.'}
                        </p>

                        {!selectedBranch ? (
                          <div
                            style={{
                              padding: '16px',
                              background: 'rgba(255, 255, 255, 0.03)',
                              border: '1px dashed #443527',
                              borderRadius: '8px',
                              color: '#998a7b',
                              fontSize: '13px',
                              textAlign: 'center',
                            }}
                          >
                            Pilih salah satu cabang di atas terlebih dahulu.
                          </div>
                        ) : availableBarbers.length === 0 ? (
                          <div
                            style={{
                              padding: '16px',
                              background: 'rgba(255, 255, 255, 0.03)',
                              border: '1px dashed #443527',
                              borderRadius: '8px',
                              color: '#c69b64',
                              fontSize: '13px',
                              textAlign: 'center',
                            }}
                          >
                            Saat ini belum ada kapster aktif di cabang ini.
                          </div>
                        ) : (
                          <div className="booking-option-grid">
                            {availableBarbers.map((barber) => (
                              <button
                                type="button"
                                key={barber.id}
                                className={`booking-option barber-option ${
                                  selectedBarber === barber.id ? 'selected' : ''
                                }`}
                                onClick={() => {
                                  setSelectedBarber(barber.id)
                                  setSelectedTime('')
                                }}
                              >
                                <span className="option-icon">♙</span>
                                <strong>{barber.name}</strong>
                                <small>
                                  {barber.description ||
                                    `Kapster Cabang ${currentBranch?.name}`}
                                </small>
                                {selectedBarber === barber.id && (
                                  <span className="option-check">✓</span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}

                    {step === 2 && (
                      <>
                        <span className="step-label">STEP 02</span>
                        <h3>Pilih Layanan</h3>
                        <p className="step-description">
                          Anda dapat memilih lebih dari satu layanan sesuai kebutuhan grooming.
                        </p>

                        <div className="booking-service-list">
                          {services.map((service) => {
                            const isPicked = selectedServices.includes(service.id)
                            return (
                              <button
                                type="button"
                                key={service.id}
                                className={`booking-service-option ${
                                  isPicked ? 'selected' : ''
                                }`}
                                onClick={() => toggleSelectedService(service.id)}
                              >
                                <div>
                                  <strong>{service.name}</strong>
                                  <small>{service.description}</small>
                                  <span style={{ color: 'var(--gold)', fontWeight: 600 }}>
                                    ± {service.time} menit ·{' '}
                                    {service.description.toLowerCase().includes('mulai harga') ? 'Mulai ' : ''}
                                    Rp {service.price.toLocaleString('id-ID')}
                                  </span>
                                </div>
                                <span className="service-radio">
                                  {isPicked ? '✓' : ''}
                                </span>
                              </button>
                            )
                          })}
                        </div>

                        {selectedServiceItems.length > 0 && (
                          <div
                            style={{
                              marginTop: '16px',
                              padding: '14px 16px',
                              borderRadius: '8px',
                              background: 'rgba(201, 166, 107, 0.1)',
                              border: '1px solid #57402b',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '10px',
                              fontSize: '13px',
                            }}
                          >
                            <div>
                              <strong style={{ color: '#f5eee5', display: 'block' }}>
                                {selectedServiceItems.length} Layanan Dipilih
                              </strong>
                              <small style={{ color: '#b7a797' }}>
                                {selectedServiceItems.map((s) => s.name).join(' + ')}
                              </small>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <strong style={{ color: '#c9a66b', display: 'block' }}>
                                Total Rp {totalSelectedPrice.toLocaleString('id-ID')}
                              </strong>
                              <small style={{ color: '#b7a797' }}>
                                Estimasi ± {totalSelectedDuration} menit
                              </small>
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {step === 3 && (
                      <>
                        <span className="step-label">STEP 03</span>
                        <h3>Pilih Jadwal</h3>
                        <p className="step-description">
                          Tentukan tanggal dan waktu kunjunganmu.
                        </p>

                        <label className="booking-label" htmlFor="cust-booking-date">
                          Tanggal Booking
                        </label>
                        <input
                          id="cust-booking-date"
                          className="booking-input"
                          type="date"
                          min={getToday()}
                          value={selectedDate}
                          onChange={(e) => {
                            setSelectedDate(e.target.value)
                            setSelectedTime('')
                          }}
                        />

                        <label className="booking-label">
                          Pilih Waktu {slotsLoading ? '(Memeriksa ketersediaan...)' : ''}
                        </label>
                        <div className="time-grid">
                          {availableTimes.map((time) => {
                            const booked = isSlotBooked(time)
                            const isSelected = selectedTime === time
                            return (
                              <button
                                type="button"
                                key={time}
                                disabled={booked || slotsLoading}
                                className={`time-option ${
                                  isSelected ? 'selected' : ''
                                } ${booked ? 'booked' : ''}`}
                                onClick={() => {
                                  if (!booked) setSelectedTime(time)
                                }}
                              >
                                <span className="time-text">{time}</span>
                                {booked && (
                                  <span className="time-status-badge">Penuh</span>
                                )}
                              </button>
                            )
                          })}
                        </div>

                        <div className="booking-notice">
                          <span>ⓘ</span>
                          <p>
                            Jam operasional 10.00–21.00 WIB. Slot bertanda{' '}
                            <strong style={{ color: '#e07a5f' }}>Penuh</strong> telah
                            direservasi pelanggan lain. Estimasi total durasi layanan ±{' '}
                            <strong>{totalSelectedDuration} menit</strong>.
                          </p>
                        </div>
                      </>
                    )}

                    {step === 4 && (
                      <>
                        <span className="step-label">STEP 04</span>
                        <h3>Konfirmasi Data Pelanggan</h3>
                        <p className="step-description">
                          Data otomatis terisi sesuai akun yang sedang masuk.
                        </p>

                        <label className="booking-label" htmlFor="cust-name">
                          Nama Lengkap
                        </label>
                        <input
                          id="cust-name"
                          className="booking-input"
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerNameOverride(e.target.value)}
                        />

                        <label className="booking-label" htmlFor="cust-phone">
                          Nomor WhatsApp / HP
                        </label>
                        <input
                          id="cust-phone"
                          className="booking-input"
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhoneOverride(e.target.value)}
                        />

                        <label className="booking-label" htmlFor="cust-note">
                          Catatan Tambahan (Opsional)
                        </label>
                        <textarea
                          id="cust-note"
                          className="booking-input booking-textarea"
                          placeholder="Contoh: ingin model potongan fade tipis samping..."
                          rows={3}
                          value={customerNote}
                          onChange={(e) => setCustomerNote(e.target.value)}
                        />

                        <div className="booking-summary">
                          <h4>Ringkasan Booking</h4>
                          <div><span>Cabang</span><strong>{currentBranch?.name}</strong></div>
                          <div><span>Kapster</span><strong>{currentBarber?.name}</strong></div>
                          <div>
                            <span>Layanan ({selectedServiceItems.length})</span>
                            <strong>
                              {selectedServiceItems.length > 0
                                ? `${selectedServiceItems.map((s) => s.name).join(', ')} (Rp ${totalSelectedPrice.toLocaleString('id-ID')})`
                                : '-'}
                            </strong>
                          </div>
                          <div><span>Tanggal</span><strong>{selectedDate}</strong></div>
                          <div><span>Waktu</span><strong>{selectedTime} WIB</strong></div>
                          <div><span>Total Durasi</span><strong>± {totalSelectedDuration} menit</strong></div>
                          <div><span>Total Biaya</span><strong>Rp {totalSelectedPrice.toLocaleString('id-ID')}</strong></div>
                          <div><span>Nama</span><strong>{customerName || '-'}</strong></div>
                          <div><span>No. HP</span><strong>{customerPhone || '-'}</strong></div>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="booking-navigation">
                  {step > 1 && (
                    <button
                      type="button"
                      className="booking-back"
                      onClick={() => setStep((s) => Math.max(s - 1, 1))}
                    >
                      ← Kembali
                    </button>
                  )}

                  {step < 4 ? (
                    <button
                      type="button"
                      className="booking-next"
                      disabled={
                        (step === 1 && (!selectedBranch || !selectedBarber || isSelectedBranchClosed)) ||
                        (step === 2 && selectedServices.length === 0) ||
                        (step === 3 &&
                          (!selectedDate || !selectedTime || slotsLoading || isSlotBooked(selectedTime)))
                      }
                      onClick={() => setStep((s) => Math.min(s + 1, 4))}
                    >
                      Lanjutkan →
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="booking-next"
                      disabled={submittingBooking || !customerName.trim() || !customerPhone.trim()}
                      onClick={() => void handleConfirmation()}
                    >
                      {submittingBooking ? 'Memproses...' : 'Konfirmasi Booking →'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <motion.div
                className="booking-success"
                style={{ margin: 0, maxWidth: '100%' }}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="success-icon">✓</div>
                <span className="eyebrow">TIKET RESERVASI AKTIF ANDA</span>
                <h3>Kode Booking: {liveActiveBooking.booking_code}</h3>

                <div style={{ margin: '8px 0 16px' }}>
                  <span
                    style={{
                      padding: '5px 14px',
                      borderRadius: '20px',
                      fontSize: '11px',
                      fontWeight: 700,
                      letterSpacing: '1px',
                      textTransform: 'uppercase',
                      background:
                        liveActiveBooking.status === 'completed' ||
                        liveActiveBooking.status === 'confirmed'
                          ? '#2e7d32'
                          : '#c9a66b',
                      color: '#fff',
                    }}
                  >
                    Status:{' '}
                    {liveActiveBooking.status === 'completed'
                      ? 'Layanan Selesai ✓'
                      : liveActiveBooking.status === 'confirmed'
                      ? 'Terkonfirmasi (Siap Datang)'
                      : 'Menunggu Konfirmasi Kapster'}
                  </span>
                </div>

                <div className="booking-summary">
                  <div><span>Kode Booking</span><strong>{liveActiveBooking.booking_code}</strong></div>
                  <div><span>Cabang</span><strong>{ticketBranch}</strong></div>
                  <div><span>Kapster</span><strong>{ticketBarber}</strong></div>
                  <div><span>Layanan</span><strong>{ticketService}</strong></div>
                  <div><span>Tanggal</span><strong>{ticketDate}</strong></div>
                  <div><span>Waktu</span><strong>{ticketTime} WIB</strong></div>
                  <div><span>No. HP</span><strong>{liveActiveBooking.customer_phone}</strong></div>
                  {liveActiveBooking.customer_note && (
                    <div><span>Catatan</span><strong style={{ fontStyle: 'italic' }}>"{liveActiveBooking.customer_note}"</strong></div>
                  )}
                </div>

                {liveActiveBooking.status === 'completed' && (
                  <div
                    style={{
                      marginTop: '24px',
                      padding: '24px 20px',
                      background: 'rgba(28, 21, 16, 0.85)',
                      border: '1px solid #57402b',
                      borderRadius: '8px',
                      textAlign: 'center',
                    }}
                  >
                    {!liveActiveBooking.has_reviewed ? (
                      <form onSubmit={(e) => void handleReviewSubmit(e)}>
                        <span className="eyebrow" style={{ color: 'var(--gold-light)' }}>
                          FEEDBACK LAYANAN
                        </span>
                        <h4 style={{ margin: '8px 0 6px', fontSize: '18px', color: '#f5eee5' }}>
                          Bagaimana Pengalaman Cukurmu?
                        </h4>
                        <p style={{ color: '#b7a797', fontSize: '13px', marginBottom: '14px' }}>
                          Berikan penilaian terpisah untuk kapster dan toko setelah kunjungan Anda selesai.
                        </p>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                            gap: '12px',
                            marginBottom: '12px',
                            textAlign: 'left',
                          }}
                        >
                          <div
                            style={{
                              padding: '14px',
                              background: '#17110d',
                              border: '1px solid #493523',
                              borderRadius: '8px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '8px',
                            }}
                          >
                            <div>
                              <span
                                style={{
                                  display: 'block',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  color: '#c9a66b',
                                  letterSpacing: '0.8px',
                                  marginBottom: '4px',
                                }}
                              >
                                1. RATING &amp; KETERANGAN KAPSTER ({ticketBarber})
                              </span>
                              <small style={{ display: 'block', color: '#998a7b', fontSize: '11px' }}>
                                Kerapian, hasil cukur &amp; pelayanan kapster
                              </small>
                            </div>
                            <StarRatingInput value={reviewRating} onChange={setReviewRating} />
                            <textarea
                              rows={3}
                              placeholder={`Keterangan untuk Mas ${ticketBarber} (opsional)...`}
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '10px 12px',
                                background: '#100d0b',
                                border: '1px solid #57402b',
                                borderRadius: '6px',
                                color: '#f5eee5',
                                fontSize: '12.5px',
                                fontFamily: 'inherit',
                                boxSizing: 'border-box',
                                resize: 'vertical',
                              }}
                            />
                          </div>

                          <div
                            style={{
                              padding: '14px',
                              background: '#17110d',
                              border: '1px solid #493523',
                              borderRadius: '8px',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '8px',
                            }}
                          >
                            <div>
                              <span
                                style={{
                                  display: 'block',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  color: '#c9a66b',
                                  letterSpacing: '0.8px',
                                  marginBottom: '4px',
                                }}
                              >
                                2. RATING &amp; CATATAN TOKO (Cabang {ticketBranch})
                              </span>
                              <small style={{ display: 'block', color: '#998a7b', fontSize: '11px' }}>
                                Kebersihan, kenyamanan &amp; fasilitas cabang
                              </small>
                            </div>
                            <StarRatingInput value={reviewShopRating} onChange={setReviewShopRating} />
                            <textarea
                              rows={3}
                              placeholder={`Catatan untuk Cabang ${ticketBranch} (opsional)...`}
                              value={reviewShopComment}
                              onChange={(e) => setReviewShopComment(e.target.value)}
                              style={{
                                width: '100%',
                                padding: '10px 12px',
                                background: '#100d0b',
                                border: '1px solid #57402b',
                                borderRadius: '6px',
                                color: '#f5eee5',
                                fontSize: '12.5px',
                                fontFamily: 'inherit',
                                boxSizing: 'border-box',
                                resize: 'vertical',
                              }}
                            />
                          </div>
                        </div>

                        {reviewError && (
                          <div style={{ color: '#ef4444', fontSize: '12px', marginTop: '8px' }}>
                            {reviewError}
                          </div>
                        )}

                        <button
                          type="submit"
                          className="booking-next"
                          style={{ width: '100%', marginTop: '14px' }}
                          disabled={submittingReview}
                        >
                          {submittingReview ? 'Mengirim...' : 'Kirim Ulasan ★'}
                        </button>
                      </form>
                    ) : (
                      <div>
                        <div style={{ fontSize: '26px', color: '#22c55e', marginBottom: '6px' }}>
                          ✓
                        </div>
                        <h4 style={{ margin: '0 0 10px', color: '#f5eee5' }}>
                          Ulasan Terkirim
                        </h4>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))',
                            gap: '12px',
                            textAlign: 'left',
                            fontSize: '13px',
                            color: '#d1c4b7',
                          }}
                        >
                          <div style={{ padding: '10px 12px', background: '#17110d', borderRadius: '6px', border: '1px solid #3c2b1d' }}>
                            <span style={{ display: 'block', fontSize: '11px', color: '#998a7b' }}>
                              Rating Kapster ({ticketBarber})
                            </span>
                            <span style={{ color: '#fbbf24', fontSize: '17px', letterSpacing: '2px' }}>
                              {'★'.repeat(liveActiveBooking.review_rating || 5)}
                            </span>
                            {liveActiveBooking.review_comment && (
                              <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#cbbba8', fontStyle: 'italic' }}>
                                "{liveActiveBooking.review_comment}"
                              </p>
                            )}
                          </div>
                          <div style={{ padding: '10px 12px', background: '#17110d', borderRadius: '6px', border: '1px solid #3c2b1d' }}>
                            <span style={{ display: 'block', fontSize: '11px', color: '#998a7b' }}>
                              Rating Toko (Cabang {ticketBranch})
                            </span>
                            <span style={{ color: '#fbbf24', fontSize: '17px', letterSpacing: '2px' }}>
                              {'★'.repeat(liveActiveBooking.review_shop_rating || liveActiveBooking.review_rating || 5)}
                            </span>
                            {liveActiveBooking.review_shop_comment && (
                              <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#cbbba8', fontStyle: 'italic' }}>
                                "{liveActiveBooking.review_shop_comment}"
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
                  {liveActiveBooking.status !== 'completed' && (
                    <>
                      <button
                        type="button"
                        className="button"
                        onClick={() => {
                          setChatTargetBranch(liveActiveBooking.branch_id)
                          setChatOpen(true)
                        }}
                        style={{
                          textAlign: 'center',
                          background: '#b88b43',
                          color: '#111',
                          borderColor: '#b88b43',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                        }}
                      >
                        💬 Chat Admin Cabang {ticketBranch}
                      </button>

                      <button
                        type="button"
                        className="button button-outline"
                        onClick={() => void handleDirectCancelBooking(liveActiveBooking)}
                        style={{
                          textAlign: 'center',
                          borderColor: '#dc2626',
                          color: '#ef4444',
                          background: 'transparent',
                          fontSize: '13px',
                          cursor: 'pointer',
                        }}
                      >
                        ✕ Batalkan Reservasi Ini
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="booking-next"
                    onClick={handleNewBooking}
                  >
                    Buat Booking Baru
                  </button>
                </div>
              </motion.div>
            )}
          </>
        )}

        {activeTab === 'history' && (
          <section
            style={{
              background: '#17110d',
              border: '1px solid #493523',
              borderRadius: '12px',
              padding: '24px',
            }}
          >
            <div style={{ marginBottom: '20px' }}>
              <span className="eyebrow" style={{ color: '#c9a66b' }}>
                MY BOOKINGS HISTORY
              </span>
              <h2 style={{ margin: '4px 0 0', fontSize: '20px', color: '#f5eee5' }}>
                Seluruh Riwayat Reservasi Saya
              </h2>
            </div>

            {myBookingsList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#888' }}>
                Belum ada riwayat booking pada akun ini.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {myBookingsList.map((bk) => {
                  const bkBarber =
                    allBarbers.find((b) => b.id === bk.barber_id)?.name || 'Kapster'
                  const bkSummary = getBookingServiceSummary(bk, allServices)
                  const bkBranch =
                    branches.find((br) => br.id === bk.branch_id)?.name || bk.branch_id
                  const isBkActive = bk.status === 'pending' || bk.status === 'confirmed'
                  const bkDate = parseJakartaTimeParts(bk.starts_at)

                  return (
                    <div
                      key={bk.id}
                      style={{
                        padding: '16px',
                        background: '#1c1510',
                        border: isBkActive
                          ? '1px solid #c9a66b66'
                          : '1px solid #33261a',
                        borderRadius: '8px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '10px',
                          flexWrap: 'wrap',
                          gap: '8px',
                        }}
                      >
                        <div>
                          <strong style={{ color: '#c9a66b', fontSize: '15px' }}>
                            {bk.booking_code}
                          </strong>
                          <span style={{ margin: '0 8px', color: '#666' }}>·</span>
                          <span style={{ color: '#f5eee5', fontSize: '13px' }}>
                            Cabang {bkBranch}
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 10px',
                            borderRadius: '4px',
                            background:
                              bk.status === 'completed'
                                ? '#2e7d32'
                                : bk.status === 'confirmed'
                                ? '#15803d'
                                : bk.status === 'cancelled'
                                ? '#dc2626'
                                : '#b88b43',
                            color: '#fff',
                            textTransform: 'uppercase',
                          }}
                        >
                          {bk.status}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
                          gap: '8px',
                          fontSize: '12px',
                          color: '#bbb',
                          marginBottom: '12px',
                        }}
                      >
                        <div>
                          <span style={{ color: '#777' }}>Kapster: </span>
                          <strong>{bkBarber}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#777' }}>Layanan: </span>
                          <strong>{bkSummary.namesLabel || 'Grooming'}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#777' }}>Jadwal: </span>
                          <strong>{bkDate.dateStr} · {bkDate.timeLabel}</strong>
                        </div>
                        <div>
                          <span style={{ color: '#777' }}>Total Tarif: </span>
                          <strong style={{ color: '#c9a66b' }}>
                            Rp {bkSummary.totalPrice.toLocaleString('id-ID')}
                          </strong>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        {isBkActive && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                localStorage.setItem('cahaya_customer_active_booking_id', bk.id)
                                setActiveBookingId(bk.id)
                                setActiveTab('booking')
                              }}
                              style={{
                                padding: '6px 12px',
                                background: '#c9a66b',
                                color: '#111',
                                border: 'none',
                                borderRadius: '4px',
                                fontWeight: 'bold',
                                fontSize: '11px',
                                cursor: 'pointer',
                              }}
                            >
                              Lihat Tiket
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDirectCancelBooking(bk)}
                              style={{
                                padding: '6px 12px',
                                background: 'none',
                                color: '#ef4444',
                                border: '1px solid #ef4444',
                                borderRadius: '4px',
                                fontSize: '11px',
                                cursor: 'pointer',
                              }}
                            >
                              Batalkan
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setChatTargetBranch(bk.branch_id)
                            setChatOpen(true)
                          }}
                          style={{
                            padding: '6px 12px',
                            background: '#241a13',
                            color: '#ddd',
                            border: '1px solid #57402b',
                            borderRadius: '4px',
                            fontSize: '11px',
                            cursor: 'pointer',
                          }}
                        >
                          💬 Chat Cabang {bkBranch}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </main>

      <CustomerChatPopup
        currentCustomer={currentCustomer}
        isOpen={chatOpen}
        onOpenChange={(open) => {
          setChatOpen(open)
          if (!open) setChatTargetBranch(null)
        }}
        lockedBranchId={lockedChatBranch}
      />
    </div>
  )
}
