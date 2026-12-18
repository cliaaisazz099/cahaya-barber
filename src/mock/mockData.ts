// ==========================================
// CAHAYA BARBER - MOCK DATA & LOCAL STORE
// Mode Demo Standalone (Aman dari Supabase Asli)
// ==========================================

export type MockUser = {
  id: string
  email: string
  full_name: string
  role: 'admin' | 'owner' | 'kapster'
  branch_id: string | null
  barber_id?: string | null
  is_active: boolean
}

export type MockBranch = {
  id: string
  name: string
  location: string
  description: string
  is_active: boolean
  booking_enabled: boolean
  closed_reason?: string | null
  closed_updated_at?: string | null
}

export type MockBarber = {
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

export type MockAssignment = {
  id: string
  barber_id: string
  branch_id: string
  is_active: boolean
}

export type MockCustomer = {
  id: string
  name: string
  phone: string
  email?: string
  password: string
  created_at: string
}

export type MockChatMessage = {
  id: string
  channel_type: 'customer_branch' | 'admin_owner'
  branch_id: string
  customer_id?: string
  sender_type: 'customer' | 'admin' | 'owner'
  sender_id: string
  sender_name: string
  sender_phone?: string
  message: string
  created_at: string
  read: boolean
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

export type MockBooking = {
  id: string
  customer_id?: string
  booking_code: string
  customer_name: string
  customer_phone: string
  customer_note: string | null
  branch_id: string
  barber_id: string
  service_id: string
  starts_at: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'
  created_at: string
  has_reviewed?: boolean
  review_rating?: number
  review_comment?: string | null
  reviewed_at?: string
}

export interface MockReview {
  id: string
  booking_id?: string
  booking_code?: string
  customer_name: string
  branch_id: string
  barber_id: string
  barber_name: string
  service_name: string
  rating: number
  comment?: string
  created_at: string
}

export type MockService = {
  id: string
  name: string
  description: string
  time: number
  price: number
  is_active: boolean
  is_archived: boolean
  archived_at: string | null
}

// ==========================================
// DAFTAR AKUN DEMO
// ==========================================

export const DEMO_USERS: (MockUser & { password: string })[] = [
  {
    id: 'user-owner',
    email: 'owner@cahayabarber.com',
    password: 'Owner99.',
    full_name: 'Yayat Nurhidayat (Owner)',
    role: 'owner',
    branch_id: null,
    is_active: true,
  },
  {
    id: 'user-admin-manislor',
    email: 'admin.manislor@cahayabarber.com',
    password: 'Admin99.',
    full_name: 'Budi (Admin)',
    role: 'admin',
    branch_id: 'manislor',
    is_active: true,
  },
  {
    id: 'user-admin-jalaksana',
    email: 'admin.jalaksana@cahayabarber.com',
    password: 'Admin99.',
    full_name: 'Eka (Admin)',
    role: 'admin',
    branch_id: 'jalaksana',
    is_active: true,
  },
  {
    id: 'user-admin-veteran',
    email: 'admin.veteran@cahayabarber.com',
    password: 'Admin99.',
    full_name: 'Ilham (Admin)',
    role: 'admin',
    branch_id: 'veteran',
    is_active: true,
  },
  // 6 AKUN KAPSTER (MASING-MASING PUNYA AKUN SENDIRI)
  {
    id: 'user-kapster-1',
    email: 'kapster.budi@cahayabarber.com',
    password: 'Kapster99.',
    full_name: 'Budi',
    role: 'kapster',
    branch_id: 'manislor',
    barber_id: 'barber-1',
    is_active: true,
  },
  {
    id: 'user-kapster-2',
    email: 'kapster.agus@cahayabarber.com',
    password: 'Kapster99.',
    full_name: 'Agus',
    role: 'kapster',
    branch_id: 'manislor',
    barber_id: 'barber-2',
    is_active: true,
  },
  {
    id: 'user-kapster-3',
    email: 'kapster.eka@cahayabarber.com',
    password: 'Kapster99.',
    full_name: 'Eka',
    role: 'kapster',
    branch_id: 'jalaksana',
    barber_id: 'barber-3',
    is_active: true,
  },
  {
    id: 'user-kapster-4',
    email: 'kapster.heri@cahayabarber.com',
    password: 'Kapster99.',
    full_name: 'Heri',
    role: 'kapster',
    branch_id: 'jalaksana',
    barber_id: 'barber-4',
    is_active: true,
  },
  {
    id: 'user-kapster-5',
    email: 'kapster.ilham@cahayabarber.com',
    password: 'Kapster99.',
    full_name: 'Ilham',
    role: 'kapster',
    branch_id: 'veteran',
    barber_id: 'barber-5',
    is_active: true,
  },
  {
    id: 'user-kapster-6',
    email: 'kapster.taufik@cahayabarber.com',
    password: 'Kapster99.',
    full_name: 'Taufik',
    role: 'kapster',
    branch_id: 'veteran',
    barber_id: 'barber-6',
    is_active: true,
  },
]

// ==========================================
// SEED DATA AWAL
// ==========================================

const INITIAL_BRANCHES: MockBranch[] = [
  {
    id: 'manislor',
    name: 'Manislor',
    location: 'Cabang Manislor, Kuningan',
    description: 'Pengalaman grooming terbaik di cabang Manislor.',
    is_active: true,
    booking_enabled: true,
    closed_reason: null,
    closed_updated_at: null,
  },
  {
    id: 'jalaksana',
    name: 'Jalaksana',
    location: 'Cabang Jalaksana, Kuningan',
    description: 'Pelayanan profesional untuk penampilan terbaik.',
    is_active: true,
    booking_enabled: true,
    closed_reason: null,
    closed_updated_at: null,
  },
  {
    id: 'veteran',
    name: 'Veteran',
    location: 'Cabang Veteran, Kuningan',
    description: 'Temukan gaya rambut sesuai karaktermu.',
    is_active: true,
    booking_enabled: true,
    closed_reason: null,
    closed_updated_at: null,
  },
]

const INITIAL_SERVICES: MockService[] = [
  {
    id: 'haircut',
    name: 'Classic Haircut',
    description: 'Potong rambut sesuai gaya pilihanmu + cuci + styling pomade.',
    time: 30,
    price: 40000,
    is_active: true,
    is_archived: false,
    archived_at: null,
  },
  {
    id: 'coloring',
    name: 'Hair Coloring',
    description: 'Layanan pewarnaan rambut profesional berkualitas tinggi.',
    time: 45,
    price: 120000,
    is_active: true,
    is_archived: false,
    archived_at: null,
  },
  {
    id: 'perm',
    name: 'Textured Perm',
    description: 'Ciptakan gelombang rambut alami ala Korean hairstyle.',
    time: 45,
    price: 150000,
    is_active: true,
    is_archived: false,
    archived_at: null,
  },
  {
    id: 'down-perm',
    name: 'Down Perm',
    description: 'Penataan rambut samping agar lebih rapi dan tidak mekar.',
    time: 45,
    price: 90000,
    is_active: true,
    is_archived: false,
    archived_at: null,
  },
  {
    id: 'massage',
    name: 'Head & Shoulder Massage',
    description: 'Relaksasi total dengan pijat kepala dan pundak aromaterapi.',
    time: 30,
    price: 35000,
    is_active: true,
    is_archived: false,
    archived_at: null,
  },
  {
    id: 'hair-spa',
    name: 'Traditional Hair Spa',
    description: 'Perawatan relaksasi kulit kepala dan creambath herbal tradisional (Menu Musiman Diarsipkan).',
    time: 40,
    price: 65000,
    is_active: false,
    is_archived: true,
    archived_at: new Date(Date.now() - 7 * 86400000).toISOString(),
  },
]

const INITIAL_BARBERS: MockBarber[] = [
  {
    id: 'barber-1',
    name: 'Budi',
    branch_id: 'manislor',
    phone: '081234567891',
    photo_url: null,
    description: 'Kapster Cabang Manislor',
    is_active: true,
    is_archived: false,
    archived_at: null,
    created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
  },
  {
    id: 'barber-2',
    name: 'Agus',
    branch_id: 'manislor',
    phone: '082198765432',
    photo_url: null,
    description: 'Kapster Cabang Manislor',
    is_active: true,
    is_archived: false,
    archived_at: null,
    created_at: new Date(Date.now() - 25 * 86400000).toISOString(),
  },
  {
    id: 'barber-3',
    name: 'Eka',
    branch_id: 'jalaksana',
    phone: '085712344321',
    photo_url: null,
    description: 'Kapster Cabang Jalaksana',
    is_active: true,
    is_archived: false,
    archived_at: null,
    created_at: new Date(Date.now() - 20 * 86400000).toISOString(),
  },
  {
    id: 'barber-4',
    name: 'Heri',
    branch_id: 'jalaksana',
    phone: '085723456789',
    photo_url: null,
    description: 'Kapster Cabang Jalaksana',
    is_active: true,
    is_archived: false,
    archived_at: null,
    created_at: new Date(Date.now() - 18 * 86400000).toISOString(),
  },
  {
    id: 'barber-5',
    name: 'Ilham',
    branch_id: 'veteran',
    phone: '087855667788',
    photo_url: null,
    description: 'Kapster Cabang Veteran',
    is_active: true,
    is_archived: false,
    archived_at: null,
    created_at: new Date(Date.now() - 15 * 86400000).toISOString(),
  },
  {
    id: 'barber-6',
    name: 'Taufik',
    branch_id: 'veteran',
    phone: '081399887766',
    photo_url: null,
    description: 'Kapster Cabang Veteran',
    is_active: true,
    is_archived: false,
    archived_at: null,
    created_at: new Date(Date.now() - 12 * 86400000).toISOString(),
  },
]

const INITIAL_ASSIGNMENTS: MockAssignment[] = [
  { id: 'asg-1', barber_id: 'barber-1', branch_id: 'manislor', is_active: true },
  { id: 'asg-2', barber_id: 'barber-2', branch_id: 'manislor', is_active: true },
  { id: 'asg-3', barber_id: 'barber-3', branch_id: 'jalaksana', is_active: true },
  { id: 'asg-4', barber_id: 'barber-4', branch_id: 'jalaksana', is_active: true },
  { id: 'asg-5', barber_id: 'barber-5', branch_id: 'veteran', is_active: true },
  { id: 'asg-6', barber_id: 'barber-6', branch_id: 'veteran', is_active: true },
]

function generateInitialBookings(): MockBooking[] {
  const now = new Date()
  const todayStr = (hours: number, mins: number) => {
    const d = new Date(now)
    d.setHours(hours, mins, 0, 0)
    return d.toISOString()
  }
  const pastDayStr = (daysAgo: number, hours: number, mins: number) => {
    const d = new Date(now.getTime() - daysAgo * 86400000)
    d.setHours(hours, mins, 0, 0)
    return d.toISOString()
  }

  return [
    // Cabang Manislor - Budi (barber-1)
    {
      id: 'book-1',
      booking_code: 'CB-MN-261115-01',
      customer_name: 'Aditya Pratama',
      customer_phone: '081234112233',
      customer_note: 'Mohon rapikan bagian samping dan kumis tipis.',
      branch_id: 'manislor',
      barber_id: 'barber-1',
      service_id: 'haircut',
      starts_at: todayStr(10, 30),
      status: 'completed',
      created_at: todayStr(8, 0),
    },
    {
      id: 'book-sample-completed',
      booking_code: 'CB-MN-261115-99',
      customer_name: 'Galih Ramadhani',
      customer_phone: '081234567000',
      customer_note: 'Layanan baru saja selesai. Siap mengisi rating & ulasan.',
      branch_id: 'manislor',
      barber_id: 'barber-1',
      service_id: 'haircut',
      starts_at: todayStr(11, 0),
      status: 'completed',
      created_at: todayStr(10, 0),
      has_reviewed: false,
    },
    {
      id: 'book-budi-hist-1',
      booking_code: 'CB-MN-261114-01',
      customer_name: 'Dimas Anggara',
      customer_phone: '081299887766',
      customer_note: 'Fade cut rapi.',
      branch_id: 'manislor',
      barber_id: 'barber-1',
      service_id: 'haircut',
      starts_at: pastDayStr(1, 14, 0),
      status: 'completed',
      created_at: pastDayStr(1, 12, 0),
      has_reviewed: true,
      review_rating: 5,
    },
    {
      id: 'book-budi-hist-2',
      booking_code: 'CB-MN-261113-02',
      customer_name: 'Rendy Kurniawan',
      customer_phone: '087811223344',
      customer_note: null,
      branch_id: 'manislor',
      barber_id: 'barber-1',
      service_id: 'perm',
      starts_at: pastDayStr(2, 16, 0),
      status: 'completed',
      created_at: pastDayStr(2, 11, 0),
    },

    // Cabang Manislor - Agus (barber-2)
    {
      id: 'book-2',
      booking_code: 'CB-MN-261115-02',
      customer_name: 'Kevin Sanjaya',
      customer_phone: '085799881122',
      customer_note: 'Ingin model Korean Perm alami jangan terlalu keriting.',
      branch_id: 'manislor',
      barber_id: 'barber-2',
      service_id: 'perm',
      starts_at: todayStr(13, 0),
      status: 'confirmed',
      created_at: todayStr(9, 15),
    },
    {
      id: 'book-agus-hist-1',
      booking_code: 'CB-MN-261110-01',
      customer_name: 'Aditya Nugraha',
      customer_phone: '081288776655',
      customer_note: 'Styling pomade rapi.',
      branch_id: 'manislor',
      barber_id: 'barber-2',
      service_id: 'haircut',
      starts_at: pastDayStr(5, 15, 0),
      status: 'completed',
      created_at: pastDayStr(5, 10, 0),
      has_reviewed: true,
      review_rating: 4,
    },
    {
      id: 'book-agus-hist-2',
      booking_code: 'CB-MN-261112-03',
      customer_name: 'Faisal Akbar',
      customer_phone: '081344556677',
      customer_note: null,
      branch_id: 'manislor',
      barber_id: 'barber-2',
      service_id: 'massage',
      starts_at: pastDayStr(3, 17, 0),
      status: 'completed',
      created_at: pastDayStr(3, 14, 0),
    },

    // Cabang Jalaksana - Eka (barber-3)
    {
      id: 'book-3',
      booking_code: 'CB-JL-261115-01',
      customer_name: 'Farhan Maulana',
      customer_phone: '081377665544',
      customer_note: null,
      branch_id: 'jalaksana',
      barber_id: 'barber-3',
      service_id: 'haircut',
      starts_at: todayStr(14, 30),
      status: 'confirmed',
      created_at: todayStr(10, 0),
    },
    {
      id: 'book-eka-hist-1',
      booking_code: 'CB-JL-261113-01',
      customer_name: 'Rifki Pratama',
      customer_phone: '085711223399',
      customer_note: 'Korean perm.',
      branch_id: 'jalaksana',
      barber_id: 'barber-3',
      service_id: 'perm',
      starts_at: pastDayStr(2, 13, 0),
      status: 'completed',
      created_at: pastDayStr(2, 9, 0),
      has_reviewed: true,
      review_rating: 5,
    },
    {
      id: 'book-eka-hist-2',
      booking_code: 'CB-JL-261111-02',
      customer_name: 'Deni Setiawan',
      customer_phone: '087766554433',
      customer_note: null,
      branch_id: 'jalaksana',
      barber_id: 'barber-3',
      service_id: 'haircut',
      starts_at: pastDayStr(4, 15, 30),
      status: 'completed',
      created_at: pastDayStr(4, 12, 0),
    },

    // Cabang Jalaksana - Heri (barber-4)
    {
      id: 'book-heri-hist-1',
      booking_code: 'CB-JL-261112-04',
      customer_name: 'Wahyu Hidayat',
      customer_phone: '081255667788',
      customer_note: 'Potong rapi formal.',
      branch_id: 'jalaksana',
      barber_id: 'barber-4',
      service_id: 'haircut',
      starts_at: pastDayStr(3, 11, 0),
      status: 'completed',
      created_at: pastDayStr(3, 9, 0),
    },

    // Cabang Veteran - Ilham (barber-5)
    {
      id: 'book-4',
      booking_code: 'CB-VT-261115-01',
      customer_name: 'Bambang Pamungkas',
      customer_phone: '082155443322',
      customer_note: 'Warna ash brown gelap natural.',
      branch_id: 'veteran',
      barber_id: 'barber-5',
      service_id: 'coloring',
      starts_at: todayStr(16, 0),
      status: 'pending',
      created_at: todayStr(11, 20),
    },
    {
      id: 'book-ilham-hist-1',
      booking_code: 'CB-VT-261112-01',
      customer_name: 'Bagus Setiawan',
      customer_phone: '081299001122',
      customer_note: 'Coloring professional.',
      branch_id: 'veteran',
      barber_id: 'barber-5',
      service_id: 'coloring',
      starts_at: pastDayStr(3, 16, 0),
      status: 'completed',
      created_at: pastDayStr(3, 11, 0),
      has_reviewed: true,
      review_rating: 5,
    },
    {
      id: 'book-ilham-hist-2',
      booking_code: 'CB-VT-261114-03',
      customer_name: 'Hendri Saputra',
      customer_phone: '085611224455',
      customer_note: null,
      branch_id: 'veteran',
      barber_id: 'barber-5',
      service_id: 'haircut',
      starts_at: pastDayStr(1, 18, 0),
      status: 'completed',
      created_at: pastDayStr(1, 15, 0),
    },

    // Cabang Veteran - Taufik (barber-6)
    {
      id: 'book-5',
      booking_code: 'CB-VT-261115-02',
      customer_name: 'Rian Ardianto',
      customer_phone: '089912345678',
      customer_note: null,
      branch_id: 'veteran',
      barber_id: 'barber-6',
      service_id: 'massage',
      starts_at: todayStr(18, 30),
      status: 'confirmed',
      created_at: todayStr(11, 45),
    },
    {
      id: 'book-taufik-hist-1',
      booking_code: 'CB-VT-261113-05',
      customer_name: 'Eko Prasetyo',
      customer_phone: '087899001133',
      customer_note: 'Down perm bagian samping.',
      branch_id: 'veteran',
      barber_id: 'barber-6',
      service_id: 'down-perm',
      starts_at: pastDayStr(2, 14, 0),
      status: 'completed',
      created_at: pastDayStr(2, 10, 0),
    },
  ]
}

export const INITIAL_CUSTOMERS: MockCustomer[] = [
  {
    id: 'cust-1',
    name: 'Samiri',
    phone: '081293827182',
    email: 'samiri@gmail.com',
    password: 'Password123.',
    created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
  },
  {
    id: 'cust-2',
    name: 'Aditya Pratama',
    phone: '081234112233',
    email: 'aditya@gmail.com',
    password: 'Password123.',
    created_at: new Date(Date.now() - 8 * 86400000).toISOString(),
  },
  {
    id: 'cust-3',
    name: 'Kevin Sanjaya',
    phone: '085799881122',
    email: 'kevin@gmail.com',
    password: 'Password123.',
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
  },
]

export const INITIAL_CHAT_MESSAGES: MockChatMessage[] = [
  // Percakapan Privat Pelanggan Samiri <-> Admin Manislor
  {
    id: 'chat-mn-cust1-1',
    channel_type: 'customer_branch',
    branch_id: 'manislor',
    customer_id: 'cust-1',
    sender_type: 'customer',
    sender_id: 'cust-1',
    sender_name: 'Samiri',
    sender_phone: '081293827182',
    message: 'Halo Admin Manislor, apakah Mas Budi masih kosong sore nanti?',
    created_at: new Date(Date.now() - 3 * 3600000).toISOString(),
    read: true,
  },
  {
    id: 'chat-mn-cust1-2',
    channel_type: 'customer_branch',
    branch_id: 'manislor',
    customer_id: 'cust-1',
    sender_type: 'admin',
    sender_id: 'user-admin-manislor',
    sender_name: 'Admin Manislor (Budi)',
    message: 'Halo Mas Samiri! Masih tersedia slot jam 15:30 dan 16:30 WIB, silakan langsung booking di dashboard ya.',
    created_at: new Date(Date.now() - 2.8 * 3600000).toISOString(),
    read: false,
  },

  // Percakapan Privat Pelanggan Aditya <-> Admin Jalaksana
  {
    id: 'chat-jl-cust2-1',
    channel_type: 'customer_branch',
    branch_id: 'jalaksana',
    customer_id: 'cust-2',
    sender_type: 'customer',
    sender_id: 'cust-2',
    sender_name: 'Aditya Pratama',
    sender_phone: '081234112233',
    message: 'Permisi Admin Jalaksana, kalau mau tambah pijat kepala setelah haircut bisa?',
    created_at: new Date(Date.now() - 2 * 3600000).toISOString(),
    read: true,
  },
  {
    id: 'chat-jl-cust2-2',
    channel_type: 'customer_branch',
    branch_id: 'jalaksana',
    customer_id: 'cust-2',
    sender_type: 'admin',
    sender_id: 'user-admin-jalaksana',
    sender_name: 'Admin Jalaksana (Eka)',
    message: 'Bisa banget Mas Aditya! Nanti tinggal infokan ke Mas Eka saat tiba di cabang Jalaksana.',
    created_at: new Date(Date.now() - 1.9 * 3600000).toISOString(),
    read: false,
  },

  // Percakapan Privat Pelanggan Kevin <-> Admin Veteran
  {
    id: 'chat-vt-cust3-1',
    channel_type: 'customer_branch',
    branch_id: 'veteran',
    customer_id: 'cust-3',
    sender_type: 'customer',
    sender_id: 'cust-3',
    sender_name: 'Kevin Sanjaya',
    sender_phone: '085799881122',
    message: 'Halo Cabang Veteran, parkiran motor di depan cabang aman?',
    created_at: new Date(Date.now() - 1.5 * 3600000).toISOString(),
    read: false,
  },

  // Percakapan Admin Cabang <-> Owner
  {
    id: 'chat-owner-1',
    channel_type: 'admin_owner',
    branch_id: 'manislor',
    sender_type: 'owner',
    sender_id: 'user-owner',
    sender_name: 'Yayat Nurhidayat (Owner)',
    message: 'Halo Admin Manislor, bagaimana ketersediaan stok pomade dan bilah silet hari ini?',
    created_at: new Date(Date.now() - 5 * 3600000).toISOString(),
    read: true,
  },
  {
    id: 'chat-owner-2',
    channel_type: 'admin_owner',
    branch_id: 'manislor',
    sender_type: 'admin',
    sender_id: 'user-admin-manislor',
    sender_name: 'Budi (Admin Manislor)',
    message: 'Siap Pak Owner, stok pomade matte clay menipis sisa 3 pcs, selebihnya aman dan antrean berjalan lancar.',
    created_at: new Date(Date.now() - 4 * 3600000).toISOString(),
    read: false,
  },
  {
    id: 'chat-owner-3',
    channel_type: 'admin_owner',
    branch_id: 'jalaksana',
    sender_type: 'admin',
    sender_id: 'user-admin-jalaksana',
    sender_name: 'Eka (Admin Jalaksana)',
    message: 'Laporan shift siang: Semua slot kapster Eka & Heri terisi penuh. Mesin clipper nomor 2 sudah diservis.',
    created_at: new Date(Date.now() - 3 * 3600000).toISOString(),
    read: false,
  },
  {
    id: 'chat-owner-4',
    channel_type: 'admin_owner',
    branch_id: 'veteran',
    sender_type: 'admin',
    sender_id: 'user-admin-veteran',
    sender_name: 'Ilham (Admin Veteran)',
    message: 'Selamat sore Pak Owner, AC ruang tunggu cabang Veteran sudah dingin optimal dan pelanggan nyaman.',
    created_at: new Date(Date.now() - 2 * 3600000).toISOString(),
    read: true,
  },
]

const INITIAL_REVIEWS: MockReview[] = [
  {
    id: 'rev-1',
    booking_id: 'book-completed-1',
    booking_code: 'CB-MN-261114-01',
    customer_name: 'Dimas Anggara',
    branch_id: 'manislor',
    barber_id: 'barber-1',
    barber_name: 'Budi',
    service_name: 'Classic Haircut',
    rating: 5,
    comment: 'Potongan rambut Mas Budi rapi banget dan detail! Tempatnya nyaman dan wangi.',
    created_at: new Date(Date.now() - 1 * 86400000).toISOString(),
  },
  {
    id: 'rev-2',
    booking_id: 'book-completed-2',
    booking_code: 'CB-JL-261113-01',
    customer_name: 'Rifki Pratama',
    branch_id: 'jalaksana',
    barber_id: 'barber-3',
    barber_name: 'Eka',
    service_name: 'Textured Perm',
    rating: 5,
    comment: 'Korean Perm dari Mas Eka juara, tahan lama dan ga bikin rambut rusak.',
    created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
  },
  {
    id: 'rev-3',
    booking_id: 'book-completed-3',
    booking_code: 'CB-VT-261112-01',
    customer_name: 'Bagus Setiawan',
    branch_id: 'veteran',
    barber_id: 'barber-5',
    barber_name: 'Ilham',
    service_name: 'Hair Coloring',
    rating: 5,
    comment: 'Pelayanan Mas Ilham ramah, booking lewat web ga pake ngantri lama.',
    created_at: new Date(Date.now() - 4 * 86400000).toISOString(),
  },
  {
    id: 'rev-4',
    booking_id: 'book-completed-4',
    booking_code: 'CB-MN-261110-01',
    customer_name: 'Aditya Nugraha',
    branch_id: 'manislor',
    barber_id: 'barber-2',
    barber_name: 'Agus',
    service_name: 'Classic Haircut',
    rating: 4,
    comment: 'Styling pomadenya Mas Agus mantap, kapster paham gaya rambut yang cocok dengan bentuk muka.',
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
  },
]

// ==========================================
// LOCAL STORAGE STORE MANAGEMENT
// ==========================================

const STORAGE_KEY_BARBERS = 'cahaya_mock_barbers'
const STORAGE_KEY_BRANCHES = 'cahaya_mock_branches'
const STORAGE_KEY_ASSIGNMENTS = 'cahaya_mock_assignments'
const STORAGE_KEY_BOOKINGS = 'cahaya_mock_bookings'
const STORAGE_KEY_SERVICES = 'cahaya_mock_services'
const STORAGE_KEY_REVIEWS = 'cahaya_mock_reviews'
const STORAGE_KEY_SESSION = 'cahaya_mock_session'
const STORAGE_KEY_CUSTOMERS = 'cahaya_mock_customers'
const STORAGE_KEY_CUSTOMER_SESSION = 'cahaya_mock_customer_session'
const STORAGE_KEY_CHAT_MESSAGES = 'cahaya_mock_chat_messages'
const STORAGE_KEY_BARBER_CONFIG_VERSION = 'cahaya_mock_barber_config_version'
const BARBER_CONFIG_VERSION = 'v5-notifications-read-tracking'

function getFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return defaultValue
    return JSON.parse(raw) as T
  } catch {
    return defaultValue
  }
}

function setToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('cahaya-storage-sync'))
    }
  } catch (err) {
    console.error('Failed to save to localStorage:', err)
  }
}

// Inisialisasi awal jika belum ada
export function initializeMockStore(): void {
  const barberConfigVersion = localStorage.getItem(STORAGE_KEY_BARBER_CONFIG_VERSION)
  if (barberConfigVersion !== BARBER_CONFIG_VERSION) {
    setToStorage(STORAGE_KEY_BARBERS, INITIAL_BARBERS)
    setToStorage(STORAGE_KEY_ASSIGNMENTS, INITIAL_ASSIGNMENTS)
    setToStorage(STORAGE_KEY_REVIEWS, INITIAL_REVIEWS)
    setToStorage(STORAGE_KEY_BOOKINGS, generateInitialBookings())
    setToStorage(STORAGE_KEY_CUSTOMERS, INITIAL_CUSTOMERS)
    setToStorage(STORAGE_KEY_CHAT_MESSAGES, INITIAL_CHAT_MESSAGES)
    localStorage.setItem(STORAGE_KEY_BARBER_CONFIG_VERSION, BARBER_CONFIG_VERSION)
  } else {
    const existingBarbersRaw = localStorage.getItem(STORAGE_KEY_BARBERS)
    if (!existingBarbersRaw) {
      setToStorage(STORAGE_KEY_BARBERS, INITIAL_BARBERS)
    }
    // Migration: pastikan setiap data kapster di localStorage memiliki branch_id
    try {
      const parsed = existingBarbersRaw
        ? JSON.parse(existingBarbersRaw) as MockBarber[]
        : INITIAL_BARBERS
      let needsUpdate = false
      const updated = parsed.map((b) => {
        if (!b.branch_id) {
          needsUpdate = true
          const matchedInitial = INITIAL_BARBERS.find((ib) => ib.id === b.id)
          return { ...b, branch_id: matchedInitial?.branch_id || 'manislor' }
        }
        return b
      })
      if (needsUpdate) {
        setToStorage(STORAGE_KEY_BARBERS, updated)
      }
    } catch {
      setToStorage(STORAGE_KEY_BARBERS, INITIAL_BARBERS)
    }
  }

  if (!localStorage.getItem(STORAGE_KEY_BRANCHES)) {
    setToStorage(STORAGE_KEY_BRANCHES, INITIAL_BRANCHES)
  } else {
    try {
      const parsedBranches = JSON.parse(
        localStorage.getItem(STORAGE_KEY_BRANCHES) || '[]'
      ) as MockBranch[]
      const needsBranchMigration = parsedBranches.some(
        (br) => br.booking_enabled === undefined
      )
      if (needsBranchMigration || parsedBranches.length === 0) {
        const migrated = (parsedBranches.length > 0 ? parsedBranches : INITIAL_BRANCHES).map(
          (br) => ({
            ...br,
            booking_enabled: br.booking_enabled ?? true,
            closed_reason: br.closed_reason ?? null,
            closed_updated_at: br.closed_updated_at ?? null,
          })
        )
        setToStorage(STORAGE_KEY_BRANCHES, migrated)
      }
    } catch {
      setToStorage(STORAGE_KEY_BRANCHES, INITIAL_BRANCHES)
    }
  }
  if (!localStorage.getItem(STORAGE_KEY_ASSIGNMENTS)) {
    setToStorage(STORAGE_KEY_ASSIGNMENTS, INITIAL_ASSIGNMENTS)
  }
  if (!localStorage.getItem(STORAGE_KEY_CUSTOMERS)) {
    setToStorage(STORAGE_KEY_CUSTOMERS, INITIAL_CUSTOMERS)
  }
  if (!localStorage.getItem(STORAGE_KEY_CHAT_MESSAGES)) {
    setToStorage(STORAGE_KEY_CHAT_MESSAGES, INITIAL_CHAT_MESSAGES)
  }
  const existingBookingsRaw = localStorage.getItem(STORAGE_KEY_BOOKINGS)
  if (!existingBookingsRaw) {
    setToStorage(STORAGE_KEY_BOOKINGS, generateInitialBookings())
  } else {
    try {
      const parsed = JSON.parse(existingBookingsRaw) as MockBooking[]
      if (!parsed.some((b) => b.id === 'book-sample-completed')) {
        const sample = generateInitialBookings().find(
          (b) => b.id === 'book-sample-completed'
        )
        if (sample) {
          setToStorage(STORAGE_KEY_BOOKINGS, [sample, ...parsed])
        }
      }
    } catch {
      setToStorage(STORAGE_KEY_BOOKINGS, generateInitialBookings())
    }
  }
  const existingServicesRaw = localStorage.getItem(STORAGE_KEY_SERVICES)
  if (!existingServicesRaw) {
    setToStorage(STORAGE_KEY_SERVICES, INITIAL_SERVICES)
  } else {
    try {
      const parsed = JSON.parse(existingServicesRaw) as MockService[]
      let needsUpdate = false
      const updated = parsed.map((s) => {
        if (s.is_archived === undefined) {
          needsUpdate = true
          return {
            ...s,
            is_archived: false,
            archived_at: null,
          }
        }
        return s
      })

      // Jika belum ada sample arsip hair-spa, tambahkan agar ada contoh visual
      if (!updated.some((s) => s.id === 'hair-spa')) {
        const hairSpa = INITIAL_SERVICES.find((s) => s.id === 'hair-spa')
        if (hairSpa) {
          updated.push(hairSpa)
          needsUpdate = true
        }
      }

      if (needsUpdate) {
        setToStorage(STORAGE_KEY_SERVICES, updated)
      }
    } catch {
      setToStorage(STORAGE_KEY_SERVICES, INITIAL_SERVICES)
    }
  }

  if (!localStorage.getItem(STORAGE_KEY_REVIEWS)) {
    setToStorage(STORAGE_KEY_REVIEWS, INITIAL_REVIEWS)
  }
}

