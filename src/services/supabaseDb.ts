// ==========================================
// CAHAYA BARBER - SUPABASE DATA REPOSITORY
// Menggantikan mockDb dengan query & mutasi langsung ke Supabase
// ==========================================

import { supabase } from '../supabase'

export type UserRole = 'owner' | 'admin' | 'kapster' | 'customer'

export type DbProfile = {
  id: string
  email: string | null
  full_name: string
  phone: string | null
  role: UserRole
  branch_id: string | null
  barber_id: string | null
  is_active: boolean
  created_at: string
}

export type DbBranch = {
  id: string
  name: string
  location: string
  description: string
  is_active: boolean
  booking_enabled: boolean
  closed_reason: string | null
  closed_updated_at: string | null
  created_at?: string
}

export type DbBarber = {
  id: string
  name: string
  branch_id: string
  phone: string | null
  photo_url: string | null
  description: string | null
  is_active: boolean
  is_archived: boolean
  archived_at: string | null
  created_at: string
}

export type DbAssignment = {
  id: string
  barber_id: string
  branch_id: string
  is_active: boolean
  created_at?: string
}

export type DbService = {
  id: string
  name: string
  description: string
  time: number
  price: number
  is_active: boolean
  is_archived: boolean
  archived_at: string | null
  created_at?: string
}

export type DbBooking = {
  id: string
  booking_code: string
  customer_id: string | null
  customer_name: string
  customer_phone: string
  customer_note: string | null
  branch_id: string
  barber_id: string
  service_id: string
  service_ids?: string[] | null
  starts_at: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'
  has_reviewed: boolean
  review_rating: number | null
  review_shop_rating?: number | null
  review_comment: string | null
  review_shop_comment?: string | null
  reviewed_at: string | null
  created_at: string
}

export type DbReview = {
  id: string
  booking_id: string | null
  booking_code: string | null
  customer_id: string | null
  customer_name: string
  branch_id: string
  barber_id: string
  barber_name: string
  service_name: string
  rating: number
  shop_rating?: number | null
  comment: string | null
  shop_comment?: string | null
  created_at: string
}

export type DbChatMessage = {
  id: string
  channel_type: 'customer_branch' | 'admin_owner'
  branch_id: string
  customer_id: string | null
  sender_type: 'customer' | 'admin' | 'owner'
  sender_id: string
  sender_name: string
  sender_phone: string | null
  message: string
  read: boolean
  created_at: string
}

export type CustomerChatThread = {
  customer_id: string
  customer_name: string
  customer_phone: string
  branch_id: string
  last_message: string
  last_message_at: string | null
  message_count: number
  unread_count: number
}

export type BarberRankingStat = {
  barber_id: string
  barber_name: string
  branch_id: string
  branch_name: string
  total_completed: number
  total_revenue: number
  avg_rating: number
  review_count: number
  rank: number
}

export type BookedSlot = {
  starts_at: string
  duration_minutes: number
}

export function normalizeRole(rawRole?: string | null): UserRole {
  switch ((rawRole || '').toLowerCase()) {
    case 'owner':
      return 'owner'
    case 'admin':
    case 'branch_admin':
      return 'admin'
    case 'kapster':
    case 'barber':
      return 'kapster'
    default:
      return 'customer'
  }
}

export function getBookingServiceSummary(
  booking: Pick<DbBooking, 'service_id' | 'service_ids'>,
  allServices: DbService[]
): {
  items: DbService[]
  namesLabel: string
  totalDuration: number
  totalPrice: number
} {
  const rawIds =
    booking.service_ids && booking.service_ids.length > 0
      ? booking.service_ids
      : [booking.service_id]
  const uniqueIds = Array.from(new Set(rawIds.filter(Boolean)))
  const items = uniqueIds
    .map((id) => allServices.find((s) => s.id === id))
    .filter((s): s is DbService => Boolean(s))

  const namesLabel =
    items.length > 0
      ? items.map((s) => s.name).join(', ')
      : booking.service_id
  const totalDuration =
    items.length > 0 ? items.reduce((acc, s) => acc + s.time, 0) : 30
  const totalPrice =
    items.length > 0 ? items.reduce((acc, s) => acc + s.price, 0) : 40000

  return {
    items,
    namesLabel,
    totalDuration,
    totalPrice,
  }
}

