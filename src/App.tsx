import { useCallback, useMemo, useState, useEffect, type FormEvent, type MouseEvent } from 'react'
import { motion } from 'motion/react'
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom'

import AdminLogin from './components/admin/AdminLogin'
import AdminGuard from './components/admin/AdminGuard'
import AdminLayout from './components/admin/AdminLayout'
import AdminDashboard from './components/admin/AdminDashboard'
import BarberManagement from './components/admin/BarberManagement'
import { useAdminAuth } from './components/admin/AdminAuth'
import {
  AdminBookingsView,
  AdminServicesView,
  AdminReviewsView,
  AdminCustomerChatsView,
  AdminOwnerChatView,
  AdminBarberRankingsView,
} from './components/admin/AdminPlaceholderViews'
import KapsterGuard from './components/kapster/KapsterGuard'
import KapsterLayout from './components/kapster/KapsterLayout'
import {
  KapsterDashboardView,
  KapsterBookingsView,
  KapsterReviewsView,
  KapsterReportsView,
} from './components/kapster/KapsterViews'
import CustomerDashboard from './components/customer/CustomerDashboard'
import CustomerChatPopup from './components/customer/CustomerChatPopup'
import { useNotifications } from './components/common/NotificationProvider'
import { supabase } from './supabase'
import {
  supabaseDb,
  type DbBranch,
  type DbReview,
  type DbService,
} from './services/supabaseDb'

import './App.css'
import './Booking.css'

// ==========================================
// KONFIGURASI ANIMASI CAHAYA BARBER
// ==========================================

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: 'easeOut' as const },
  },
}

const stagger = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08 },
  },
}

type BranchDirectoryMeta = {
  address: string
  hours: string
  mapQuery: string
}

const BRANCH_DIRECTORY_META: Record<string, BranchDirectoryMeta> = {
  manislor: {
    address: 'Jl. Raya Manislor No. 45, Kec. Jalaksana, Kab. Kuningan, Jawa Barat 45554',
    hours: 'Setiap Hari · 09.00 – 21.00 WIB',
    mapQuery: 'Cahaya Barber Manislor Kuningan Jawa Barat',
  },
  jalaksana: {
    address: 'Jl. Raya Jalaksana No. 112, Kec. Jalaksana, Kab. Kuningan, Jawa Barat 45554',
    hours: 'Setiap Hari · 09.00 – 21.00 WIB',
    mapQuery: 'Cahaya Barber Jalaksana Kuningan Jawa Barat',
  },
  veteran: {
    address: 'Jl. Veteran No. 28, Purwawinangun, Kec. Kuningan, Kab. Kuningan, Jawa Barat 45511',
    hours: 'Setiap Hari · 09.00 – 21.00 WIB',
    mapQuery: 'Cahaya Barber Veteran Kuningan Jawa Barat',
  },
}

const FALLBACK_BRANCH_DIRS: Array<Pick<DbBranch, 'id' | 'name' | 'location'>> = [
  { id: 'manislor', name: 'Manislor', location: 'Cabang Manislor, Kuningan' },
  { id: 'jalaksana', name: 'Jalaksana', location: 'Cabang Jalaksana, Kuningan' },
  { id: 'veteran', name: 'Veteran', location: 'Cabang Veteran, Kuningan' },
]

function getBranchMeta(branch: Pick<DbBranch, 'id' | 'name' | 'location'>): BranchDirectoryMeta {
  const preset = BRANCH_DIRECTORY_META[branch.id]
  if (preset) return preset
  return {
    address: branch.location || `Cabang ${branch.name}, Kab. Kuningan`,
    hours: 'Setiap Hari · 09.00 – 21.00 WIB',
    mapQuery: `Cahaya Barber ${branch.name} ${branch.location || 'Kuningan'}`,
  }
}

// ==========================================
// LANDING PAGE PUBLIK
// ==========================================