// Jalankan inisialisasi
initializeMockStore()

// ==========================================
// MOCK REPOSITORY METHODS
// ==========================================

export const mockDb = {
  // BRANCHES
  getBranches(): MockBranch[] {
    return getFromStorage<MockBranch[]>(STORAGE_KEY_BRANCHES, INITIAL_BRANCHES)
  },

  isBranchBookingEnabled(branchId: string): boolean {
    const branch = this.getBranches().find((b) => b.id === branchId)
    return branch ? branch.booking_enabled !== false : false
  },

  updateBranchBookingStatus(
    branchId: string,
    bookingEnabled: boolean,
    closedReason?: string | null
  ): MockBranch[] {
    const branches = this.getBranches().map((b) => {
      if (b.id !== branchId) return b
      return {
        ...b,
        booking_enabled: bookingEnabled,
        closed_reason: bookingEnabled
          ? null
          : closedReason?.trim() || 'Cabang sedang tutup sementara / hal urgent.',
        closed_updated_at: new Date().toISOString(),
      }
    })
    setToStorage(STORAGE_KEY_BRANCHES, branches)
    return branches
  },

  // SERVICES
  getServices(): MockService[] {
    return getFromStorage<MockService[]>(
      STORAGE_KEY_SERVICES,
      INITIAL_SERVICES
    )
  },

  addService(payload: {
    name: string
    description: string
    time: number
    price: number
  }): MockService {
    const services = this.getServices()
    const newService: MockService = {
      id: `service-${Date.now()}`,
      name: payload.name.trim(),
      description: payload.description.trim(),
      time: Math.max(15, Number(payload.time) || 30),
      price: Math.max(0, Number(payload.price) || 0),
      is_active: true,
      is_archived: false,
      archived_at: null,
    }

    const updated = [...services, newService]
    setToStorage(STORAGE_KEY_SERVICES, updated)
    return newService
  },

  updateService(
    id: string,
    payload: {
      name: string
      description: string
      time: number
      price: number
    }
  ): void {
    const services = this.getServices().map((s) => {
      if (s.id !== id) return s
      return {
        ...s,
        name: payload.name.trim(),
        description: payload.description.trim(),
        time: Math.max(15, Number(payload.time) || 30),
        price: Math.max(0, Number(payload.price) || 0),
      }
    })
    setToStorage(STORAGE_KEY_SERVICES, services)
  },

  toggleServiceStatus(id: string): boolean {
    let nextStatus = false
    const services = this.getServices().map((s) => {
      if (s.id !== id) return s
      nextStatus = !s.is_active
      return { ...s, is_active: nextStatus }
    })
    setToStorage(STORAGE_KEY_SERVICES, services)
    return nextStatus
  },

  archiveService(id: string): void {
    const services = this.getServices().map((s) => {
      if (s.id !== id) return s
      return {
        ...s,
        is_active: false,
        is_archived: true,
        archived_at: new Date().toISOString(),
      }
    })
    setToStorage(STORAGE_KEY_SERVICES, services)
  },

  restoreService(id: string): void {
    const services = this.getServices().map((s) => {
      if (s.id !== id) return s
      return {
        ...s,
        is_active: true,
        is_archived: false,
        archived_at: null,
      }
    })
    setToStorage(STORAGE_KEY_SERVICES, services)
  },

  deleteService(id: string): void {
    const services = this.getServices().filter((s) => s.id !== id)
    setToStorage(STORAGE_KEY_SERVICES, services)
  },

  deleteServicePermanently(id: string): void {
    this.deleteService(id)
  },

  // BARBERS
  getBarbers(): MockBarber[] {
    return getFromStorage<MockBarber[]>(STORAGE_KEY_BARBERS, INITIAL_BARBERS)
  },

  addBarber(payload: {
    name: string
    branch_id: string
    phone?: string | null
    photo_url?: string | null
    description?: string | null
  }): MockBarber {
    const barbers = this.getBarbers()
    const newBarber: MockBarber = {
      id: `barber-${Date.now()}`,
      name: payload.name.trim(),
      branch_id: payload.branch_id,
      phone: payload.phone?.trim() || null,
      photo_url: payload.photo_url?.trim() || null,
      description: payload.description?.trim() || null,
      is_active: true,
      is_archived: false,
      archived_at: null,
      created_at: new Date().toISOString(),
    }

    const updatedBarbers = [...barbers, newBarber]
    setToStorage(STORAGE_KEY_BARBERS, updatedBarbers)

    // Tambah penempatan cabang untuk kompatibilitas
    this.addAssignment(newBarber.id, payload.branch_id)

    return newBarber
  },

  updateBarber(
    id: string,
    payload: {
      name: string
      branch_id?: string
      phone?: string | null
      photo_url?: string | null
      description?: string | null
    }
  ): void {
    const barbers = this.getBarbers().map((b) => {
      if (b.id !== id) return b
      return {
        ...b,
        name: payload.name.trim(),
        branch_id: payload.branch_id || b.branch_id,
        phone: payload.phone?.trim() || null,
        photo_url: payload.photo_url?.trim() || null,
        description: payload.description?.trim() || null,
      }
    })
    setToStorage(STORAGE_KEY_BARBERS, barbers)
  },

  toggleBarberStatus(id: string): boolean {
    let nextStatus = false
    const barbers = this.getBarbers().map((b) => {
      if (b.id !== id) return b
      nextStatus = !b.is_active
      return { ...b, is_active: nextStatus }
    })
    setToStorage(STORAGE_KEY_BARBERS, barbers)
    return nextStatus
  },

  archiveBarber(id: string): void {
    const barbers = this.getBarbers().map((b) => {
      if (b.id !== id) return b
      return {
        ...b,
        is_active: false,
        is_archived: true,
        archived_at: new Date().toISOString(),
      }
    })
    setToStorage(STORAGE_KEY_BARBERS, barbers)

    // Nonaktifkan semua assignment cabangnya
    const assignments = this.getAssignments().map((a) => {
      if (a.barber_id !== id) return a
      return { ...a, is_active: false }
    })
    setToStorage(STORAGE_KEY_ASSIGNMENTS, assignments)
  },

  restoreBarber(id: string): void {
    const barbers = this.getBarbers().map((b) => {
      if (b.id !== id) return b
      return {
        ...b,
        is_active: true,
        is_archived: false,
        archived_at: null,
      }
    })
    setToStorage(STORAGE_KEY_BARBERS, barbers)
  },

  deleteBarberPermanently(id: string): void {
    const barbers = this.getBarbers().filter((b) => b.id !== id)
    setToStorage(STORAGE_KEY_BARBERS, barbers)

    const assignments = this.getAssignments().filter((a) => a.barber_id !== id)
    setToStorage(STORAGE_KEY_ASSIGNMENTS, assignments)
  },

  // ASSIGNMENTS
  getAssignments(): MockAssignment[] {
    return getFromStorage<MockAssignment[]>(
      STORAGE_KEY_ASSIGNMENTS,
      INITIAL_ASSIGNMENTS
    )
  },

  addAssignment(barberId: string, branchId: string): void {
    const assignments = this.getAssignments()
    const existing = assignments.find(
      (a) => a.barber_id === barberId && a.branch_id === branchId
    )

    if (existing) {
      if (!existing.is_active) {
        this.toggleAssignment(existing.id)
      }
      return
    }

    const newAssignment: MockAssignment = {
      id: `asg-${Date.now()}`,
      barber_id: barberId,
      branch_id: branchId,
      is_active: true,
    }
    setToStorage(STORAGE_KEY_ASSIGNMENTS, [...assignments, newAssignment])
  },

  toggleAssignment(assignmentId: string): void {
    const assignments = this.getAssignments().map((a) => {
      if (a.id !== assignmentId) return a
      return { ...a, is_active: !a.is_active }
    })
    setToStorage(STORAGE_KEY_ASSIGNMENTS, assignments)
  },

  // BOOKINGS
  getBookings(branchId?: string | null): MockBooking[] {
    const all = getFromStorage<MockBooking[]>(
      STORAGE_KEY_BOOKINGS,
      generateInitialBookings()
    )
    if (!branchId) return all
    return all.filter((b) => b.branch_id === branchId)
  },

  getBookingsByBarber(barberId: string): MockBooking[] {
    if (!barberId) return []
    return this.getBookings().filter((b) => b.barber_id === barberId)
  },

  addCustomerBooking(payload: {
    customer_id?: string
    customer_name: string
    customer_phone: string
    customer_note?: string | null
    branch_id: string
    barber_id: string
    service_id: string
    starts_at: string
  }): MockBooking {
    const branch = this.getBranches().find((b) => b.id === payload.branch_id)
    if (branch && branch.booking_enabled === false) {
      throw new Error(
        `Maaf, booking pelanggan untuk Cabang ${branch.name} sedang dinonaktifkan (${
          branch.closed_reason || 'Cabang tutup sementara'
        }).`
      )
    }
    const bookings = this.getBookings()

    // 1. KODE CABANG (2 Digit)
    const branchCodeMap: Record<string, string> = {
      manislor: 'MN',
      jalaksana: 'JL',
      veteran: 'VT',
    }
    const branchCode = branchCodeMap[payload.branch_id.toLowerCase()] || 'CB'

    // 2. KODE TANGGAL YYMMDD (6 Digit)
    const bookingDate = new Date(payload.starts_at)
    const yy = String(bookingDate.getFullYear()).slice(-2)
    const mm = String(bookingDate.getMonth() + 1).padStart(2, '0')
    const dd = String(bookingDate.getDate()).padStart(2, '0')
    const dateCode = `${yy}${mm}${dd}`

    // 3. NOMOR URUT 2 DIGIT PER CABANG & TANGGAL
    const sameDayBranchBookings = bookings.filter((b) => {
      if (b.branch_id !== payload.branch_id) return false
      const bDate = new Date(b.starts_at)
      return (
        bDate.getFullYear() === bookingDate.getFullYear() &&
        bDate.getMonth() === bookingDate.getMonth() &&
        bDate.getDate() === bookingDate.getDate()
      )
    })
    const seq = String(sameDayBranchBookings.length + 1).padStart(2, '0')

    // FORMAT OPSI 1: Tepat 15 Karakter Permanen
    const customCode = `CB-${branchCode}-${dateCode}-${seq}`

    const newBooking: MockBooking = {
      id: `book-${Date.now()}`,
      customer_id: payload.customer_id,
      booking_code: customCode,
      customer_name: payload.customer_name,
      customer_phone: payload.customer_phone,
      customer_note: payload.customer_note?.trim() || null,
      branch_id: payload.branch_id,
      barber_id: payload.barber_id,
      service_id: payload.service_id,
      starts_at: payload.starts_at,
      status: 'pending',
      created_at: new Date().toISOString(),
    }
    setToStorage(STORAGE_KEY_BOOKINGS, [newBooking, ...bookings])
    return newBooking
  },

  updateBookingStatus(
    bookingId: string,
    nextStatus: MockBooking['status']
  ): void {
    const bookings = this.getBookings().map((b) => {
      if (b.id !== bookingId) return b
      return { ...b, status: nextStatus }
    })
    setToStorage(STORAGE_KEY_BOOKINGS, bookings)
  },

  // DASHBOARD STATS
  getDashboardStats(branchId?: string | null) {
    const bookings = this.getBookings(branchId)
    const barbers = this.getBarbers()
    const services = this.getServices()

    let activeBarbersCount: number
    if (branchId) {
      activeBarbersCount = barbers.filter(
        (b) => b.branch_id === branchId && b.is_active && !b.is_archived
      ).length
    } else {
      activeBarbersCount = barbers.filter(
        (b) => b.is_active && !b.is_archived
      ).length
    }

    const completedBookings = bookings.filter((b) => b.status === 'completed')

    return {
      bookingCount: bookings.length,
      completedCount: completedBookings.length,
      barberCount: activeBarbersCount,
      serviceCount: services.filter((s) => s.is_active).length,
      recentBookings: bookings.slice(0, 5),
    }
  },

  // REVIEWS
  getReviews(branchId?: string | null): MockReview[] {
    const all = getFromStorage<MockReview[]>(
      STORAGE_KEY_REVIEWS,
      INITIAL_REVIEWS
    )
    if (!branchId) return all
    return all.filter((r) => r.branch_id === branchId)
  },

  getReviewsByBarber(barberId: string): MockReview[] {
    if (!barberId) return []
    return this.getReviews().filter((r) => r.barber_id === barberId)
  },

  addReview(payload: {
    booking_id?: string
    booking_code?: string
    customer_name: string
    branch_id: string
    barber_id: string
    barber_name: string
    service_name: string
    rating: number
    comment?: string
  }): MockReview {
    const reviews = this.getReviews()
    const newReview: MockReview = {
      id: `rev-${Date.now()}`,
      booking_id: payload.booking_id,
      booking_code: payload.booking_code,
      customer_name: payload.customer_name.trim(),
      branch_id: payload.branch_id,
      barber_id: payload.barber_id,
      barber_name: payload.barber_name,
      service_name: payload.service_name,
      rating: Math.min(5, Math.max(1, Math.round(payload.rating))),
      comment: payload.comment?.trim() || '',
      created_at: new Date().toISOString(),
    }
    const updated = [newReview, ...reviews]
    setToStorage(STORAGE_KEY_REVIEWS, updated)
    return newReview
  },

  submitBookingReview(
    bookingId: string,
    rating: number,
    comment?: string
  ): { review: MockReview; booking: MockBooking } {
    const bookings = this.getBookings()
    const targetBooking = bookings.find((b) => b.id === bookingId)
    if (!targetBooking) {
      throw new Error('Data reservasi tidak ditemukan.')
    }

    const barbers = this.getBarbers()
    const services = this.getServices()
    const barber = barbers.find((b) => b.id === targetBooking.barber_id)
    const service = services.find((s) => s.id === targetBooking.service_id)

    const cleanComment = comment?.trim() || ''

    const newReview = this.addReview({
      booking_id: targetBooking.id,
      booking_code: targetBooking.booking_code,
      customer_name: targetBooking.customer_name,
      branch_id: targetBooking.branch_id,
      barber_id: targetBooking.barber_id,
      barber_name: barber ? barber.name : 'Senior Barber',
      service_name: service ? service.name : 'Layanan Grooming',
      rating,
      comment: cleanComment,
    })

    const updatedBooking: MockBooking = {
      ...targetBooking,
      has_reviewed: true,
      review_rating: rating,
      review_comment: cleanComment || null,
      reviewed_at: newReview.created_at,
    }

    const updatedBookings = bookings.map((b) =>
      b.id === bookingId ? updatedBooking : b
    )
    setToStorage(STORAGE_KEY_BOOKINGS, updatedBookings)

    return { review: newReview, booking: updatedBooking }
  },

  findBookingByCodeOrPhone(query: string): MockBooking | null {
    const cleanQuery = query.trim().toLowerCase()
    if (!cleanQuery) return null

    const numQuery = cleanQuery.replace(/\D/g, '')
    const bookings = this.getBookings()

    // 1. Coba match kode booking
    const byCode = bookings.find(
      (b) => b.booking_code.toLowerCase() === cleanQuery
    )
    if (byCode) return byCode

    // 2. Coba match nomor WA (ambil yang terbaru)
    if (numQuery.length >= 8) {
      const byPhone = bookings
        .filter((b) => b.customer_phone.replace(/\D/g, '').includes(numQuery))
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
      if (byPhone.length > 0) return byPhone[0]
    }

    return null
  },

  // SESSION
  getCurrentUser(): MockUser | null {
    return getFromStorage<MockUser | null>(STORAGE_KEY_SESSION, null)
  },

  setCurrentUser(user: MockUser | null): void {
    setToStorage(STORAGE_KEY_SESSION, user)
  },

  // CUSTOMER AUTH & ACCOUNTS
  getCustomers(): MockCustomer[] {
    return getFromStorage<MockCustomer[]>(
      STORAGE_KEY_CUSTOMERS,
      INITIAL_CUSTOMERS
    )
  },

  getCurrentCustomer(): MockCustomer | null {
    return getFromStorage<MockCustomer | null>(
      STORAGE_KEY_CUSTOMER_SESSION,
      null
    )
  },

  setCurrentCustomer(cust: MockCustomer | null): void {
    setToStorage(STORAGE_KEY_CUSTOMER_SESSION, cust)
  },

  registerCustomer(payload: {
    name: string
    phone: string
    email?: string
    password: string
  }): MockCustomer {
    const customers = this.getCustomers()
    const cleanPhone = payload.phone.replace(/\D/g, '')
    const cleanName = payload.name.trim()

    if (!cleanName) {
      throw new Error('Nama lengkap wajib diisi.')
    }
    if (cleanPhone.length < 9) {
      throw new Error('Nomor WhatsApp tidak valid (minimal 9 digit).')
    }
    if (!payload.password || payload.password.length < 6) {
      throw new Error('Password minimal 6 karakter.')
    }

    // Validasi anti bentrok: Nomor tidak boleh sama dengan akun lain
    const existingPhone = customers.find(
      (c) => c.phone.replace(/\D/g, '') === cleanPhone
    )
    if (existingPhone) {
      throw new Error(
        `Nomor WhatsApp (${payload.phone}) sudah terdaftar. Silakan login atau gunakan nomor lain.`
      )
    }

    // Validasi anti bentrok: Nama tidak boleh kembar persis
    const existingName = customers.find(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    )
    if (existingName) {
      throw new Error(
        `Nama pelanggan "${payload.name}" sudah digunakan. Mohon gunakan nama unik Anda.`
      )
    }

    const newCust: MockCustomer = {
      id: `cust-${Date.now()}`,
      name: cleanName,
      phone: payload.phone.trim(),
      email: payload.email?.trim() || undefined,
      password: payload.password,
      created_at: new Date().toISOString(),
    }

    const updated = [newCust, ...customers]
    setToStorage(STORAGE_KEY_CUSTOMERS, updated)
    this.setCurrentCustomer(newCust)
    return newCust
  },

  loginCustomer(phoneOrEmail: string, password: string): MockCustomer {
    const customers = this.getCustomers()
    const cleanInput = phoneOrEmail.trim().toLowerCase()
    const numInput = cleanInput.replace(/\D/g, '')

    const found = customers.find((c) => {
      const matchEmail = c.email && c.email.toLowerCase() === cleanInput
      const matchPhone = numInput.length >= 9 && c.phone.replace(/\D/g, '') === numInput
      return (matchEmail || matchPhone) && c.password === password
    })

    if (!found) {
      throw new Error('Nomor WhatsApp/Email atau password salah.')
    }

    this.setCurrentCustomer(found)
    return found
  },

  logoutCustomer(): void {
    this.setCurrentCustomer(null)
  },

  // CANCEL CUSTOMER BOOKING (SEKETIKA HILANG DARI SISTEM & MEMORI PERANGKAT)
  cancelCustomerBooking(bookingId: string): void {
    const bookings = this.getBookings()
    const filtered = bookings.filter((b) => b.id !== bookingId)
    setToStorage(STORAGE_KEY_BOOKINGS, filtered)

    try {
      if (typeof window !== 'undefined') {
        const activeId = localStorage.getItem('cahaya_customer_active_booking_id')
        if (activeId === bookingId) {
          localStorage.removeItem('cahaya_customer_active_booking_id')
        }
      }
    } catch {
      // ignore
    }
  },

  // IN-APP CHAT (PELANGGAN PRIVAT <-> ADMIN CABANG & ADMIN <-> OWNER)
  getChatMessages(
    channelType: 'customer_branch' | 'admin_owner',
    branchId?: string,
    customerId?: string
  ): MockChatMessage[] {
    const all = getFromStorage<MockChatMessage[]>(
      STORAGE_KEY_CHAT_MESSAGES,
      INITIAL_CHAT_MESSAGES
    )
    return all
      .filter((m) => {
        if (m.channel_type !== channelType) return false
        if (branchId && m.branch_id !== branchId) return false
        if (customerId && m.customer_id !== customerId) return false
        return true
      })
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  },

  getCustomerPrivateMessages(
    branchId: string,
    customerId: string
  ): MockChatMessage[] {
    if (!branchId || !customerId) return []
    return this.getChatMessages('customer_branch', branchId, customerId)
  },

  getCustomerChatThreads(branchId: string): CustomerChatThread[] {
    const allMessages = this.getChatMessages('customer_branch', branchId)
    const customers = this.getCustomers()
    const branchBookings = this.getBookings(branchId)

    const threadMap = new Map<string, CustomerChatThread>()

    // 1. Kumpulkan dari riwayat pesan chat cabang ini
    allMessages.forEach((msg) => {
      const custId = msg.customer_id
      if (!custId) return
      const cust = customers.find((c) => c.id === custId)
      const fallbackName = msg.sender_type === 'customer' ? msg.sender_name : cust?.name || 'Pelanggan'
      const fallbackPhone = msg.sender_type === 'customer' && msg.sender_phone ? msg.sender_phone : cust?.phone || '-'
      const isUnreadFromCustomer = msg.sender_type === 'customer' && !msg.read

      const existing = threadMap.get(custId)
      if (!existing) {
        threadMap.set(custId, {
          customer_id: custId,
          customer_name: cust?.name || fallbackName,
          customer_phone: cust?.phone || fallbackPhone,
          branch_id: branchId,
          last_message: msg.message,
          last_message_at: msg.created_at,
          message_count: 1,
          unread_count: isUnreadFromCustomer ? 1 : 0,
        })
      } else {
        existing.last_message = msg.message
        existing.last_message_at = msg.created_at
        existing.message_count += 1
        if (isUnreadFromCustomer) existing.unread_count += 1
      }
    })

    // 2. Sertakan pelanggan yang memiliki booking di cabang ini agar admin bisa memulai/membalas chat langsung
    branchBookings.forEach((bk) => {
      const matchedCust =
        customers.find((c) => c.id === bk.customer_id) ||
        customers.find(
          (c) =>
            c.phone.replace(/\D/g, '') === bk.customer_phone.replace(/\D/g, '') ||
            c.name.trim().toLowerCase() === bk.customer_name.trim().toLowerCase()
        )
      const custId = bk.customer_id || matchedCust?.id || `bk-cust-${bk.customer_phone.replace(/\D/g, '')}`
      if (!threadMap.has(custId)) {
        threadMap.set(custId, {
          customer_id: custId,
          customer_name: matchedCust?.name || bk.customer_name,
          customer_phone: matchedCust?.phone || bk.customer_phone,
          branch_id: branchId,
          last_message: `Booking ${bk.booking_code} · Belum ada chat`,
          last_message_at: null,
          message_count: 0,
          unread_count: 0,
        })
      }
    })

    return Array.from(threadMap.values()).sort((a, b) => {
      if (a.last_message_at && b.last_message_at) {
        return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
      }
      if (a.last_message_at) return -1
      if (b.last_message_at) return 1
      return a.customer_name.localeCompare(b.customer_name)
    })
  },

  sendChatMessage(payload: {
    channel_type: 'customer_branch' | 'admin_owner'
    branch_id: string
    customer_id?: string
    sender_type: 'customer' | 'admin' | 'owner'
    sender_id: string
    sender_name: string
    sender_phone?: string
    message: string
  }): MockChatMessage {
    const cleanMsg = payload.message.trim()
    if (!cleanMsg) {
      throw new Error('Pesan tidak boleh kosong.')
    }

    const all = getFromStorage<MockChatMessage[]>(
      STORAGE_KEY_CHAT_MESSAGES,
      INITIAL_CHAT_MESSAGES
    )

    const newMsg: MockChatMessage = {
      id: `chat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      channel_type: payload.channel_type,
      branch_id: payload.branch_id,
      customer_id: payload.customer_id,
      sender_type: payload.sender_type,
      sender_id: payload.sender_id,
      sender_name: payload.sender_name,
      sender_phone: payload.sender_phone,
      message: cleanMsg,
      created_at: new Date().toISOString(),
      read: false,
    }

    const updated = [...all, newMsg]
    setToStorage(STORAGE_KEY_CHAT_MESSAGES, updated)
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('cahaya_last_chat_event', JSON.stringify(newMsg))
      } catch {
        // ignore
      }
      window.dispatchEvent(
        new CustomEvent('cahaya-new-chat-message', { detail: newMsg })
      )
    }
    return newMsg
  },

  getUnreadCountForCustomer(customerId: string, branchId?: string | null): number {
    const all = getFromStorage<MockChatMessage[]>(
      STORAGE_KEY_CHAT_MESSAGES,
      INITIAL_CHAT_MESSAGES
    )
    return all.filter(
      (m) =>
        m.channel_type === 'customer_branch' &&
        m.customer_id === customerId &&
        (!branchId || m.branch_id === branchId) &&
        (m.sender_type === 'admin' || m.sender_type === 'owner') &&
        !m.read
    ).length
  },

  getUnreadCountForAdminCustomerChat(
    branchId?: string | null,
    customerId?: string | null
  ): number {
    const all = getFromStorage<MockChatMessage[]>(
      STORAGE_KEY_CHAT_MESSAGES,
      INITIAL_CHAT_MESSAGES
    )
    return all.filter(
      (m) =>
        m.channel_type === 'customer_branch' &&
        (!branchId || m.branch_id === branchId) &&
        (!customerId || m.customer_id === customerId) &&
        m.sender_type === 'customer' &&
        !m.read
    ).length
  },

  getUnreadCountForAdminOwnerChat(
    viewerRole: 'admin' | 'owner',
    branchId?: string | null
  ): number {
    const all = getFromStorage<MockChatMessage[]>(
      STORAGE_KEY_CHAT_MESSAGES,
      INITIAL_CHAT_MESSAGES
    )
    return all.filter((m) => {
      if (m.channel_type !== 'admin_owner' || m.read) return false
      if (branchId && m.branch_id !== branchId) return false
      if (viewerRole === 'owner') return m.sender_type === 'admin'
      return m.sender_type === 'owner'
    }).length
  },

  markCustomerBranchChatRead(
    branchId: string,
    customerId: string,
    readerRole: 'customer' | 'admin' | 'owner'
  ): void {
    const all = getFromStorage<MockChatMessage[]>(
      STORAGE_KEY_CHAT_MESSAGES,
      INITIAL_CHAT_MESSAGES
    )
    let changed = false
    const updated = all.map((m) => {
      if (
        m.channel_type !== 'customer_branch' ||
        m.branch_id !== branchId ||
        m.customer_id !== customerId ||
        m.read
      ) {
        return m
      }
      const shouldMark =
        readerRole === 'customer'
          ? m.sender_type === 'admin' || m.sender_type === 'owner'
          : m.sender_type === 'customer'
      if (!shouldMark) return m
      changed = true
      return { ...m, read: true }
    })
    if (changed) {
      setToStorage(STORAGE_KEY_CHAT_MESSAGES, updated)
    }
  },

  markAdminOwnerChatRead(
    branchId: string,
    readerRole: 'admin' | 'owner'
  ): void {
    const all = getFromStorage<MockChatMessage[]>(
      STORAGE_KEY_CHAT_MESSAGES,
      INITIAL_CHAT_MESSAGES
    )
    let changed = false
    const updated = all.map((m) => {
      if (
        m.channel_type !== 'admin_owner' ||
        m.branch_id !== branchId ||
        m.read
      ) {
        return m
      }
      const shouldMark =
        readerRole === 'owner'
          ? m.sender_type === 'admin'
          : m.sender_type === 'owner'
      if (!shouldMark) return m
      changed = true
      return { ...m, read: true }
    })
    if (changed) {
      setToStorage(STORAGE_KEY_CHAT_MESSAGES, updated)
    }
  },

  // BARBER RANKINGS & PERFORMANCE LEADERBOARD
  getBarberRankings(branchId?: string | null): BarberRankingStat[] {
    const allBarbers = this.getBarbers()
    const targetBarbers = branchId
      ? allBarbers.filter((b) => b.branch_id === branchId)
      : allBarbers

    const allBookings = this.getBookings()
    const completedBookings = allBookings.filter((b) => b.status === 'completed')
    const allServices = this.getServices()
    const allReviews = this.getReviews()
    const allBranches = this.getBranches()

    const stats: BarberRankingStat[] = targetBarbers.map((barber) => {
      const barberCompleted = completedBookings.filter((b) => b.barber_id === barber.id)
      const totalRevenue = barberCompleted.reduce((acc, b) => {
        const s = allServices.find((srv) => srv.id === b.service_id)
        return acc + (s?.price || 40000)
      }, 0)

      const barberReviews = allReviews.filter((r) => r.barber_id === barber.id)
      const avgRating = barberReviews.length > 0
        ? Number((barberReviews.reduce((acc, r) => acc + r.rating, 0) / barberReviews.length).toFixed(1))
        : 5.0

      const branchName = allBranches.find((br) => br.id === barber.branch_id)?.name || barber.branch_id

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

    // Sort descending by total completed bookings, then by revenue
    stats.sort((a, b) => {
      if (b.total_completed !== a.total_completed) {
        return b.total_completed - a.total_completed
      }
      return b.total_revenue - a.total_revenue
    })

    // Assign ranking 1, 2, 3...
    return stats.map((s, idx) => ({ ...s, rank: idx + 1 }))
  },
}