export function computeBarberRankings(
  barbers: DbBarber[],
  bookings: DbBooking[],
  services: DbService[],
  reviews: DbReview[],
  branches: DbBranch[],
  branchId?: string | null
): BarberRankingStat[] {
  const activeBarbers = barbers.filter((b) => !b.is_archived)
  const targetBarbers = branchId
    ? activeBarbers.filter((b) => b.branch_id === branchId)
    : activeBarbers

  const completedBookings = bookings.filter((b) => b.status === 'completed')

  const stats: BarberRankingStat[] = targetBarbers.map((barber) => {
    const barberCompleted = completedBookings.filter((b) => b.barber_id === barber.id)
    const totalRevenue = barberCompleted.reduce((acc, b) => {
      return acc + getBookingServiceSummary(b, services).totalPrice
    }, 0)

    const barberReviews = reviews.filter((r) => r.barber_id === barber.id)
    const avgRating =
      barberReviews.length > 0
        ? Number(
            (
              barberReviews.reduce((acc, r) => acc + r.rating, 0) /
              barberReviews.length
            ).toFixed(1)
          )
        : 0

    const branchName =
      branches.find((br) => br.id === barber.branch_id)?.name || barber.branch_id

    return {
      barber_id: barber.id,
      barber_name: barber.name,
      branch_id: barber.branch_id,
      branch_name: branchName,
      total_completed: barberCompleted.length,
      total_revenue: totalRevenue,
      avg_rating: avgRating,
      review_count: barberReviews.length,
      rank: 0,
    }
  })

  stats.sort((a, b) => {
    if (b.total_completed !== a.total_completed) {
      return b.total_completed - a.total_completed
    }
    if (b.total_revenue !== a.total_revenue) {
      return b.total_revenue - a.total_revenue
    }
    if (b.avg_rating !== a.avg_rating) {
      return b.avg_rating - a.avg_rating
    }
    return b.review_count - a.review_count
  })

  // Only assign ranking numbers to barbers who already have completed bookings or customer reviews
  let nextRank = 1
  return stats.map((s) => {
    const hasActivity = s.total_completed > 0 || s.review_count > 0
    if (!hasActivity) {
      return { ...s, rank: 0 }
    }
    const assigned = nextRank
    nextRank += 1
    return { ...s, rank: assigned }
  })
}

export function formatSupabaseAuthError(message?: string): string {
  const raw = (message || '').toLowerCase()
  if (raw.includes('email rate limit exceeded') || raw.includes('over_email_send_rate_limit')) {
    return 'Batas pengiriman email Supabase tercapai (rate limit). Nonaktifkan "Confirm email" di Supabase Dashboard -> Authentication -> Providers -> Email agar pendaftaran langsung aktif tanpa kirim email.'
  }
  if (raw.includes('invalid login credentials')) {
    return 'Email atau password salah. Pastikan akun sudah dibuat dan terkonfirmasi di Supabase.'
  }
  if (raw.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek inbox email Anda atau nonaktifkan "Confirm email" di Supabase Authentication.'
  }
  if (raw.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk Akun.'
  }
  if (raw.includes('profiles_phone_key')) {
    return 'Nomor WhatsApp ini sudah terdaftar pada akun lain.'
  }
  return message || 'Terjadi kesalahan autentikasi.'
}