function CustomerHome() {
  const navigate = useNavigate()
  const { user, profile, signOut, refreshProfile } = useAdminAuth()
  const { showAlert } = useNotifications()
  const [menuOpen, setMenuOpen] = useState(false)

  const currentCustomer = useMemo(() => {
    if (!user || !profile || profile.role !== 'customer') return null
    return {
      id: profile.id,
      name: profile.full_name,
      phone: profile.phone || '',
    }
  }, [user, profile])

  // Customer Auth Modal States
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authName, setAuthName] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authPhone, setAuthPhone] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authSuccess, setAuthSuccess] = useState('')
  const [redirectToDashboardAfterAuth, setRedirectToDashboardAfterAuth] =
    useState(false)

  // Public Data dari Supabase
  const [branches, setBranches] = useState<DbBranch[]>([])
  const [services, setServices] = useState<DbService[]>([])
  const [customerReviews, setCustomerReviews] = useState<DbReview[]>([])
  const [loadingPublicData, setLoadingPublicData] = useState(true)
  const [lockedActiveBranch, setLockedActiveBranch] = useState<string | null>(null)

  // Floating Chat Popup state
  const [chatOpen, setChatOpen] = useState(false)

  const loadPublicData = useCallback(async () => {
    try {
      const [branchRows, serviceRows, reviewRows] = await Promise.all([
        supabaseDb.getBranches(),
        supabaseDb.getServices(),
        supabaseDb.getReviews(),
      ])
      setBranches(branchRows)
      setServices(serviceRows.filter((s) => s.is_active && !s.is_archived))
      setCustomerReviews(reviewRows)
    } catch (err) {
      console.error('Failed to load public Supabase data:', err)
    } finally {
      setLoadingPublicData(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPublicData()
    }, 0)

    const channel = supabase
      .channel('public-landing-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'branches' }, () => {
        void loadPublicData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, () => {
        void loadPublicData()
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [loadPublicData])

  useEffect(() => {
    let active = true
    if (!currentCustomer) {
      return
    }
    void (async () => {
      try {
        const myBookings = await supabaseDb.getMyCustomerBookings(currentCustomer.id)
        const activeBk = myBookings.find(
          (b) => b.status === 'pending' || b.status === 'confirmed'
        )
        if (active) {
          setLockedActiveBranch(activeBk?.branch_id || null)
        }
      } catch {
        if (active) setLockedActiveBranch(null)
      }
    })()
    return () => {
      active = false
    }
  }, [currentCustomer])

  const effectiveLockedBranch = currentCustomer ? lockedActiveBranch : null

  const closeMenu = () => setMenuOpen(false)

  const openAuthModal = (
    mode: 'login' | 'register' = 'login',
    redirectAfter = false
  ) => {
    setAuthMode(mode)
    setAuthError('')
    setAuthSuccess('')
    setRedirectToDashboardAfterAuth(redirectAfter)
    setAuthModalOpen(true)
  }

  const handleBookingCtaClick = (
    e: MouseEvent<HTMLAnchorElement | HTMLButtonElement>,
    branchId?: string
  ) => {
    e.preventDefault()
    closeMenu()
    if (branchId) {
      const targetBr = branches.find((b) => b.id === branchId)
      if (targetBr && targetBr.booking_enabled === false) {
        void showAlert({
          title: 'Cabang Sedang Tutup',
          message: `Maaf, booking pelanggan untuk Cabang ${targetBr.name} sedang dinonaktifkan sementara.\nAlasan: ${
            targetBr.closed_reason || 'Cabang sedang tutup'
          }`,
          type: 'warning',
        })
        return
      }
      try {
        sessionStorage.setItem('cahaya_preselected_branch', branchId)
      } catch {
        // ignore
      }
    }

    if (!currentCustomer) {
      openAuthModal('login', true)
      return
    }

    navigate('/dashboard')
  }

  const handleCustomerLogin = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError('')
    setAuthSuccess('')
    setAuthSubmitting(true)
    try {
      const loggedProfile = await supabaseDb.signInWithEmail(authEmail, authPassword)
      if (loggedProfile.role !== 'customer') {
        await supabaseDb.signOut()
        throw new Error('Akun staf (Admin/Owner/Kapster) tidak dapat login di form pelanggan.')
      }
      await refreshProfile()
      setAuthSuccess(`Selamat datang kembali, ${loggedProfile.full_name}!`)
      setTimeout(() => {
        setAuthModalOpen(false)
        setAuthSuccess('')
        if (redirectToDashboardAfterAuth) {
          setRedirectToDashboardAfterAuth(false)
          navigate('/dashboard')
        }
      }, 650)
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal login.')
    } finally {
      setAuthSubmitting(false)
    }
  }

  const handleCustomerRegister = async (e: FormEvent) => {
    e.preventDefault()
    setAuthError('')
    setAuthSuccess('')
    setAuthSubmitting(true)
    try {
      const res = await supabaseDb.signUpCustomer({
        name: authName,
        email: authEmail,
        phone: authPhone,
        password: authPassword,
      })

      if (res.needsEmailConfirmation) {
        setAuthSuccess(
          'Pendaftaran berhasil! Silakan cek inbox email Anda untuk konfirmasi akun sebelum masuk.'
        )
        setAuthMode('login')
        setAuthPassword('')
        return
      }

      await refreshProfile()
      setAuthSuccess(
        `Pendaftaran berhasil! Selamat datang, ${res.profile?.full_name || authName}.`
      )
      setTimeout(() => {
        setAuthModalOpen(false)
        setAuthSuccess('')
        if (redirectToDashboardAfterAuth) {
          setRedirectToDashboardAfterAuth(false)
          navigate('/dashboard')
        }
      }, 750)
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mendaftar.')
    } finally {
      setAuthSubmitting(false)
    }
  }

  const handleCustomerLogout = async () => {
    try {
      await signOut()
      localStorage.removeItem('cahaya_customer_active_booking_id')
      setAuthPassword('')
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  return (
    <main>
      {/* ======================================
          NAVBAR PUBLIK RAPI
      ====================================== */}

      <motion.header
        className={`navbar ${menuOpen ? 'menu-open' : ''}`}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <a href="#home" className="logo" onClick={closeMenu}>
          <span>CAHAYA</span>
          <small>BARBER SHOP</small>
        </a>

        <nav className="nav-links" id="main-navigation">
          <a href="#home" onClick={closeMenu}>Beranda</a>
          <a href="#branches" onClick={closeMenu}>Cabang</a>
          <a href="#services" onClick={closeMenu}>Layanan</a>
          <a href="#reviews" onClick={closeMenu}>Ulasan</a>
          <a href="#contact" onClick={closeMenu}>Kontak</a>

          {currentCustomer ? (
            <>
              <Link
                to="/dashboard"
                className="mobile-booking"
                onClick={closeMenu}
              >
                Dashboard ({currentCustomer.name}) →
              </Link>
              <button
                type="button"
                className="mobile-nav-action"
                onClick={() => {
                  closeMenu()
                  void handleCustomerLogout()
                }}
                style={{ color: '#ef4444' }}
              >
                Keluar Akun
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="mobile-nav-action"
                onClick={() => {
                  closeMenu()
                  openAuthModal('login', false)
                }}
                style={{ color: '#c9a66b' }}
              >
                Login Pelanggan
              </button>
              <a
                href="#booking"
                className="mobile-booking"
                onClick={(e) => handleBookingCtaClick(e)}
              >
                Booking Sekarang →
              </a>
            </>
          )}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {currentCustomer ? (
            <div className="desktop-booking desktop-customer-pill">
              <Link
                to="/dashboard"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  textDecoration: 'none',
                  color: '#f5eee5',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
                title="Buka Dashboard Pelanggan"
              >
                <span
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: '#c9a66b',
                    color: '#1a120b',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  {currentCustomer.name.charAt(0).toUpperCase()}
                </span>
                <span>{currentCustomer.name}</span>
              </Link>

              <Link
                to="/dashboard"
                className="button button-small"
                style={{ padding: '6px 12px', fontSize: '11px' }}
              >
                Dashboard Booking
              </Link>

              <button
                type="button"
                onClick={handleCustomerLogout}
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  borderRadius: '6px',
                  color: '#f87171',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '6px 10px',
                }}
              >
                Keluar
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="button button-outline button-small desktop-booking"
                onClick={() => openAuthModal('login', false)}
                style={{ fontSize: '12px', padding: '7px 14px', borderColor: '#c9a66b' }}
              >
                Login Pelanggan
              </button>

              <a
                href="#booking"
                className="button button-small desktop-booking"
                onClick={(e) => handleBookingCtaClick(e)}
              >
                Booking Sekarang
              </a>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-button"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
        >
          <span className={`line line-one ${menuOpen ? 'active' : ''}`} />
          <span className={`line line-two ${menuOpen ? 'active' : ''}`} />
          <span className={`line line-three ${menuOpen ? 'active' : ''}`} />
        </button>
      </motion.header>

      {/* ======================================
          HERO
      ====================================== */}

      <section className="hero" id="home">
        <motion.div
          className="hero-content"
          variants={stagger}
          initial="hidden"
          animate="visible"
        >
          <motion.span className="eyebrow" variants={fadeUp}>
            THE ART OF GROOMING
          </motion.span>

          <motion.h1 variants={fadeUp}>
            LOOK SHARP.
            <br />
            <span>FEEL CONFIDENT.</span>
          </motion.h1>

          <motion.p variants={fadeUp}>
            Temukan gaya terbaikmu bersama Cahaya Barber.
            Nikmati layanan grooming profesional dengan
            pengalaman yang nyaman dan berkualitas.
          </motion.p>

          <motion.div className="hero-actions" variants={fadeUp}>
            <a
              href="#booking"
              className="button"
              onClick={(e) => handleBookingCtaClick(e)}
            >
              Booking Sekarang <span>→</span>
            </a>

            {currentCustomer ? (
              <Link to="/dashboard" className="button button-outline">
                📅 Buka Dashboard Saya
              </Link>
            ) : (
              <button
                type="button"
                className="button button-outline"
                onClick={() => openAuthModal('register', true)}
              >
                Daftar Pelanggan
              </button>
            )}
          </motion.div>

          <motion.div className="hero-note" variants={fadeUp}>
            <span>✦</span> PROFESSIONAL BARBER EXPERIENCE
          </motion.div>
        </motion.div>

        <motion.div
          className="hero-visual"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9 }}
        >
          <div className="visual-frame">
            <div className="visual-decoration">CB</div>

            <div className="visual-center">
              <span>✂</span>
              <h2>CAHAYA</h2>
              <p>BARBER SHOP</p>
            </div>

            <div className="visual-bottom">EST. CAHAYA BARBER</div>
          </div>
        </motion.div>
      </section>

      {/* ======================================
          INTRO
      ====================================== */}

      <section className="intro-strip">
        {[
          ['3 CABANG KUNINGAN', 'Manislor · Jalaksana · Veteran'],
          ['BUKA SETIAP HARI', '09.00 – 21.00 WIB'],
          ['MULTI-LAYANAN ONLINE', 'Booking cepat tanpa antre lama'],
        ].map(([title, description]) => (
          <div key={title}>
            <strong>{title}</strong>
            <span>{description}</span>
          </div>
        ))}
      </section>

      {/* ======================================
          BRANCHES (DENGAN ALAMAT, JAM BUKA & MAPS)
      ====================================== */}

      <section className="section" id="branches">
        <div className="section-heading">
          <span className="eyebrow">OUR LOCATIONS</span>

          <h2>Pilih Cabang &amp; Lokasi Kami</h2>

          <p>
            Kunjungi cabang Cahaya Barber terdekat di Kabupaten Kuningan.
            Lihat alamat lengkap, jam operasional, dan status booking aktif saat ini.
          </p>
        </div>

        {loadingPublicData && branches.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#998a7b', padding: '24px 0', fontSize: '13px' }}>
            Memuat daftar cabang Cahaya Barber...
          </div>
        ) : (
          <div className="branch-grid">
            {branches.map((branch, index) => {
              const isClosed = branch.booking_enabled === false
              const meta = getBranchMeta(branch)
              const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(meta.mapQuery)}`
              return (
                <article
                  className="branch-card"
                  key={branch.id}
                  style={isClosed ? { opacity: 0.78, borderColor: '#5b2b2b' } : undefined}
                >
                  <div className="branch-number">0{index + 1}</div>
                  <div className="branch-icon">{isClosed ? '⛔' : '⌖'}</div>

                  <div>
                    <span className={`branch-status-pill ${isClosed ? 'closed' : 'open'}`}>
                      {isClosed ? '● TUTUP SEMENTARA' : '● BOOKING TERSEDIA'}
                    </span>
                  </div>

                  <h3>Cabang {branch.name}</h3>
                  <p>{branch.description}</p>

                  <div className="branch-meta-list">
                    <div>
                      <strong style={{ color: 'var(--gold-light)' }}>Alamat:</strong>{' '}
                      {meta.address}
                    </div>
                    <div>
                      <strong style={{ color: 'var(--gold-light)' }}>Jam Buka:</strong>{' '}
                      {meta.hours}
                    </div>
                  </div>

                  <div className="branch-actions-row">
                    {isClosed ? (
                      <span
                        className="text-link"
                        style={{ color: '#f87171', cursor: 'not-allowed', opacity: 0.9 }}
                      >
                        Booking Tutup ({branch.closed_reason || 'Sementara'})
                      </span>
                    ) : (
                      <a
                        href="#booking"
                        className="text-link"
                        onClick={(e) => handleBookingCtaClick(e, branch.id)}
                      >
                        Booking Cabang Ini <span>→</span>
                      </a>
                    )}

                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="branch-map-link"
                    >
                      📍 Lihat Maps ↗
                    </a>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* ======================================
          SERVICES
      ====================================== */}

      <section className="services-section" id="services">
        <div className="section-heading">
          <span className="eyebrow">OUR SERVICES</span>

          <h2>Layanan Kami</h2>

          <p>
            Berbagai pilihan layanan grooming profesional. Anda bisa memilih lebih dari
            1 layanan sekaligus dalam satu kali reservasi.
          </p>
        </div>

        {loadingPublicData && services.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#998a7b', padding: '24px 0', fontSize: '13px' }}>
            Memuat daftar layanan grooming...
          </div>
        ) : services.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#998a7b', padding: '24px 0', fontSize: '13px' }}>
            Daftar layanan belum tersedia saat ini.
          </div>
        ) : (
          <div className="service-grid">
            {services.map((service, index) => {
              const startsFrom = service.description.toLowerCase().includes('mulai harga')
              return (
                <article className="service-card" key={service.id}>
                  <span className="service-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '16px',
                      gap: '10px',
                    }}
                  >
                    <span className="service-time">⏱ ± {service.time} menit</span>
                    <strong style={{ color: 'var(--gold)', fontSize: '15px', textAlign: 'right' }}>
                      {startsFrom ? 'Mulai ' : ''}Rp {service.price.toLocaleString('id-ID')}
                    </strong>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* ======================================
          KENAPA MEMILIH CAHAYA BARBER
      ====================================== */}

      <section className="section" id="why-us">
        <div className="section-heading">
          <span className="eyebrow">THE CAHAYA STANDARD</span>
          <h2>Kenapa Memilih Kami?</h2>
          <p>
            Standar pelayanan rapi, tepat waktu, dan nyaman di seluruh cabang Cahaya Barber.
          </p>
        </div>

        <div className="features-grid">
          <article className="feature-card">
            <div className="feature-card-icon">✂</div>
            <h3>Kapster Berpengalaman</h3>
            <p>
              Didukung 6 kapster terlatih di cabang Manislor, Jalaksana, dan Veteran sesuai
              gaya potongan pilihan Anda.
            </p>
          </article>
          <article className="feature-card">
            <div className="feature-card-icon">📅</div>
            <h3>Cek Slot Real-Time</h3>
            <p>
              Pantau jam kosong tiap kapster secara langsung sebelum datang sehingga bebas
              antre panjang.
            </p>
          </article>
          <article className="feature-card">
            <div className="feature-card-icon">✨</div>
            <h3>Multi-Layanan</h3>
            <p>
              Gabungkan beberapa layanan sekaligus dalam satu sesi booking dengan perhitungan
              durasi dan tarif otomatis.
            </p>
          </article>
          <article className="feature-card">
            <div className="feature-card-icon">💬</div>
            <h3>Live Chat Cabang</h3>
            <p>
              Hubungi admin cabang secara privat lewat tombol chat untuk konsultasi jadwal
              maupun kebutuhan khusus.
            </p>
          </article>
        </div>
      </section>

      {/* ======================================
          REVIEWS / TESTIMONIALS SECTION
      ====================================== */}
      <section
        className="section"
        id="reviews"
        style={{ background: '#120f0d' }}
      >
        <div className="section-heading">
          <span className="eyebrow">CUSTOMER STORIES</span>
          <h2>Apa Kata Pelanggan?</h2>
          <p>
            Pengalaman dan ulasan kepuasan asli dari pelanggan setia Cahaya Barber.
          </p>
        </div>

        {customerReviews.length === 0 ? (
          <div
            style={{
              maxWidth: '640px',
              margin: '0 auto',
              padding: '28px 22px',
              background: '#1c1510',
              border: '1px dashed #493523',
              borderRadius: '10px',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '26px', marginBottom: '10px', color: 'var(--gold)' }}>
              ★★★★★
            </div>
            <h3
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: '20px',
                color: '#f5eee5',
                margin: '0 0 8px',
              }}
            >
              Jadilah yang Pertama Memberikan Ulasan
            </h3>
            <p style={{ color: '#ad9d8d', fontSize: '13px', lineHeight: 1.7, margin: 0 }}>
              Setelah kunjungan selesai, pelanggan dapat memberikan rating dan ulasan
              langsung dari Dashboard Pelanggan untuk membantu pelanggan lain.
            </p>
          </div>
        ) : (
          <div
            style={{
              maxWidth: '1200px',
              margin: '0 auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
              gap: '20px',
            }}
          >
            {customerReviews.slice(0, 4).map((r) => (
              <div
                key={r.id}
                style={{
                  background: '#1c1510',
                  border: '1px solid #493523',
                  borderRadius: '8px',
                  padding: '24px',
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
                      gap: '8px',
                      flexWrap: 'wrap',
                      marginBottom: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ color: 'var(--gold)', fontSize: '12px', fontWeight: 700 }}>
                        ✂ Kapster: {'★'.repeat(r.rating)}
                      </div>
                      <div style={{ color: '#4ade80', fontSize: '12px', fontWeight: 700 }}>
                        🏪 Toko: {'★'.repeat(r.shop_rating ?? r.rating)}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '10px',
                        padding: '2px 8px',
                        borderRadius: '10px',
                        background: 'rgba(198, 155, 100, 0.15)',
                        color: 'var(--gold-light)',
                        border: '1px solid rgba(198, 155, 100, 0.3)',
                      }}
                    >
                      Cabang {r.branch_id.toUpperCase()}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
                    <p
                      style={{
                        color: '#d1c4b7',
                        fontSize: '12.5px',
                        lineHeight: 1.6,
                        fontStyle: 'italic',
                        margin: 0,
                      }}
                    >
                      <strong style={{ color: 'var(--gold)', fontStyle: 'normal' }}>Kapster: </strong>
                      {r.comment ? `"${r.comment}"` : 'Rating bintang tanpa keterangan tertulis.'}
                    </p>
                    {r.shop_comment && (
                      <p
                        style={{
                          color: '#c4d4c7',
                          fontSize: '12.5px',
                          lineHeight: 1.6,
                          fontStyle: 'italic',
                          margin: 0,
                        }}
                      >
                        <strong style={{ color: '#4ade80', fontStyle: 'normal' }}>Toko: </strong>
                        "{r.shop_comment}"
                      </p>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid #382718',
                    paddingTop: '14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <strong
                      style={{ color: '#f5eee5', fontSize: '13px', display: 'block' }}
                    >
                      {r.customer_name}
                    </strong>
                    <small style={{ color: '#8f7d6b', fontSize: '11px' }}>
                      Bersama {r.barber_name}
                    </small>
                  </div>
                  <span
                    style={{ color: '#25D366', fontSize: '10px', fontWeight: 700 }}
                  >
                    ✓ Verified
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ======================================
          BOOKING BANNER (MENGARAHKAN KE DASHBOARD KHUSUS PELANGGAN)
      ====================================== */}

      <section className="booking-banner" id="booking">
        <span className="eyebrow">YOUR NEXT LOOK STARTS HERE</span>
        <h2>Ready for a Fresh Look?</h2>
        <p>
          {currentCustomer
            ? `Halo ${currentCustomer.name}, buka Dashboard Pelanggan untuk memesan jadwal, melihat tiket aktif, dan memantau riwayat Anda.`
            : 'Masuk atau daftar akun pelanggan untuk memilih cabang, kapster, dan jadwal kunjunganmu secara online.'}
        </p>
        <div
          style={{
            display: 'flex',
            gap: '12px',
            justifyContent: 'center',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className="button"
            onClick={(e) => handleBookingCtaClick(e)}
          >
            {currentCustomer ? 'Buka Dashboard Booking →' : 'Booking Sekarang →'}
          </button>
          {!currentCustomer && (
            <button
              type="button"
              className="button button-outline"
              onClick={() => openAuthModal('register', true)}
            >
              Daftar Akun Baru
            </button>
          )}
        </div>
      </section>

      {/* ======================================
          MODAL AUTH PELANGGAN (LOGIN & REGISTER)
      ====================================== */}
      {authModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(8px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            style={{
              background: '#1c1510',
              border: '1px solid #57402b',
              borderRadius: '12px',
              maxWidth: '440px',
              width: '100%',
              maxHeight: 'calc(100dvh - 28px)',
              overflowY: 'auto',
              padding: 'clamp(18px, 4vw, 28px)',
              boxShadow: '0 20px 40px rgba(0,0,0,0.8)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* TABS */}
            <div
              style={{
                display: 'flex',
                borderBottom: '1px solid #443527',
                marginBottom: '20px',
                gap: '8px',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login')
                  setAuthError('')
                  setAuthSuccess('')
                }}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: 'none',
                  border: 'none',
                  borderBottom: authMode === 'login' ? '2px solid #c9a66b' : 'none',
                  color: authMode === 'login' ? '#c9a66b' : '#998a7b',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                Masuk Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setAuthError('')
                  setAuthSuccess('')
                }}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: 'none',
                  border: 'none',
                  borderBottom:
                    authMode === 'register' ? '2px solid #c9a66b' : 'none',
                  color: authMode === 'register' ? '#c9a66b' : '#998a7b',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                Daftar Baru
              </button>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <span className="eyebrow" style={{ color: '#c9a66b' }}>
                {authMode === 'login' ? 'CUSTOMER ACCESS' : 'NEW REGISTRATION'}
              </span>
              <h3 style={{ margin: '4px 0', color: '#f5eee5', fontSize: '20px' }}>
                {authMode === 'login'
                  ? 'Masuk ke Akun Pelanggan'
                  : 'Daftar Akun Pelanggan'}
              </h3>
              <p style={{ color: '#aaa', fontSize: '12px', margin: 0 }}>
                {authMode === 'login'
                  ? 'Masuk untuk mengakses Dashboard Pelanggan & membuat reservasi.'
                  : 'Satu akun unik untuk satu nama dan satu nomor WhatsApp.'}
              </p>
            </div>

            {authError && (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.1)',
                  border: '1px solid #ef4444',
                  borderRadius: '6px',
                  color: '#ef4444',
                  padding: '10px 12px',
                  fontSize: '12px',
                  marginBottom: '14px',
                }}
              >
                {authError}
              </div>
            )}

            {authSuccess && (
              <div
                style={{
                  background: 'rgba(34, 197, 94, 0.1)',
                  border: '1px solid #22c55e',
                  borderRadius: '6px',
                  color: '#22c55e',
                  padding: '10px 12px',
                  fontSize: '12px',
                  marginBottom: '14px',
                }}
              >
                {authSuccess}
              </div>
            )}

            <form
              onSubmit={(e) =>
                void (authMode === 'login'
                  ? handleCustomerLogin(e)
                  : handleCustomerRegister(e))
              }
            >
              {authMode === 'register' && (
                <div style={{ marginBottom: '14px' }}>
                  <label
                    style={{
                      display: 'block',
                      color: '#b7a797',
                      fontSize: '12px',
                      marginBottom: '6px',
                    }}
                  >
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    disabled={authSubmitting}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      background: '#100d0b',
                      border: '1px solid #57402b',
                      borderRadius: '6px',
                      color: '#f5eee5',
                      fontSize: '13px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}

              <div style={{ marginBottom: '14px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#b7a797',
                    fontSize: '12px',
                    marginBottom: '6px',
                  }}
                >
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="Contoh: pelanggan@gmail.com"
                  disabled={authSubmitting}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    background: '#100d0b',
                    border: '1px solid #57402b',
                    borderRadius: '6px',
                    color: '#f5eee5',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {authMode === 'register' && (
                <div style={{ marginBottom: '14px' }}>
                  <label
                    style={{
                      display: 'block',
                      color: '#b7a797',
                      fontSize: '12px',
                      marginBottom: '6px',
                    }}
                  >
                    Nomor WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    disabled={authSubmitting}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      background: '#100d0b',
                      border: '1px solid #57402b',
                      borderRadius: '6px',
                      color: '#f5eee5',
                      fontSize: '13px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              )}

              <div style={{ marginBottom: '18px' }}>
                <label
                  style={{
                    display: 'block',
                    color: '#b7a797',
                    fontSize: '12px',
                    marginBottom: '6px',
                  }}
                >
                  Password *
                </label>
                <input
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  disabled={authSubmitting}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    background: '#100d0b',
                    border: '1px solid #57402b',
                    borderRadius: '6px',
                    color: '#f5eee5',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => setAuthModalOpen(false)}
                  disabled={authSubmitting}
                  style={{ flex: 1, padding: '10px' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="button"
                  disabled={authSubmitting}
                  style={{ flex: 2, padding: '10px' }}
                >
                  {authSubmitting
                    ? 'Memproses...'
                    : authMode === 'login'
                    ? 'Masuk Sekarang →'
                    : 'Daftar Akun →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP CHAT BULAT POJOK KANAN BAWAH SAJA */}
      <CustomerChatPopup
        currentCustomer={currentCustomer}
        isOpen={chatOpen}
        onOpenChange={setChatOpen}
        lockedBranchId={effectiveLockedBranch}
        onRequireAuth={() => openAuthModal('login', false)}
      />

      {/* ======================================
          FOOTER & ALAMAT LENGKAP
      ====================================== */}

      <footer id="contact">
        <div className="footer-grid">
          <div className="footer-col">
            <div className="logo">
              <span>CAHAYA</span>
              <small>BARBER SHOP</small>
            </div>
            <p>
              Pengalaman grooming pria modern dan rapi dengan kapster berpengalaman di
              Kabupaten Kuningan. Pesan jadwal Anda secara online tanpa antre lama.
            </p>
            <p style={{ color: 'var(--gold-light)', fontSize: '12px', marginTop: '6px' }}>
              🕒 Buka Setiap Hari · 09.00 – 21.00 WIB
            </p>
          </div>

          <div className="footer-col">
            <h4>ALAMAT CABANG KAMI</h4>
            <div className="footer-branch-list">
              {(branches.length > 0 ? branches : FALLBACK_BRANCH_DIRS).map((branch) => {
                const meta = getBranchMeta(branch)
                const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(meta.mapQuery)}`
                return (
                  <div className="footer-branch-item" key={branch.id}>
                    <strong>Cabang {branch.name}</strong>
                    <span>{meta.address}</span>
                    <a
                      href={mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'inline-block',
                        marginTop: '5px',
                        color: 'var(--gold)',
                        fontSize: '11px',
                        fontWeight: 700,
                      }}
                    >
                      📍 Buka di Google Maps ↗
                    </a>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="footer-col">
            <h4>NAVIGASI CEPAT</h4>
            <div className="footer-links">
              <a href="#home">Beranda</a>
              <a href="#branches">Cabang &amp; Alamat</a>
              <a href="#services">Layanan &amp; Tarif</a>
              <a href="#why-us">Keunggulan Kami</a>
              <a href="#reviews">Ulasan Pelanggan</a>
              <button
                type="button"
                onClick={(e) => handleBookingCtaClick(e)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  color: 'var(--gold-light)',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Booking Online →
              </button>
              <button
                type="button"
                onClick={() => (currentCustomer ? setChatOpen(true) : openAuthModal('login', false))}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  color: '#cbbba8',
                  cursor: 'pointer',
                }}
              >
                💬 Live Chat Admin Cabang
              </button>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <small>© 2026 Cahaya Barber Shop · Kabupaten Kuningan. All rights reserved.</small>
          <small>Manislor · Jalaksana · Veteran</small>
        </div>
      </footer>
    </main>
  )
}

export default function App() {
  return (
    <Routes>
      {/* LANDING PAGE PUBLIK */}
      <Route path="/" element={<CustomerHome />} />

      {/* DASHBOARD KHUSUS PELANGGAN */}
      <Route path="/dashboard" element={<CustomerDashboard />} />

      {/* LOGIN STAFF (ADMIN, OWNER, KAPSTER) */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/kapster/login" element={<AdminLogin />} />

      {/* HALAMAN ADMIN & OWNER YANG DILINDUNGI */}
      <Route element={<AdminGuard />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/barbers" element={<BarberManagement />} />
          <Route path="/admin/bookings" element={<AdminBookingsView />} />
          <Route path="/admin/services" element={<AdminServicesView />} />
          <Route path="/admin/schedules" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/reviews" element={<AdminReviewsView />} />
          <Route path="/admin/customer-chats" element={<AdminCustomerChatsView />} />
          <Route path="/admin/owner-chat" element={<AdminOwnerChatView />} />
          <Route path="/admin/rankings" element={<AdminBarberRankingsView />} />
        </Route>
      </Route>

      {/* HALAMAN PRIVAT KAPSTER YANG DILINDUNGI */}
      <Route element={<KapsterGuard />}>
        <Route element={<KapsterLayout />}>
          <Route path="/kapster/dashboard" element={<KapsterDashboardView />} />
          <Route path="/kapster/bookings" element={<KapsterBookingsView />} />
          <Route path="/kapster/reviews" element={<KapsterReviewsView />} />
          <Route path="/kapster/reports" element={<KapsterReportsView />} />
        </Route>
      </Route>

      {/* REDIRECT */}
      <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
      <Route path="/kapster" element={<Navigate to="/kapster/login" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