export const supabaseDb = {
  // ==========================================
  // PROFILES & AUTH HELPERS
  // ==========================================
  async getProfileById(userId: string): Promise<DbProfile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      throw new Error(formatSupabaseAuthError(error.message))
    }
    if (!data) return null

    return {
      ...data,
      role: normalizeRole(data.role),
    } as DbProfile
  },

  async signUpCustomer(payload: {
    name: string
    phone: string
    email: string
    password: string
  }): Promise<{ needsEmailConfirmation: boolean; profile: DbProfile | null }> {
    const cleanName = payload.name.trim()
    const cleanPhone = payload.phone.trim()
    const cleanEmail = payload.email.trim().toLowerCase()

    if (!cleanName) throw new Error('Nama lengkap wajib diisi.')
    if (!cleanEmail) throw new Error('Email wajib diisi.')
    if (cleanPhone.replace(/\D/g, '').length < 9) {
      throw new Error('Nomor WhatsApp tidak valid (minimal 9 digit).')
    }
    if (!payload.password || payload.password.length < 6) {
      throw new Error('Password minimal 6 karakter.')
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: payload.password,
      options: {
        data: {
          full_name: cleanName,
          phone: cleanPhone,
          role: 'customer',
        },
      },
    })

    if (error) {
      throw new Error(formatSupabaseAuthError(error.message))
    }

    if (!data.user) {
      throw new Error('Gagal membuat akun pelanggan.')
    }

    if (!data.session) {
      return { needsEmailConfirmation: true, profile: null }
    }

    let profile = await this.getProfileById(data.user.id)
    if (!profile) {
      const { data: inserted, error: insertErr } = await supabase
        .from('profiles')
        .upsert({
          id: data.user.id,
          email: cleanEmail,
          full_name: cleanName,
          phone: cleanPhone,
          role: 'customer',
          is_active: true,
        })
        .select('*')
        .single()

      if (insertErr) throw new Error(insertErr.message)
      profile = {
        ...inserted,
        role: normalizeRole(inserted.role),
      } as DbProfile
    }

    return { needsEmailConfirmation: false, profile }
  },

  async signInWithEmail(email: string, password: string): Promise<DbProfile> {
    const cleanEmail = email.trim().toLowerCase()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    })

    if (error) {
      throw new Error(formatSupabaseAuthError(error.message) || 'Email atau password salah.')
    }
    if (!data.user) {
      throw new Error('Gagal masuk. Silakan coba kembali.')
    }

    const profile = await this.getProfileById(data.user.id)
    if (!profile) {
      await supabase.auth.signOut()
      throw new Error('Profil akun tidak ditemukan di tabel profiles.')
    }
    if (!profile.is_active) {
      await supabase.auth.signOut()
      throw new Error('Akun ini sedang dinonaktifkan.')
    }

    return profile
  },

  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut()
    if (error) throw new Error(error.message)
  },

  // ==========================================
  // BRANCHES
  // ==========================================
  async getBranches(): Promise<DbBranch[]> {
    const { data, error } = await supabase
      .from('branches')
      .select('*')
      .order('name', { ascending: true })

    if (error) throw new Error(error.message)
    return (data || []) as DbBranch[]
  },

  async updateBranchBookingStatus(
    branchId: string,
    bookingEnabled: boolean,
    closedReason?: string | null
  ): Promise<DbBranch> {
    const { data, error } = await supabase
      .from('branches')
      .update({
        booking_enabled: bookingEnabled,
        closed_reason: bookingEnabled
          ? null
          : closedReason?.trim() || 'Cabang sedang tutup sementara / hal urgent.',
        closed_updated_at: new Date().toISOString(),
      })
      .eq('id', branchId)
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as DbBranch
  },

  // ==========================================
  // SERVICES
  // ==========================================
  async getServices(): Promise<DbService[]> {
    const { data, error } = await supabase
      .from('services')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) throw new Error(error.message)
    return (data || []) as DbService[]
  },

  async addService(payload: {
    name: string
    description: string
    time: number
    price: number
  }): Promise<DbService> {
    const { data, error } = await supabase
      .from('services')
      .insert({
        name: payload.name.trim(),
        description: payload.description.trim(),
        time: Math.max(15, Number(payload.time) || 30),
        price: Math.max(0, Number(payload.price) || 0),
        is_active: true,
        is_archived: false,
        archived_at: null,
      })
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as DbService
  },

  async updateService(
    id: string,
    payload: {
      name: string
      description: string
      time: number
      price: number
    }
  ): Promise<DbService> {
    const { data, error } = await supabase
      .from('services')
      .update({
        name: payload.name.trim(),
        description: payload.description.trim(),
        time: Math.max(15, Number(payload.time) || 30),
        price: Math.max(0, Number(payload.price) || 0),
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as DbService
  },

  async toggleServiceStatus(id: string, currentIsActive: boolean): Promise<boolean> {
    const nextStatus = !currentIsActive
    const { error } = await supabase
      .from('services')
      .update({ is_active: nextStatus })
      .eq('id', id)

    if (error) throw new Error(error.message)
    return nextStatus
  },

  async archiveService(id: string): Promise<void> {
    const { error } = await supabase
      .from('services')
      .update({
        is_active: false,
        is_archived: true,
        archived_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) throw new Error(error.message)
  },

  async restoreService(id: string): Promise<void> {
    const { error } = await supabase
      .from('services')
      .update({
        is_active: true,
        is_archived: false,
        archived_at: null,
      })
      .eq('id', id)

    if (error) throw new Error(error.message)
  },

  async deleteServicePermanently(id: string): Promise<void> {
    const { error } = await supabase.from('services').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  // ==========================================
  // BARBERS & ASSIGNMENTS
  // ==========================================
  async getBarbers(): Promise<DbBarber[]> {
    const { data, error } = await supabase
      .from('barbers')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) throw new Error(error.message)
    return (data || []) as DbBarber[]
  },

  async getBarberById(barberId: string): Promise<DbBarber | null> {
    const { data, error } = await supabase
      .from('barbers')
      .select('*')
      .eq('id', barberId)
      .maybeSingle()

    if (error) throw new Error(error.message)
    return data as DbBarber | null
  },

  async getAssignments(): Promise<DbAssignment[]> {
    const { data, error } = await supabase
      .from('branch_barber_assignments')
      .select('*')

    if (error) throw new Error(error.message)
    return (data || []) as DbAssignment[]
  },

  async addBarber(payload: {
    name: string
    branch_id: string
    phone?: string | null
    photo_url?: string | null
    description?: string | null
  }): Promise<DbBarber> {
    const { data, error } = await supabase
      .from('barbers')
      .insert({
        name: payload.name.trim(),
        branch_id: payload.branch_id,
        phone: payload.phone?.trim() || null,
        photo_url: payload.photo_url?.trim() || null,
        description: payload.description?.trim() || null,
        is_active: true,
        is_archived: false,
        archived_at: null,
      })
      .select('*')
      .single()

    if (error) throw new Error(error.message)

    const { error: asgErr } = await supabase
      .from('branch_barber_assignments')
      .upsert(
        {
          barber_id: data.id,
          branch_id: payload.branch_id,
          is_active: true,
        },
        { onConflict: 'barber_id,branch_id' }
      )

    if (asgErr) {
      console.error('Failed to sync assignment:', asgErr.message)
    }

    return data as DbBarber
  },

  async updateBarber(
    id: string,
    payload: {
      name: string
      branch_id: string
      phone?: string | null
      photo_url?: string | null
      description?: string | null
    }
  ): Promise<DbBarber> {
    const { data, error } = await supabase
      .from('barbers')
      .update({
        name: payload.name.trim(),
        branch_id: payload.branch_id,
        phone: payload.phone?.trim() || null,
        photo_url: payload.photo_url?.trim() || null,
        description: payload.description?.trim() || null,
      })
      .eq('id', id)
      .select('*')
      .single()

    if (error) throw new Error(error.message)

    // Sinkronkan penugasan cabang (1 kapster = 1 cabang aktif)
    await supabase
      .from('branch_barber_assignments')
      .update({ is_active: false })
      .eq('barber_id', id)

    await supabase
      .from('branch_barber_assignments')
      .upsert(
        {
          barber_id: id,
          branch_id: payload.branch_id,
          is_active: true,
        },
        { onConflict: 'barber_id,branch_id' }
      )

    return data as DbBarber
  },

  async toggleBarberStatus(id: string, currentIsActive: boolean): Promise<boolean> {
    const nextStatus = !currentIsActive
    const { error } = await supabase
      .from('barbers')
      .update({ is_active: nextStatus })
      .eq('id', id)

    if (error) throw new Error(error.message)
    return nextStatus
  },

  async archiveBarber(id: string): Promise<void> {
    const { error } = await supabase
      .from('barbers')
      .update({
        is_active: false,
        is_archived: true,
        archived_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) throw new Error(error.message)

    await supabase
      .from('branch_barber_assignments')
      .update({ is_active: false })
      .eq('barber_id', id)
  },

  async restoreBarber(id: string, branchId: string): Promise<void> {
    const { error } = await supabase
      .from('barbers')
      .update({
        is_active: true,
        is_archived: false,
        archived_at: null,
      })
      .eq('id', id)

    if (error) throw new Error(error.message)

    await supabase
      .from('branch_barber_assignments')
      .upsert(
        {
          barber_id: id,
          branch_id: branchId,
          is_active: true,
        },
        { onConflict: 'barber_id,branch_id' }
      )
  },

  async deleteBarberPermanently(id: string): Promise<void> {
    const { error } = await supabase.from('barbers').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  // ==========================================
  // BOOKINGS & RPC GET_BOOKED_SLOTS
  // ==========================================
  async getBookedSlots(barberId: string, dateStr: string): Promise<BookedSlot[]> {
    if (!barberId || !dateStr) return []
    const { data, error } = await supabase.rpc('get_booked_slots', {
      p_barber_id: barberId,
      p_date: dateStr,
    })

    if (error) throw new Error(error.message)
    return (data || []) as BookedSlot[]
  },

  async getBookings(branchId?: string | null): Promise<DbBooking[]> {
    let query = supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false })

    if (branchId) {
      query = query.eq('branch_id', branchId)
    }

    const { data, error } = await query
    if (error) throw new Error(error.message)
    return (data || []) as DbBooking[]
  },

  async getBookingsByBarber(barberId: string): Promise<DbBooking[]> {
    if (!barberId) return []
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('barber_id', barberId)
      .order('starts_at', { ascending: false })

    if (error) throw new Error(error.message)
    return (data || []) as DbBooking[]
  },

  async getMyCustomerBookings(customerId: string): Promise<DbBooking[]> {
    if (!customerId) return []
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false })

    if (error) throw new Error(error.message)
    return (data || []) as DbBooking[]
  },

  async addCustomerBooking(payload: {
    customer_id: string
    customer_name: string
    customer_phone: string
    customer_note?: string | null
    branch_id: string
    barber_id: string
    service_ids: string[]
    starts_at: string
  }): Promise<DbBooking> {
    const uniqueServices = Array.from(new Set(payload.service_ids.filter(Boolean)))
    if (uniqueServices.length === 0) {
      throw new Error('Pilih minimal 1 layanan.')
    }

    const { data, error } = await supabase
      .from('bookings')
      .insert({
        booking_code: '',
        customer_id: payload.customer_id,
        customer_name: payload.customer_name.trim(),
        customer_phone: payload.customer_phone.trim(),
        customer_note: payload.customer_note?.trim() || null,
        branch_id: payload.branch_id,
        barber_id: payload.barber_id,
        service_id: uniqueServices[0],
        service_ids: uniqueServices,
        starts_at: payload.starts_at,
        status: 'pending',
      })
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as DbBooking
  },

  async updateBookingStatus(
    bookingId: string,
    nextStatus: DbBooking['status']
  ): Promise<DbBooking> {
    const { data, error } = await supabase
      .from('bookings')
      .update({ status: nextStatus })
      .eq('id', bookingId)
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as DbBooking
  },

  async cancelCustomerBooking(bookingId: string): Promise<void> {
    const { error } = await supabase.from('bookings').delete().eq('id', bookingId)
    if (error) throw new Error(error.message)
  },

  // ==========================================
  // REVIEWS
  // ==========================================
  async getReviews(branchId?: string | null): Promise<DbReview[]> {
    let query = supabase
      .from('reviews')
      .select('*')
      .order('created_at', { ascending: false })

    if (branchId) {
      query = query.eq('branch_id', branchId)
    }

    const { data, error } = await query
    if (error) throw new Error(error.message)
    return (data || []) as DbReview[]
  },

  async getReviewsByBarber(barberId: string): Promise<DbReview[]> {
    if (!barberId) return []
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .eq('barber_id', barberId)
      .order('created_at', { ascending: false })

    if (error) throw new Error(error.message)
    return (data || []) as DbReview[]
  },

  async submitBookingReview(payload: {
    booking: DbBooking
    customerId: string
    barberName: string
    serviceName: string
    rating: number
    shopRating: number
    comment?: string
    shopComment?: string
  }): Promise<DbReview> {
    const cleanRating = Math.min(5, Math.max(1, Math.round(payload.rating)))
    const cleanShopRating = Math.min(5, Math.max(1, Math.round(payload.shopRating)))
    const cleanComment = payload.comment?.trim() || ''
    const cleanShopComment = payload.shopComment?.trim() || ''

    const { data, error } = await supabase
      .from('reviews')
      .insert({
        booking_id: payload.booking.id,
        booking_code: payload.booking.booking_code,
        customer_id: payload.customerId,
        customer_name: payload.booking.customer_name,
        branch_id: payload.booking.branch_id,
        barber_id: payload.booking.barber_id,
        barber_name: payload.barberName,
        service_name: payload.serviceName,
        rating: cleanRating,
        shop_rating: cleanShopRating,
        comment: cleanComment,
        shop_comment: cleanShopComment,
      })
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as DbReview
  },

  // ==========================================
  // CHAT MESSAGES
  // ==========================================
  async getChatMessages(
    channelType: 'customer_branch' | 'admin_owner',
    branchId?: string,
    customerId?: string
  ): Promise<DbChatMessage[]> {
    let query = supabase
      .from('chat_messages')
      .select('*')
      .eq('channel_type', channelType)
      .order('created_at', { ascending: true })

    if (branchId) {
      query = query.eq('branch_id', branchId)
    }
    if (customerId) {
      query = query.eq('customer_id', customerId)
    }

    const { data, error } = await query
    if (error) throw new Error(error.message)
    return (data || []) as DbChatMessage[]
  },

  async getCustomerPrivateMessages(
    branchId: string,
    customerId: string
  ): Promise<DbChatMessage[]> {
    if (!branchId || !customerId) return []
    return this.getChatMessages('customer_branch', branchId, customerId)
  },

  async getCustomerChatThreads(branchId: string): Promise<CustomerChatThread[]> {
    const [messages, bookings] = await Promise.all([
      this.getChatMessages('customer_branch', branchId),
      this.getBookings(branchId),
    ])

    const threadMap = new Map<string, CustomerChatThread>()

    messages.forEach((msg) => {
      const custId = msg.customer_id
      if (!custId) return
      const isUnreadFromCustomer = msg.sender_type === 'customer' && !msg.read

      const existing = threadMap.get(custId)
      if (!existing) {
        threadMap.set(custId, {
          customer_id: custId,
          customer_name:
            msg.sender_type === 'customer' ? msg.sender_name : 'Pelanggan',
          customer_phone:
            msg.sender_type === 'customer' && msg.sender_phone
              ? msg.sender_phone
              : '-',
          branch_id: branchId,
          last_message: msg.message,
          last_message_at: msg.created_at,
          message_count: 1,
          unread_count: isUnreadFromCustomer ? 1 : 0,
        })
      } else {
        if (msg.sender_type === 'customer') {
          existing.customer_name = msg.sender_name
          if (msg.sender_phone) existing.customer_phone = msg.sender_phone
        }
        existing.last_message = msg.message
        existing.last_message_at = msg.created_at
        existing.message_count += 1
        if (isUnreadFromCustomer) existing.unread_count += 1
      }
    })

    bookings.forEach((bk) => {
      if (!bk.customer_id) return
      const existing = threadMap.get(bk.customer_id)
      if (!existing) {
        threadMap.set(bk.customer_id, {
          customer_id: bk.customer_id,
          customer_name: bk.customer_name,
          customer_phone: bk.customer_phone,
          branch_id: branchId,
          last_message: `Booking ${bk.booking_code} · Belum ada chat`,
          last_message_at: null,
          message_count: 0,
          unread_count: 0,
        })
      } else {
        if (existing.customer_name === 'Pelanggan') {
          existing.customer_name = bk.customer_name
        }
        if (existing.customer_phone === '-') {
          existing.customer_phone = bk.customer_phone
        }
      }
    })

    return Array.from(threadMap.values()).sort((a, b) => {
      if (a.last_message_at && b.last_message_at) {
        return (
          new Date(b.last_message_at).getTime() -
          new Date(a.last_message_at).getTime()
        )
      }
      if (a.last_message_at) return -1
      if (b.last_message_at) return 1
      return a.customer_name.localeCompare(b.customer_name)
    })
  },

  async sendChatMessage(payload: {
    channel_type: 'customer_branch' | 'admin_owner'
    branch_id: string
    customer_id?: string | null
    sender_type: 'customer' | 'admin' | 'owner'
    sender_id: string
    sender_name: string
    sender_phone?: string | null
    message: string
  }): Promise<DbChatMessage> {
    const cleanMsg = payload.message.trim()
    if (!cleanMsg) {
      throw new Error('Pesan tidak boleh kosong.')
    }

    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        channel_type: payload.channel_type,
        branch_id: payload.branch_id,
        customer_id: payload.customer_id || null,
        sender_type: payload.sender_type,
        sender_id: payload.sender_id,
        sender_name: payload.sender_name,
        sender_phone: payload.sender_phone || null,
        message: cleanMsg,
        read: false,
      })
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return data as DbChatMessage
  },

  async markCustomerBranchChatRead(
    branchId: string,
    customerId: string,
    readerRole: 'customer' | 'admin' | 'owner'
  ): Promise<void> {
    let query = supabase
      .from('chat_messages')
      .update({ read: true })
      .eq('channel_type', 'customer_branch')
      .eq('branch_id', branchId)
      .eq('customer_id', customerId)
      .eq('read', false)

    if (readerRole === 'customer') {
      query = query.in('sender_type', ['admin', 'owner'])
    } else {
      query = query.eq('sender_type', 'customer')
    }

    const { error } = await query
    if (error) {
      console.error('Failed to mark chat read:', error.message)
    }
  },

  async markAdminOwnerChatRead(
    branchId: string,
    readerRole: 'admin' | 'owner'
  ): Promise<void> {
    const targetSender = readerRole === 'owner' ? 'admin' : 'owner'
    const { error } = await supabase
      .from('chat_messages')
      .update({ read: true })
      .eq('channel_type', 'admin_owner')
      .eq('branch_id', branchId)
      .eq('sender_type', targetSender)
      .eq('read', false)

    if (error) {
      console.error('Failed to mark admin-owner chat read:', error.message)
    }
  },
}
