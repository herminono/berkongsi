const { useState, useEffect, useRef } = React;
const originalUiText = new WeakMap();

const PROVINCES_38 = [
  "Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau", "Jambi",
  "Sumatera Selatan", "Kepulauan Bangka Belitung", "Bengkulu", "Lampung",
  "DKI Jakarta", "Jawa Barat", "Banten", "Jawa Tengah", "DI Yogyakarta", "Jawa Timur",
  "Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur",
  "Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara",
  "Sulawesi Utara", "Gorontalo", "Sulawesi Tengah", "Sulawesi Barat", "Sulawesi Selatan", "Sulawesi Tenggara",
  "Maluku", "Maluku Utara", "Papua", "Papua Barat", "Papua Selatan", "Papua Tengah", "Papua Pegunungan", "Papua Barat Daya"
];

const CORE_CATEGORIES = [
  "Books",
  "Lab Equipment",
  "Stationery",
  "Apps & Software",
  "Electronics",
  "Sports",
  "Dorm Needs"
];

const ALL_CATEGORIES = [...CORE_CATEGORIES, "More"];

const REPORT_REASONS = [
  "Fake or misleading listing",
  "No-show at agreed meetup location",
  "Item condition does not match description",
  "Unresponsive or abusive behavior",
  "Prohibited or academic violation item",
  "Other"
];

const SvgIcon = ({ name, className = "w-5 h-5" }) => {
  const props = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.9",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  };

  switch (name) {
    case "home":
      return <svg {...props}><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /></svg>;
    case "search":
      return <svg {...props}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
    case "profile":
      return <svg {...props}><circle cx="12" cy="8" r="4" /><path d="M4 20c1.8-3.8 5-5.5 8-5.5s6.2 1.7 8 5.5" /></svg>;
    case "users":
      return <svg {...props}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19.5c1.3-3 3.8-4.5 6.5-4.5s5.2 1.5 6.5 4.5" /><circle cx="17" cy="9" r="2.8" /><path d="M16.5 15c2.2.3 4 1.6 5 4" /></svg>;
    case "settings":
      return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
    case "bell":
      return <svg {...props}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>;
    case "cart":
      return <svg {...props}><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2.5 4h2.5l2.2 11h11.3l2-8H6" /></svg>;
    case "orders":
      return <svg {...props}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V2.5h6V4" /><path d="M9 10h6M9 14h6M9 18h4" /></svg>;
    case "catalogue":
      return <svg {...props}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>;
    case "reports":
    case "megaphone":
      return <svg {...props}><path d="M3 11v2a2 2 0 0 0 2 2h3l9 5V4l-9 5H5a2 2 0 0 0-2 2z" /><path d="M8 15l2 6h3l-2.5-7" /><path d="M20 9a4 4 0 0 1 0 6" /></svg>;
    case "key":
      return <svg {...props}><circle cx="8.5" cy="14.5" r="3.5" /><path d="M11.2 11.8L19 4" /><path d="M16 7l2.5 2.5" /><path d="M18.5 4.5L21 7" /></svg>;
    case "back":
      return <svg {...props}><path d="M19 12H5" /><path d="M11 18l-6-6 6-6" /></svg>;
    case "filter":
      return <svg {...props}><path d="M4 7h16" /><path d="M7 12h10" /><path d="M10 17h4" /></svg>;
    case "borrow":
      return <svg {...props}><path d="M3 15h6l4 2h6a2 2 0 0 1 0 4H9l-6-2v-4z" /><path d="M11 11V6a2 2 0 0 1 4 0v5" /></svg>;
    case "buy":
      return <svg {...props}><path d="M6 7h12l1 13H5L6 7z" /><path d="M9 7V5a3 3 0 0 1 6 0v2" /></svg>;
    case "Books":
      return <svg {...props}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v16H6.5A2.5 2.5 0 0 0 4 21V5.5z" /><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v16h5.5a2.5 2.5 0 0 1 2.5 2V5.5z" /></svg>;
    case "Lab Equipment":
      return <svg {...props}><path d="M9 3h6" /><path d="M10 3v5.5L5.5 17A2 2 0 0 0 7.2 20h9.6a2 2 0 0 0 1.7-3L14 8.5V3" /></svg>;
    case "Stationery":
      return <svg {...props}><path d="M16.5 3.5l4 4L8 20H4v-4L16.5 3.5z" /></svg>;
    case "Apps & Software":
      return <svg {...props}><rect x="3" y="4" width="18" height="15" rx="2" /><path d="M9 10l-2 2 2 2M15 10l2 2-2 2" /></svg>;
    case "Electronics":
      return <svg {...props}><rect x="4" y="4" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></svg>;
    case "Sports":
      return <svg {...props}><circle cx="12" cy="12" r="8.5" /><path d="M5.5 7.5c4 2.5 9 2.5 13 0M5.5 16.5c4-2.5 9-2.5 13 0M12 3.5v17" /></svg>;
    case "Dorm Needs":
      return <svg {...props}><path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6" /><path d="M3 14h18" /><path d="M6 10V7h5v3" /></svg>;
    case "More":
      return <svg {...props}><circle cx="6" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="18" cy="12" r="1.5" /></svg>;
    case "trash":
      return <svg {...props}><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></svg>;
    case "plus":
      return <svg {...props}><path d="M12 5v14M5 12h14" /></svg>;
    case "close":
      return <svg {...props}><path d="M6 6l12 12M18 6L6 18" /></svg>;
    case "star":
      return <svg {...props} fill="currentColor"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5z" /></svg>;
    case "check":
      return <svg {...props}><path d="M5 12l4.5 4.5L19 7" /></svg>;
    case "flag":
      return <svg {...props}><path d="M5 4v17" /><path d="M5 4h11l-1.5 4L16 12H5" /></svg>;
    case "pin":
      return <svg {...props}><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" /><circle cx="12" cy="11" r="2" /></svg>;
    case "phone":
      return <svg {...props}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>;
    case "image":
      return <svg {...props}><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><path d="M21 16l-5-5-11 9" /></svg>;
    default:
      return null;
  }
};

const formatRupiah = (num) => {
  const n = Number(num) || 0;
  return "Rp " + n.toLocaleString("id-ID");
};

const EmptyState = ({ title = "Page empty", subtitle = "Nothing added yet.", actionLabel, onAction }) => (
  <div className="py-10 px-4 text-center border border-ink/15 outer-card bg-creamSoft/60">
    <p className="text-base font-semibold text-ink">{title}</p>
    <p className="text-sm text-inkMuted mt-1">{subtitle}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-5 py-2.5 primary-btn inner-card text-sm font-semibold"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

function App() {
  // Viewport detection (Mobile <= 768px vs Desktop > 768px)
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Auth & Accounts State
  const [accounts, setAccounts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [isGuestExplore, setIsGuestExplore] = useState(false);
  const [authScreen, setAuthScreen] = useState("welcome");
  const [moderatorGateUnlocked, setModeratorGateUnlocked] = useState(false);

  // Initial page (login, reg,...)
  const [regForm, setRegForm] = useState({
    fullName: "",
    email: "",
    university: "",
    city: "",
    password: "",
    confirmPassword: "",
    role: "",
    otp: ""
  });
  const [otpSent, setOtpSent] = useState(false);
  const [loginForm, setLoginForm] = useState({
    fullName: "",
    password: "",
    role: ""
  });
  const [forgotForm, setForgotForm] = useState({
    email: "",
    otp: "",
    newPassword: ""
  });
  const [forgotOtpSent, setForgotOtpSent] = useState(false);

  // Toast banner
  const [toast, setToast] = useState("");
  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? "" : prev)), 2600);
  };

  // App Data Stores (Start = empty)
  const [products, setProducts] = useState([]);
  const [customCategories, setCustomCategories] = useState([]);
  const [cartOrders, setCartOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reports, setReports] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);
  const [loginActivities, setLoginActivities] = useState([]);
  const [modHiddenReportIds, setModHiddenReportIds] = useState({});

  // Settings state
  const [themeMode, setThemeMode] = useState("green"); // green | light | dark
  const [defaultLocation, setDefaultLocation] = useState({ city: "", university: "" });
  const [pushEnabled, setPushEnabled] = useState(true);
  const [appLanguage, setAppLanguage] = useState("English");

  // Translate to Indo
  useEffect(() => {
    const dictionary = {
      "Home":"Beranda", "Search":"Cari", "Profile":"Profil", "Settings":"Pengaturan", "Notifications":"Notifikasi",
      "Shop Updates":"Aktivitas Toko", "Platform Updates":"Info Platform", "Read all":"Tandai semua dibaca", "Mark Read":"Tandai Dibaca", "Delete":"Hapus",
      "My Cart":"Keranjang Saya", "Orders & Rents":"Pesanan & Sewa", "Catalogue":"Katalog", "Add Product":"Tambah Produk", "Add New Product":"Tambah Produk Baru",
      "Your Catalogue":"Katalog Anda", "See All":"Lihat Semua", "Recent Reports":"Laporan Terbaru", "Accounts":"Akun", "Reports":"Laporan",
      "Appearance":"Tampilan", "Theme Mode":"Tema", "Green (Avocado)":"Hijau (Avokad)", "Light (Cream)":"Terang (Krem)", "Dark Mode":"Mode Gelap",
      "App Language":"Bahasa Aplikasi", "English":"Inggris", "Bahasa Indonesia":"Bahasa Indonesia", "History":"Riwayat", "Clear Search History":"Hapus Riwayat Pencarian",
      "About Bekongsi":"Tentang Bekongsi", "Terms & Conditions":"Syarat & Ketentuan", "Contact":"Kontak", "Contact:":"Kontak:", "Explore":"Jelajahi", "EXPLORE":"JELAJAHI", "Log In":"Masuk", "Sign Up":"Daftar", "I agree to the Terms & Conditions.":"Saya menyetujui Syarat & Ketentuan.", "I Agree":"Saya Setuju", "Close":"Tutup", "Back to Profile":"Kembali ke Profil", "Back to Log In":"Kembali ke Masuk", "No active products listed by this merchant.":"Belum ada produk aktif dari penjual ini.",
      "Good things are better":"Berbagi membuat semuanya lebih baik", "A marketplace for campus life":"Marketplace untuk kehidupan kampus", "Find it. Share it. Pass it on.":"Temukan. Bagikan. Teruskan.", "Useful things, closer to your campus community.":"Barang berguna, lebih dekat dengan komunitas kampus.", "Your little campus shop":"Toko kecilmu di kampus", "Give good things a second home.":"Beri barang bagus kesempatan kedua.", "List items, connect with students, and make sharing easier.":"Pasang produk, terhubung dengan mahasiswa, dan berbagi lebih mudah.", "Community care":"Peduli komunitas", "Keep Bekongsi kind and safe.":"Jaga Bekongsi tetap ramah dan aman.", "Review reports and help maintain a trusted campus marketplace.":"Tinjau laporan dan bantu jaga marketplace kampus tetap tepercaya.",
      "No notifications yet.":"Belum ada notifikasi.", "Page empty":"Belum ada data", "Submit Review":"Kirim Ulasan", "Write a Review":"Tulis Ulasan",
      "A little more shared, a little less wasted.":"Lebih banyak berbagi, lebih sedikit terbuang.", "Contact: +62 813-1234-5678 | support@bekongsi.com":"Kontak: +62 813-1234-5678 | support@bekongsi.com", "© 2026 Bekongsi. All rights reserved.":"© 2026 Bekongsi. Hak cipta dilindungi.",
      "Campus & Location":"Kampus & Lokasi", "Default Location & Campus":"Lokasi & Kampus Utama", "Not set":"Belum diatur", "Push Notifications on Phone":"Notifikasi di Ponsel",
      "Banned Accounts List":"Daftar Akun yang Diblokir", "Manage Opened Report History":"Kelola Riwayat Laporan Dibuka", "Help & Terms":"Bantuan & Ketentuan", "Help Center & FAQ":"Pusat Bantuan & FAQ",
      "Report an Issue":"Laporkan Masalah", "Terms of Service & Privacy":"Ketentuan Layanan & Privasi", "Reset Settings to Default":"Atur Ulang Pengaturan", "Clear All Notifications":"Hapus Semua Notifikasi",
      "Search items...":"Cari barang...", "Search books, lab coats, apps, dorm needs...":"Cari buku, jas lab, aplikasi, kebutuhan kos...", "Search products...":"Cari produk...",
      "Find it. Share it. Pass it on.":"Temukan. Bagikan. Teruskan.", "Useful things, closer to your campus community.":"Barang berguna, lebih dekat dengan komunitas kampus.", "Your little campus shop":"Toko kecilmu di kampus", "Give good things a second home.":"Beri barang bagus kesempatan kedua.", "List items, connect with students, and make sharing easier.":"Pasang produk, terhubung dengan mahasiswa, dan berbagi lebih mudah.", "Community care":"Peduli komunitas", "Keep Bekongsi kind and safe.":"Jaga Bekongsi tetap ramah dan aman.", "Review reports and help maintain a trusted campus marketplace.":"Tinjau laporan dan bantu jaga marketplace kampus tetap tepercaya."
    };
    const translate = () => {
      const walker = document.createTreeWalker(document.getElementById("root") || document.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent || parent.closest("input,textarea,[contenteditable='true'],.line-clamp-2,.truncate,[data-user-content]")) continue;
        const raw = node.nodeValue;
        const previous = originalUiText.get(node);
        if (appLanguage !== "Bahasa Indonesia") {
          if (previous && raw === previous.translated) node.nodeValue = previous.original;
          originalUiText.delete(node);
          continue;
        }
        if (previous && raw === previous.translated) continue;
        const original = raw;
        const key = original.trim();
        if (dictionary[key]) {
          const translated = original.replace(key, dictionary[key]);
          originalUiText.set(node, { original, translated });
          node.nodeValue = translated;
        }
      }
    };
    translate();
    const observer = new MutationObserver(translate);
    observer.observe(document.getElementById("root") || document.body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [appLanguage]);

  // Navigation State
  const [activeTab, setActiveTab] = useState("home");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [txTypeFilter, setTxTypeFilter] = useState({ borrow: true, buy: true });
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [locationFilter, setLocationFilter] = useState({ city: "", university: "" });
  const [priceFilter, setPriceFilter] = useState({ min: "", max: "" });
  const [locationRangeFilter, setLocationRangeFilter] = useState({ onCampus: true, aroundCity: true });
  const [currentPage, setCurrentPage] = useState(1);

  // Modals & Subviews
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productQty, setProductQty] = useState(1);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [viewedUserProfile, setViewedUserProfile] = useState(null);
  const [profileRatingTabOpen, setProfileRatingTabOpen] = useState(false);
  const [selectedCartOrder, setSelectedCartOrder] = useState(null);
  const [selectedNotif, setSelectedNotif] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [showAdvancedSearch, setShowAdvancedSearch] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showDefaultLocModal, setShowDefaultLocModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showLoginActivityModal, setShowLoginActivityModal] = useState(false);
  const [showMyRatingsModal, setShowMyRatingsModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [reportModalTarget, setReportModalTarget] = useState(null);
  const [timeoutModalTarget, setTimeoutModalTarget] = useState(null);
  const [showBannedListModal, setShowBannedListModal] = useState(false);
  const [showManageReportsModal, setShowManageReportsModal] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [profilePhoneDraft, setProfilePhoneDraft] = useState("");
  const [showNotificationsPopover, setShowNotificationsPopover] = useState(false);
  const [notifFilter, setNotifFilter] = useState("shop");
  const [notifSelectedIds, setNotifSelectedIds] = useState([]);
  const [reviewOrderId, setReviewOrderId] = useState("");

  // Cart & Orders selection / filters
  const [cartSelectedIds, setCartSelectedIds] = useState([]);
  const [cartSelectMode, setCartSelectMode] = useState(false);
  const [cartSortBy, setCartSortBy] = useState("date");
  const [cartOnlyType, setCartOnlyType] = useState("all");
  const [cartOnlyStatus, setCartOnlyStatus] = useState("all");

  const [merchantOrderFilter, setMerchantOrderFilter] = useState("all");
  const [merchantOrderSelectedIds, setMerchantOrderSelectedIds] = useState([]);
  const [merchantOrderSelectMode, setMerchantOrderSelectMode] = useState(false);
  const [selectedMerchantOrder, setSelectedMerchantOrder] = useState(null);

  // Mods filters
  const [modAccountSearch, setModAccountSearch] = useState("");
  const [modAccountRoleFilter, setModAccountRoleFilter] = useState("all");
  const [modReportRoleFilter, setModReportRoleFilter] = useState("all");

  // Hold for selection (Phone mode)
  const longPressTimer = useRef(null);

  // Add Product Form (Merchant mode)
  const [newProductForm, setNewProductForm] = useState({
    name: "",
    description: "",
    category: "Books",
    customCategoryInput: "",
    listingType: "Buy",
    stock: 1,
    price: "",
    rentUnit: "day",
    province: "",
    university: "",
    imageUrl: ""
  });

  // Review & Rating Form
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "", imageUrl: "" });
  const [reportForm, setReportForm] = useState({ reason: REPORT_REASONS[0], details: "" });
  const [timeoutForm, setTimeoutForm] = useState({ duration: "24 Hours", reason: "" });
  const [passwordChangeForm, setPasswordChangeForm] = useState({ current: "", next: "" });

  const role = isGuestExplore ? "buyer" : currentUser?.role || null;

  // Timeout 
  const isAccountTimedOut = (acc) => {
    if (!acc || acc.status !== "timeout" || !acc.timeoutUntil) return false;
    return Date.now() < acc.timeoutUntil;
  };

  // Auth Handlers
  const handleSendOtp = () => {
    if (!regForm.email.trim()) {
      showToast("Enter your student email first");
      return;
    }
    setOtpSent(true);
    showToast("OTP sent to your email (Use 123456)");
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    const { fullName, email, university, city, password, confirmPassword, role: selectedRole, otp } = regForm;
    if (!fullName.trim() || !email.trim() || !university.trim() || !city.trim() || !password || !selectedRole) {
      showToast("Please complete all required fields");
      return;
    }
    if (!email.toLowerCase().includes(".ac.id") && !email.toLowerCase().includes(".edu")) {
      showToast("Please use a valid student email (.ac.id)");
      return;
    }
    if (password !== confirmPassword) {
      showToast("Password confirmation does not match");
      return;
    }
    if (otp.trim() !== "123456") {
      showToast("Invalid OTP code. Use 123456");
      return;
    }

    // Account rule 1 buyer 1 merch max (Frontend version)
    const existingForEmail = accounts.filter((a) => a.email.toLowerCase() === email.trim().toLowerCase());
    if (existingForEmail.some((a) => a.role === selectedRole)) {
      showToast(`This email already has a ${selectedRole} account`);
      return;
    }

    const newAcc = {
      id: "usr-" + Date.now(),
      fullName: fullName.trim(),
      email: email.trim(),
      university: university.trim(),
      faculty: "",
      city: city.trim(),
      whatsapp: "",
      bio: "",
      password,
      role: selectedRole,
      status: "active",
      warns: 0,
      timeouts: 0,
      timeoutUntil: null,
      timeoutReason: ""
    };

    setAccounts((prev) => [...prev, newAcc]);
    setCurrentUser(newAcc);
    setIsGuestExplore(false);
    setDefaultLocation({ city: newAcc.city, university: newAcc.university });
    setLoginActivities((prev) => [
      { id: Date.now(), userId: newAcc.id, time: new Date().toLocaleString() },
      ...prev
    ]);
    setActiveTab("home");
    setRegForm({ fullName: "", email: "", university: "", city: "", password: "", confirmPassword: "", role: "", otp: "" });
    setOtpSent(false);
    showToast("Account created and signed in");
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    const { fullName, password, role: selectedRole } = loginForm;
    if (!fullName.trim() || !password || !selectedRole) {
      showToast("Please enter full name, password, and role");
      return;
    }

    // (Secret mods login)
    let matched = accounts.find(
      (a) =>
        a.fullName.toLowerCase() === fullName.trim().toLowerCase() &&
        a.password === password &&
        a.role === selectedRole
    );

    if (!matched && selectedRole === "moderator" && moderatorGateUnlocked) {
      matched = {
        id: "mod-" + Date.now(),
        fullName: fullName.trim(),
        email: "moderator@campus.ac.id",
        university: "Platform Administration",
        city: "",
        password,
        role: "moderator",
        status: "active",
        warns: 0,
        timeouts: 0
      };
      setAccounts((prev) => [...prev, matched]);
    }

    if (!matched) {
      showToast("Account not found or incorrect credentials");
      return;
    }

    if (matched.status === "banned") {
      showToast("This account has been permanently banned");
      return;
    }

    if (isAccountTimedOut(matched)) {
      showToast(`Account is in timeout until ${new Date(matched.timeoutUntil).toLocaleString()}`);
      return;
    } else if (matched.status === "timeout") {
      // Back to active when timeout expired
      setAccounts((prev) => prev.map((a) => (a.id === matched.id ? { ...a, status: "active", timeoutUntil: null } : a)));
      matched = { ...matched, status: "active", timeoutUntil: null };
    }

    setCurrentUser(matched);
    setIsGuestExplore(false);
    if (matched.city || matched.university) {
      setDefaultLocation({ city: matched.city || "", university: matched.university || "" });
    }
    setLoginActivities((prev) => [
      { id: Date.now(), userId: matched.id, time: new Date().toLocaleString() },
      ...prev
    ]);
    setActiveTab("home");
    setLoginForm({ fullName: "", password: "", role: "" });
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    if (!forgotForm.email.trim()) {
      showToast("Enter your registered campus email");
      return;
    }
    if (!forgotOtpSent) {
      setForgotOtpSent(true);
      showToast("OTP sent to your email (Use 123456)");
      return;
    }
    if (forgotForm.otp.trim() !== "123456") {
      showToast("Invalid OTP. Use 123456");
      return;
    }
    if (!forgotForm.newPassword) {
      showToast("Enter your new password");
      return;
    }
    setAccounts((prev) =>
      prev.map((a) =>
        a.email.toLowerCase() === forgotForm.email.trim().toLowerCase()
          ? { ...a, password: forgotForm.newPassword }
          : a
      )
    );
    setForgotForm({ email: "", otp: "", newPassword: "" });
    setForgotOtpSent(false);
    setAuthScreen("login");
    showToast("Password updated. Please log in");
  };

  const requireAuth = (actionCallback) => {
    if (isGuestExplore || !currentUser) {
      setIsGuestExplore(false);
      setModeratorGateUnlocked(false);
      setAuthScreen("login");
      showToast("Please log in to access this feature");
      return;
    }
    actionCallback();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsGuestExplore(false);
    setModeratorGateUnlocked(false);
    setAuthScreen("welcome");
    setActiveTab("home");
    setViewedUserProfile(null);
  };

  // Search submission
  const triggerSearch = (q) => {
    const trimmed = q.trim();
    if (trimmed && !searchHistory.includes(trimmed)) {
      setSearchHistory((prev) => [trimmed, ...prev.slice(0, 9)]);
    }
    setSearchQuery(q);
    setCurrentPage(1);
    setActiveTab("search");
  };

  // Product Filtering & Sorting
  const getFilteredProducts = () => {
    let list = [...products];

    if (selectedCategory) {
      if (selectedCategory === "More") {
        list = list.filter((p) => !CORE_CATEGORIES.includes(p.category));
      } else {
        list = list.filter((p) => p.category === selectedCategory);
      }
    }

    if (!txTypeFilter.borrow || !txTypeFilter.buy) {
      if (txTypeFilter.borrow && !txTypeFilter.buy) {
        list = list.filter((p) => p.listingType === "Rent");
      } else if (txTypeFilter.buy && !txTypeFilter.borrow) {
        list = list.filter((p) => p.listingType === "Buy");
      } else {
        list = [];
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.merchantName.toLowerCase().includes(q) ||
          p.university.toLowerCase().includes(q)
      );
    }

    if (locationFilter.university.trim()) {
      const u = locationFilter.university.toLowerCase();
      list = list.filter((p) => p.university.toLowerCase().includes(u));
    }

    if (locationFilter.city.trim()) {
      const c = locationFilter.city.toLowerCase();
      list = list.filter(
        (p) =>
          (p.city && p.city.toLowerCase().includes(c)) ||
          (p.province && p.province.toLowerCase().includes(c))
      );
    }

    if (priceFilter.min !== "") {
      list = list.filter((p) => Number(p.price) >= Number(priceFilter.min));
    }
    if (priceFilter.max !== "") {
      list = list.filter((p) => Number(p.price) <= Number(priceFilter.max));
    }

    if (sortBy === "price-asc") {
      list.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortBy === "bestselling") {
      list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
    } else {
      list.sort((a, b) => b.createdAt - a.createdAt);
    }

    return list;
  };

  // Add to Cart Handler
  const handleAddToCart = () => {
    if (role === "moderator") return;
    requireAuth(() => {
      if (!selectedProduct) return;
      const newOrder = {
        id: "ord-" + Date.now(),
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        productImage: selectedProduct.imageUrl,
        price: Number(selectedProduct.price),
        rentUnit: selectedProduct.rentUnit || "day",
        quantity: productQty,
        type: selectedProduct.listingType === "Rent" ? "Borrow" : "Buy",
        status: "Not requested yet",
        buyerId: currentUser.id,
        buyerName: currentUser.fullName,
        buyerUniversity: currentUser.university,
        buyerCity: currentUser.city,
        merchantId: selectedProduct.merchantId,
        merchantName: selectedProduct.merchantName,
        merchantUniversity: selectedProduct.university,
        merchantWhatsapp: selectedProduct.merchantWhatsapp || "",
        meetupLocation: selectedProduct.university,
        rentUntilDate: "",
        updatedAt: Date.now()
      };
      setCartOrders((prev) => [newOrder, ...prev]);
      setSelectedProduct(null);
      setProductQty(1);
      showToast("Added to cart");
    });
  };

  // Merchant Add Product Handler
  const handleCreateProduct = (e) => {
    e.preventDefault();
    const { name, description, category, customCategoryInput, listingType, stock, price, rentUnit, province, university, imageUrl } = newProductForm;
    if (!name.trim() || !price || !province || !university.trim()) {
      showToast("Please fill product name, price, province, and university");
      return;
    }
    let finalCategory = category;
    if (category === "__new__") {
      if (!customCategoryInput.trim()) {
        showToast("Enter your new category name");
        return;
      }
      finalCategory = customCategoryInput.trim();
      if (!customCategories.includes(finalCategory) && !CORE_CATEGORIES.includes(finalCategory)) {
        setCustomCategories((prev) => [...prev, finalCategory]);
      }
    }

    const created = {
      id: "prd-" + Date.now(),
      name: name.trim(),
      description: description.trim() || "No additional description provided.",
      category: finalCategory,
      listingType,
      stock: Math.max(1, Number(stock) || 1),
      price: Number(price),
      rentUnit: listingType === "Rent" ? rentUnit : "",
      province,
      university: university.trim(),
      city: currentUser.city || province,
      imageUrl: imageUrl || "",
      merchantId: currentUser.id,
      merchantName: currentUser.fullName,
      merchantWhatsapp: currentUser.whatsapp || "",
      soldCount: 0,
      createdAt: Date.now()
    };

    setProducts((prev) => [created, ...prev]);
    setNewProductForm({
      name: "",
      description: "",
      category: "Books",
      customCategoryInput: "",
      listingType: "Buy",
      stock: 1,
      price: "",
      rentUnit: "day",
      province: "",
      university: "",
      imageUrl: ""
    });
    setActiveTab("home");
    showToast("Product listed to your catalogue");
  };

  const handleImageFileUpload = (file, callback) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => callback(reader.result);
    reader.readAsDataURL(file);
  };

  // User Profile Opening (for Buyer viewing Merchant, Merchant viewing Buyer, or Moderator viewing any User)
  const openUserProfile = (userId, fallbackObj = null) => {
    const found = accounts.find((a) => a.id === userId);
    if (found) {
      setViewedUserProfile(found);
      setProfileRatingTabOpen(false);
    } else if (fallbackObj) {
      setViewedUserProfile(fallbackObj);
      setProfileRatingTabOpen(false);
    } else {
      showToast("User profile details unavailable");
    }
  };

  const getUserAverageRating = (userId) => {
    const userReviews = reviews.filter((r) => r.targetUserId === userId);
    if (userReviews.length === 0) return { avg: "0.0", count: 0 };
    const sum = userReviews.reduce((acc, r) => acc + r.rating, 0);
    return { avg: (sum / userReviews.length).toFixed(1), count: userReviews.length };
  };

  // Can current user rate/review viewedUserProfile?
  const getEligibleReviewOrders = () => {
    if (!currentUser || !viewedUserProfile || role === "moderator") return [];
    const eligibleStatuses = role === "buyer"
      ? ["Already grabbed", "Already returned"]
      : ["Accepted", "To deliver", "Ready to grab", "Active rents", "Rented until", "Already grabbed", "Already returned"];
    return cartOrders.filter((o) => {
      const partiesMatch = role === "buyer"
        ? o.buyerId === currentUser.id && o.merchantId === viewedUserProfile.id
        : o.merchantId === currentUser.id && o.buyerId === viewedUserProfile.id;
      return partiesMatch && eligibleStatuses.includes(o.status) && !reviews.some((r) => r.orderId === o.id && r.authorId === currentUser.id);
    });
  };

  const canRateViewedUser = () => {
    if (!currentUser || !viewedUserProfile || currentUser.id === viewedUserProfile.id) return false;
    if (role === "buyer" && viewedUserProfile.role !== "merchant") return false;
    if (role === "merchant" && viewedUserProfile.role !== "buyer") return false;
    return getEligibleReviewOrders().length > 0;
  };

  const handleSubmitReview = (e) => {
    e.preventDefault();
    const eligibleOrders = getEligibleReviewOrders();
    const chosenOrder = eligibleOrders.find((o) => o.id === reviewOrderId) || (eligibleOrders.length === 1 ? eligibleOrders[0] : null);
    if (!chosenOrder) { showToast("Choose a transaction you have not rated yet"); return; }
    const newRev = {
      id: "rev-" + Date.now(),
      orderId: chosenOrder.id,
      productId: chosenOrder.productId,
      productName: chosenOrder.productName,
      authorId: currentUser.id,
      authorName: currentUser.fullName,
      targetUserId: viewedUserProfile.id,
      rating: reviewForm.rating,
      comment: reviewForm.comment.trim(),
      imageUrl: reviewForm.imageUrl,
      createdAt: new Date().toLocaleDateString()
    };
    setReviews((prev) => [newRev, ...prev]);
    setReviewOrderId("");
    setReviewForm({ rating: 5, comment: "", imageUrl: "" });
    showToast("Review submitted");
  };

  const handleSubmitReport = (e) => {
    e.preventDefault();
    if (!reportModalTarget || !currentUser) return;
    const newRep = {
      id: "rep-" + Date.now(),
      reporterId: currentUser.id,
      reporterName: currentUser.fullName,
      targetUserId: reportModalTarget.id,
      targetUserName: reportModalTarget.fullName,
      targetUserRole: reportModalTarget.role,
      reason: reportForm.reason,
      details: reportForm.details.trim() || "No additional details provided.",
      isOpened: false,
      createdAt: new Date().toLocaleDateString()
    };
    setReports((prev) => [newRep, ...prev]);
    setReportModalTarget(null);
    setReportForm({ reason: REPORT_REASONS[0], details: "" });
    showToast("Report submitted to moderators");
  };

  // Mods Actions
  const handleWarnUser = (userId) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === userId ? { ...a, warns: (a.warns || 0) + 1 } : a))
    );
    setViewedUserProfile((prev) => (prev && prev.id === userId ? { ...prev, warns: (prev.warns || 0) + 1 } : prev));
    showToast("Warning issued to user");
  };

  const handleTimeoutUser = (e) => {
    e.preventDefault();
    if (!timeoutModalTarget) return;
    const hoursMap = { "1 Hour": 1, "24 Hours": 24, "3 Days": 72, "7 Days": 168 };
    const ms = (hoursMap[timeoutForm.duration] || 24) * 3600 * 1000;
    const until = Date.now() + ms;
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === timeoutModalTarget.id
          ? {
              ...a,
              status: "timeout",
              timeouts: (a.timeouts || 0) + 1,
              timeoutUntil: until,
              timeoutReason: timeoutForm.reason
            }
          : a
      )
    );
    setViewedUserProfile((prev) =>
      prev && prev.id === timeoutModalTarget.id
        ? { ...prev, status: "timeout", timeouts: (prev.timeouts || 0) + 1, timeoutUntil: until }
        : prev
    );
    setTimeoutModalTarget(null);
    setTimeoutForm({ duration: "24 Hours", reason: "" });
    showToast("User placed in timeout");
  };

  const handleBanToggle = (userId, shouldBan) => {
    const nextStatus = shouldBan ? "banned" : "active";
    setAccounts((prev) =>
      prev.map((a) => (a.id === userId ? { ...a, status: nextStatus, timeoutUntil: null } : a))
    );
    setViewedUserProfile((prev) => (prev && prev.id === userId ? { ...prev, status: nextStatus, timeoutUntil: null } : prev));
    showToast(shouldBan ? "User account banned" : "User account unbanned");
  };

  // Theme wrap
  const themeClass = themeMode === "dark" ? "theme-dark" : themeMode === "light" ? "theme-light" : "theme-green";

  const renderSiteFooter = () => (
    <footer className="site-footer mt-4 md:mt-5 px-5 md:px-8 py-4 border-t border-ink/15 bg-creamSoft/70">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <div className="bekongsi-wordmark text-xl text-ink">Bekongsi</div>
          <p className="text-xs text-inkMuted mt-1">A little more shared, a little less wasted.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-inkMuted">
          <button type="button" onClick={() => setAboutModalOpen(true)} className="footer-link">About Bekongsi</button>
          <span>Contact: +62 813-1234-5678 | support@bekongsi.com</span>
          <button type="button" onClick={() => { setTermsAgreed(false); setTermsModalOpen(true); }} className="footer-link">Terms &amp; Conditions</button>
        </div>
      </div>
      <p className="max-w-6xl mx-auto text-[11px] text-inkMuted mt-2">© 2026 Bekongsi. All rights reserved.</p>
    </footer>
  );

  // ===================== AUTH / WELCOME SCREENS =====================
  if (!currentUser && !isGuestExplore) {
    return (
      <div className={`min-h-screen bg-cream text-ink ${themeClass} flex flex-col`}>
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-ink text-cream px-4 py-2 inner-card text-sm font-medium shadow">
            {toast}
          </div>
        )}

        {/* Desktop top green bar */}
        {!isMobile && <div className="h-12 header-bar w-full" />}

        {authScreen === "welcome" && (
          <div className="flex-1 flex flex-col justify-between p-6 md:p-12 max-w-6xl w-full mx-auto relative">
            <section className="welcome-story flex-1 flex flex-col md:flex-row md:items-center md:justify-between gap-8 py-8 md:py-10">
              <div className="welcome-copy max-w-2xl">
                <p className="text-xs md:text-sm font-bold tracking-[.16em] uppercase accent-text mb-3">A marketplace for campus life</p>
                <h1 className="welcome-headline text-4xl md:text-6xl font-bold text-ink leading-tight max-w-2xl">Good things are better <span>shared.</span></h1>
                <p className="text-sm md:text-base text-inkMuted mt-4 max-w-lg leading-relaxed">Bekongsi brings students together to buy, sell, and borrow the things they need around campus.</p>
              </div>
              <div className="welcome-illustration" aria-hidden="true">
                <div className="illustration-sun"></div><div className="illustration-blob"></div>
                <div className="illustration-card illustration-book"><span>✳</span><b>BOOKS</b></div>
                <div className="illustration-card illustration-box"><span>↗</span><b>SHARE</b></div>
                <div className="illustration-hand"><svg viewBox="0 0 220 170"><path d="M22 104c15-21 33-29 50-18l27 19 23-48c6-13 23-7 18 7l-12 31 28-38c9-12 25-1 17 12l-22 36 22-19c12-10 25 4 14 16l-38 43c-18 20-47 22-69 7L28 139c-14-9-16-23-6-35Z" fill="#568203"/><path d="M110 64c-18-18-13-39 3-50 15 12 19 30 7 47M125 61c7-25 25-33 43-27-1 20-16 32-39 34" fill="none" stroke="#3f5f02" strokeWidth="7" strokeLinecap="round"/></svg></div>
              </div>
            </section>

            <div className="w-full max-w-sm flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  setIsGuestExplore(true);
                  setActiveTab("home");
                }}
                className="w-full py-4 primary-btn inner-card text-base font-bold tracking-wide"
              >
                EXPLORE
              </button>
              <button
                type="button"
                onClick={() => {
                  setModeratorGateUnlocked(false);
                  setAuthScreen("login");
                }}
                className="w-full py-4 bg-cream border-2 accent-border text-ink inner-card text-base font-bold tracking-wide hover:bg-creamSoft"
              >
                LOG IN
              </button>
              <p className="text-sm text-ink mt-1">
                Hasn't got an account?{" "}
                <button
                  type="button"
                  onClick={() => setAuthScreen("register")}
                  className="font-bold accent-text underline"
                >
                  Register
                </button>
              </p>
            </div>

            {/* Secret key button */}
            <button
              type="button"
              title="Staff Access"
              onClick={() => {
                setModeratorGateUnlocked(true);
                setLoginForm({ fullName: "", password: "", role: "" });
                setAuthScreen("login");
              }}
              className="fixed bottom-6 right-6 w-11 h-11 bg-creamSoft border border-ink/30 inner-card flex items-center justify-center text-ink hover:border-avocado"
            >
              <SvgIcon name="key" className="w-5 h-5" />
            </button>
          </div>
        )}

        {authScreen === "register" && (
          <div className="flex-1 flex items-center justify-center p-4 md:p-8">
            <form
              onSubmit={handleRegisterSubmit}
              className="w-full max-w-md bg-creamSoft border border-ink/15 outer-card p-6 md:p-8 space-y-4"
            >
              <div>
                <h1 className="text-2xl font-bold text-ink">Create Account</h1>
                <p className="text-sm text-inkMuted mt-1">Register with your student account (.ac.id)</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Full Name</label>
                <input
                  type="text"
                  placeholder="Legal name"
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Campus Email</label>
                <input
                  type="email"
                  placeholder="student@university.ac.id"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Campus / University</label>
                  <input
                    type="text"
                    placeholder="University name"
                    value={regForm.university}
                    onChange={(e) => setRegForm({ ...regForm, university: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">City</label>
                  <input
                    type="text"
                    placeholder="City name"
                    value={regForm.city}
                    onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Password</label>
                  <input
                    type="password"
                    placeholder="Password"
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Confirm Password</label>
                  <input
                    type="password"
                    placeholder="Confirm password"
                    value={regForm.confirmPassword}
                    onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Register as</label>
                <select
                  value={regForm.role}
                  onChange={(e) => setRegForm({ ...regForm, role: e.target.value })}
                  className={`w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm ${
                    regForm.role ? "text-ink" : "text-gray-400"
                  }`}
                >
                  <option value="" disabled>Select role</option>
                  <option value="buyer" className="text-ink">Buyer</option>
                  <option value="merchant" className="text-ink">Merchant</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">OTP Verification</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="123456"
                    value={regForm.otp}
                    onChange={(e) => setRegForm({ ...regForm, otp: e.target.value })}
                    className="flex-1 px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    className="px-4 py-2.5 primary-btn inner-input text-sm font-semibold whitespace-nowrap"
                  >
                    {otpSent ? "Resend OTP" : "Send OTP"}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 primary-btn inner-input text-sm font-bold"
              >
                Register
              </button>

              <div className="flex items-center justify-between pt-1 text-sm">
                <p className="text-ink">
                  Already registered?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthScreen("login")}
                    className="font-bold accent-text underline"
                  >
                    Login
                  </button>
                </p>
                <button
                  type="button"
                  onClick={() => setAuthScreen("welcome")}
                  className="text-inkMuted font-medium"
                >
                  Back
                </button>
              </div>
            </form>
          </div>
        )}

        {authScreen === "login" && (
          <div className="flex-1 flex items-center justify-center p-4 md:p-8">
            <form
              onSubmit={handleLoginSubmit}
              className="w-full max-w-md bg-creamSoft border border-ink/15 outer-card p-6 md:p-8 space-y-4"
            >
              <div>
                <h1 className="text-2xl font-bold text-ink">Log In</h1>
                <p className="text-sm text-inkMuted mt-1">Sign in to your account</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Full Name</label>
                <input
                  type="text"
                  placeholder="Enter your full name"
                  value={loginForm.fullName}
                  onChange={(e) => setLoginForm({ ...loginForm, fullName: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Password</label>
                <input
                  type="password"
                  placeholder="Password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
                <div className="text-right mt-1">
                  <button
                    type="button"
                    onClick={() => setAuthScreen("forgot")}
                    className="text-xs font-semibold accent-text"
                  >
                    Forgot password?
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Role</label>
                <select
                  value={loginForm.role}
                  onChange={(e) => setLoginForm({ ...loginForm, role: e.target.value })}
                  className={`w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm ${
                    loginForm.role ? "text-ink" : "text-gray-400"
                  }`}
                >
                  <option value="" disabled>Select role</option>
                  <option value="buyer" className="text-ink">Buyer</option>
                  <option value="merchant" className="text-ink">Merchant</option>
                  {moderatorGateUnlocked && (
                    <option value="moderator" className="text-ink">Moderator</option>
                  )}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-3 primary-btn inner-input text-sm font-bold"
              >
                Log In
              </button>

              <div className="flex items-center justify-between pt-1 text-sm">
                <p className="text-left text-ink">
                  Hasn't got an account yet?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthScreen("register")}
                    className="font-bold accent-text underline"
                  >
                    Register
                  </button>
                </p>
                <button
                  type="button"
                  onClick={() => setAuthScreen("welcome")}
                  className="text-inkMuted font-medium ml-2"
                >
                  Back
                </button>
              </div>
            </form>
          </div>
        )}

        {authScreen === "forgot" && (
          <div className="flex-1 flex items-center justify-center p-4 md:p-8">
            <form
              onSubmit={handleForgotSubmit}
              className="w-full max-w-md bg-creamSoft border border-ink/15 outer-card p-6 md:p-8 space-y-4"
            >
              <div>
                <h1 className="text-2xl font-bold text-ink">Reset Password</h1>
                <p className="text-sm text-inkMuted mt-1">Verify your campus email with OTP</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Campus Email</label>
                <input
                  type="email"
                  placeholder="student@university.ac.id"
                  value={forgotForm.email}
                  onChange={(e) => setForgotForm({ ...forgotForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              {forgotOtpSent && (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1">OTP Code</label>
                    <input
                      type="text"
                      placeholder="123456"
                      value={forgotForm.otp}
                      onChange={(e) => setForgotForm({ ...forgotForm, otp: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1">New Password</label>
                    <input
                      type="password"
                      placeholder="New password"
                      value={forgotForm.newPassword}
                      onChange={(e) => setForgotForm({ ...forgotForm, newPassword: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                className="w-full py-3 primary-btn inner-input text-sm font-bold"
              >
                {forgotOtpSent ? "Update Password" : "Send OTP"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotOtpSent(false);
                  setAuthScreen("login");
                }}
                className="text-sm font-semibold accent-text"
              >
                Back to Log In
              </button>
            </form>
          </div>
        )}
        {renderSiteFooter()}
        {aboutModalOpen && <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"><div className="bg-creamSoft outer-card w-full max-w-md p-6 space-y-4"><div className="flex justify-between items-center"><h2 className="bekongsi-wordmark text-2xl">About Bekongsi</h2><button type="button" onClick={() => setAboutModalOpen(false)}><SvgIcon name="close" /></button></div><p className="text-sm text-inkMuted leading-relaxed">Bekongsi is a campus marketplace where students can buy, sell, and borrow useful items from one another. It makes campus essentials easier to find, more affordable, and worth sharing.</p><button type="button" onClick={() => setAboutModalOpen(false)} className="w-full py-2.5 primary-btn inner-input text-sm font-bold">Close</button></div></div>}
        {termsModalOpen && <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"><div className="bg-creamSoft outer-card w-full max-w-2xl p-6 space-y-4"><div className="flex justify-between items-center"><h2 className="text-lg font-bold">Terms &amp; Conditions</h2><button type="button" onClick={() => termsAgreed && setTermsModalOpen(false)} disabled={!termsAgreed} className="disabled:opacity-30"><SvgIcon name="close" /></button></div><div className="max-h-[55vh] overflow-y-auto rounded-xl border border-ink/10 bg-white/50 p-4 text-sm text-inkMuted space-y-3 leading-relaxed">
        {appLanguage === "Bahasa Indonesia" ? <>
          <p><b>1. Tentang platform.</b> Bekongsi adalah proyek website marketplace kampus yang dikembangkan oleh tiga mahasiswa dan belum berafiliasi, mewakili, atau menjadi layanan resmi universitas maupun lembaga tertentu. Profil toko/penjual wajib memuat informasi yang relevan dan kontak yang dapat dihubungi. Pengelola platform bertugas menyediakan fitur dan menjaga penggunaan platform sesuai ketentuan yang berlaku.</p>
          <p><b>2. Kelayakan akun.</b> Platform ditujukan khusus untuk mahasiswa. Pengguna wajib memberikan informasi akun yang benar dan menjaga keamanan akun masing-masing. Pengelola dapat meminta verifikasi kelayakan mahasiswa serta membatasi akun yang melanggar ketentuan.</p>
          <p><b>3. Tanggung jawab transaksi.</b> Pembeli dan penjual wajib membaca deskripsi, memastikan kondisi dan jumlah barang, menyepakati harga, metode pembayaran, lokasi serah terima, serta ketentuan pembatalan sebelum transaksi. Dengan melanjutkan transaksi, kedua pihak dianggap menyetujui aturan toko/penjual dan kesepakatan yang dibuat.</p>
          <p><b>4. Pengiriman dan serah terima.</b> Pilihan jasa kirim, estimasi waktu pemrosesan dan pengiriman, ongkos kirim, serta metode pelacakan harus disepakati penjual dan pembeli sebelum pengiriman. Penjual bertanggung jawab memastikan barang dikemas dengan layak dan diserahkan kepada jasa kirim dengan bukti. Risiko atas barang beralih kepada pembeli saat pembeli atau wakilnya menerima barang dan serah terima tercatat. Jika memakai jasa kirim, tanggung jawab selama pengangkutan mengikuti ketentuan jasa kirim. Setelah diterima, pembeli wajib memeriksa barang dan mengonfirmasi penerimaan.</p>
          <p><b>5. Barang yang dilarang.</b> Pengguna dilarang menawarkan barang ilegal, berbahaya, palsu, hasil kejahatan, atau barang lain yang dilarang oleh hukum maupun kebijakan kampus. Pengelola dapat menghapus listing dan mengambil tindakan terhadap akun yang melanggar.</p>
          <p><b>6. Peran pengelola.</b> Bekongsi merupakan sarana penghubung, bukan pihak dalam transaksi. Pengguna bertanggung jawab atas keakuratan informasi, komunikasi, pembayaran, pengiriman, dan penyelesaian perselisihan. Pengelola dapat meninjau laporan, memberi peringatan, membatasi, atau menonaktifkan akun bila diperlukan.</p>
          <p><b>7. Persetujuan.</b> Dengan menggunakan Bekongsi dan melakukan transaksi, pengguna menyatakan telah membaca serta menyetujui ketentuan umum ini. Ketentuan dapat diperbarui seiring pengembangan platform.</p>
        </> : <>
          <p><b>1. About the platform.</b> Bekongsi is a campus marketplace website project developed by three students. It is not affiliated with, does not represent, and is not an official service of any university or institution. Seller/store profiles must contain relevant information and a reachable contact. The platform team provides the features and oversees use of the platform under these general terms.</p>
          <p><b>2. Account eligibility.</b> The platform is intended exclusively for students. Users must provide accurate account information and keep their accounts secure. The platform team may request student eligibility verification and restrict accounts that violate these terms.</p>
          <p><b>3. Transaction responsibilities.</b> Buyers and sellers must review the listing, confirm item condition and quantity, and agree on price, payment method, handover location, and cancellation terms before a transaction. Proceeding with a transaction means both parties accept the seller's shop rules and their agreed terms.</p>
          <p><b>4. Shipping and handover.</b> The courier option, processing and delivery estimates, shipping fees, and tracking method must be agreed by the buyer and seller before shipping. The seller must pack the item appropriately and hand it to the courier with proof of dispatch. Responsibility for the item transfers to the buyer when the buyer or their representative receives it and the handover is recorded. For courier shipments, responsibility during transit is subject to the courier’s terms. After receipt, the buyer must inspect the item and confirm delivery.</p>
          <p><b>5. Prohibited items.</b> Users may not list illegal, dangerous, counterfeit, stolen, or otherwise unlawful items or items prohibited by campus policy. The platform team may remove listings and take action against violating accounts.</p>
          <p><b>6. Platform operator.</b> Bekongsi is a connecting platform and is not a party to user transactions. Users are responsible for information accuracy, communication, payment, shipping, and dispute resolution. The platform team may review reports, issue warnings, restrict, or disable accounts when necessary.</p>
          <p><b>7. Agreement.</b> By using Bekongsi and proceeding with a transaction, users confirm that they have read and accepted these general terms. The terms may be updated as the platform develops.</p>
        </>}
        </div><label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} className="accent-avocado" /> I agree to the Terms &amp; Conditions.</label><button type="button" disabled={!termsAgreed} onClick={() => setTermsModalOpen(false)} className="w-full py-2.5 primary-btn inner-input text-sm font-bold">I Agree</button></div></div>}
      </div>
    );
  }

  // ===================== MAIN AUTHENTICATED / EXPLORE APP =====================
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const unreadReportCount = reports.filter((r) => !r.isOpened).length;

  const handleTabSwitch = (targetTab) => {
    if (targetTab === "profile" && currentUser) setProfilePhoneDraft(currentUser.whatsapp || "");
    setViewedUserProfile(null);
    setSelectedCategory(null);

    if (isGuestExplore) {
      // Guest explore allowed: home, search, settings, product detail, merchant profile, rating
      if (targetTab === "profile" || targetTab === "cart" || targetTab === "notifications") {
        requireAuth(() => {});
        return;
      }
    }

    if (targetTab === "search" && activeTab === "search") {
      // Pressing search icon again refreshes/resets search
      setSearchQuery("");
      setSelectedCategory(null);
      setTxTypeFilter({ borrow: true, buy: true });
      setPriceFilter({ min: "", max: "" });
      setCurrentPage(1);
    }
    setActiveTab(targetTab);
  };

  // Top Header Bar (Desktop & Mobile)
  const renderTopHeader = () => {
    const isSubPage = ["settings", "notifications", "cart", "orders", "reports", "add-product"].includes(activeTab) || viewedUserProfile;

    if (isMobile) {
      return (
        <header className="sticky top-0 z-30 header-bar px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {isSubPage && (
              <button
                type="button"
                onClick={() => {
                  if (viewedUserProfile) {
                    setViewedUserProfile(null);
                  } else {
                    setActiveTab("home");
                  }
                }}
                className="p-1.5 -ml-1.5 text-white"
              >
                <SvgIcon name="back" className="w-5 h-5" />
              </button>
            )}

            {activeTab === "search" && !viewedUserProfile ? (
              <div className="flex-1 flex items-center bg-creamSoft text-ink inner-input px-3 py-1.5 mr-2">
                <SvgIcon name="search" className="w-4 h-4 text-inkMuted mr-2 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && triggerSearch(searchQuery)}
                  placeholder="Search items..."
                  className="bg-transparent text-sm text-ink w-full outline-none"
                />
                {role === "buyer" && (
                  <button
                    type="button"
                    onClick={() => setShowAdvancedSearch(true)}
                    className="ml-1 text-ink"
                  >
                    <SvgIcon name="filter" className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <>
              <button type="button" onClick={() => handleTabSwitch("home")} className="flex items-center gap-2 text-white" aria-label="Bekongsi home"><svg className="w-7 h-6" viewBox="0 0 48 42" aria-hidden="true"><path d="M5 23c4-4 8-5 12-2l5 4 5-9c1-2 4-1 4 1l-2 7 5-7c1-2 4 0 3 2l-4 8 4-4c2-2 4 1 2 3l-8 10c-3 4-9 5-13 2L5 30c-3-2-3-5 0-7Z" fill="currentColor"/><path d="M22 15c-4-5-2-10 2-12 4 3 5 7 2 11M27 14c1-6 5-8 9-7 0 4-3 8-8 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg><span className="bekongsi-wordmark text-[25px] leading-none">Bekongsi</span></button>
              <span className="sr-only">
                {viewedUserProfile
                  ? viewedUserProfile.role === "merchant"
                    ? "Merchant Profile"
                    : viewedUserProfile.role === "buyer"
                    ? "Buyer Profile"
                    : "User Profile"
                  : activeTab === "settings"
                  ? "Settings"
                  : activeTab === "notifications"
                  ? "Notifications"
                  : activeTab === "cart"
                  ? "My Cart"
                  : activeTab === "orders"
                  ? "Orders & Rents"
                  : activeTab === "add-product"
                  ? "Add Product"
                  : activeTab === "reports"
                  ? "Reports"
                  : activeTab === "users"
                  ? "Accounts"
                  : activeTab === "catalogue"
                  ? "Catalogue"
                  : activeTab === "profile"
                  ? "Profile"
                  : ""}
              </span>
              </>
            )}
          </div>

          {/* Top-right utility icons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleTabSwitch("settings")}
              className={`p-2 inner-input ${activeTab === "settings" ? "bg-white/25" : ""}`}
            >
              <SvgIcon name="settings" className="w-5 h-5" />
            </button>

            {(role === "buyer" || role === "merchant") && (
              <button
                type="button"
                onClick={() => setShowNotificationsPopover((v) => !v)}
                className={`p-2 inner-input relative ${showNotificationsPopover ? "bg-white/25" : ""}`}
              >
                <SvgIcon name="bell" className="w-5 h-5" />
                {unreadNotifCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cream" />
                )}
              </button>
            )}

            {role === "buyer" && (
              <button
                type="button"
                onClick={() => handleTabSwitch("cart")}
                className={`p-2 inner-input relative ${activeTab === "cart" ? "bg-white/25" : ""}`}
              >
                <SvgIcon name="cart" className="w-5 h-5" />
                {cartOrders.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cream" />
                )}
              </button>
            )}

            {role === "merchant" && (
              <button
                type="button"
                onClick={() => handleTabSwitch("orders")}
                className={`p-2 inner-input ${activeTab === "orders" ? "bg-white/25" : ""}`}
              >
                <SvgIcon name="orders" className="w-5 h-5" />
              </button>
            )}

            {role === "moderator" && (
              <button
                type="button"
                onClick={() => handleTabSwitch("reports")}
                className={`p-2 inner-input relative ${activeTab === "reports" ? "bg-white/25" : ""}`}
              >
                <SvgIcon name="megaphone" className="w-5 h-5" />
                {unreadReportCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cream" />
                )}
              </button>
            )}
          </div>
        </header>
      );
    }

    // Desktop Header
    return (
      <header className="sticky top-0 z-30 header-bar px-8 h-14 flex items-center justify-between">
        <button type="button" onClick={() => handleTabSwitch("home")} className="flex items-center gap-2 text-white hover:text-white" aria-label="Bekongsi home">
          <svg className="w-8 h-7" viewBox="0 0 48 42" aria-hidden="true"><path d="M5 23c4-4 8-5 12-2l5 4 5-9c1-2 4-1 4 1l-2 7 5-7c1-2 4 0 3 2l-4 8 4-4c2-2 4 1 2 3l-8 10c-3 4-9 5-13 2L5 30c-3-2-3-5 0-7Z" fill="currentColor"/><path d="M22 15c-4-5-2-10 2-12 4 3 5 7 2 11M27 14c1-6 5-8 9-7 0 4-3 8-8 9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
          <span className="bekongsi-wordmark text-[27px]">Bekongsi</span>
        </button>

        {(role === "buyer" || role === "moderator") && (
          <div className="w-full max-w-md mx-4">
            <div className="flex items-center bg-creamSoft text-ink inner-input px-3.5 py-1.5">
              <SvgIcon name="search" className="w-4 h-4 text-inkMuted mr-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                onKeyDown={(e) => e.key === "Enter" && triggerSearch(searchQuery)}
                placeholder="Search books, lab gear, software, dorm needs..."
                className="bg-transparent text-sm text-ink w-full outline-none"
              />
              {role === "buyer" && (
                <button
                  type="button"
                  onClick={() => setShowAdvancedSearch(true)}
                  className="ml-2 text-ink hover:opacity-75"
                  title="Advanced Search"
                >
                  <SvgIcon name="filter" className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleTabSwitch("settings")}
            title="Settings"
            className={`p-2 inner-input ${activeTab === "settings" ? "bg-white/25" : "hover:bg-white/15"}`}
          >
            <SvgIcon name="settings" className="w-5 h-5" />
          </button>

          {(role === "buyer" || role === "merchant") && (
            <button
              type="button"
              onClick={() => setShowNotificationsPopover((v) => !v)}
              title="Notifications"
              className={`p-2 inner-input relative ${showNotificationsPopover ? "bg-white/25" : "hover:bg-white/15"}`}
            >
              <SvgIcon name="bell" className="w-5 h-5" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cream" />
              )}
            </button>
          )}

          {role === "buyer" && (
            <button
              type="button"
              onClick={() => handleTabSwitch("cart")}
              title="Cart"
              className={`p-2 inner-input relative ${activeTab === "cart" ? "bg-white/25" : "hover:bg-white/15"}`}
            >
              <SvgIcon name="cart" className="w-5 h-5" />
              {cartOrders.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cream" />
              )}
            </button>
          )}

          {role === "merchant" && (
            <>
              <button
                type="button"
                onClick={() => handleTabSwitch("catalogue")}
                title="Catalogue"
                className={`p-2 inner-input ${activeTab === "catalogue" ? "bg-white/25" : "hover:bg-white/15"}`}
              >
                <SvgIcon name="catalogue" className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch("orders")}
                title="Orders & Rents"
                className={`p-2 inner-input ${activeTab === "orders" ? "bg-white/25" : "hover:bg-white/15"}`}
              >
                <SvgIcon name="orders" className="w-5 h-5" />
              </button>
            </>
          )}

          {role === "moderator" && (
            <>
              <button
                type="button"
                onClick={() => handleTabSwitch("reports")}
                title="Reports"
                className={`p-2 inner-input relative ${activeTab === "reports" ? "bg-white/25" : "hover:bg-white/15"}`}
              >
                <SvgIcon name="megaphone" className="w-5 h-5" />
                {unreadReportCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-cream" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleTabSwitch("users")}
                title="Accounts"
                className={`p-2 inner-input ${activeTab === "users" ? "bg-white/25" : "hover:bg-white/15"}`}
              >
                <SvgIcon name="users" className="w-5 h-5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => handleTabSwitch("profile")}
            title="Profile"
            className={`p-2 inner-input flex items-center gap-1.5 ${activeTab === "profile" ? "bg-white/25" : "hover:bg-white/15"}`}
          >
            <SvgIcon name="profile" className="w-5 h-5" />
            {isGuestExplore && <span className="text-xs font-semibold">Log In</span>}
          </button>
        </div>
      </header>
    );
  };

  // Mobile Bottom Navigation
  const renderMobileBottomNav = () => {
    if (!isMobile) return null;

    if (role === "buyer") {
      return (
        <nav className="fixed bottom-0 inset-x-0 z-30 bg-creamSoft border-t border-ink/15 h-16 grid grid-cols-3">
          {[
            { key: "home", label: "Home", icon: "home" },
            { key: "search", label: "Search", icon: "search" },
            { key: "profile", label: "Profile", icon: "profile" }
          ].map((item) => {
            const active = activeTab === item.key && !viewedUserProfile;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleTabSwitch(item.key)}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  active ? "accent-text border-t-2 accent-border" : "text-inkMuted"
                }`}
              >
                <SvgIcon name={item.icon} className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      );
    }

    if (role === "merchant") {
      return (
        <nav className="fixed bottom-0 inset-x-0 z-30 bg-creamSoft border-t border-ink/15 h-16 grid grid-cols-3">
          {[
            { key: "home", label: "Home", icon: "home" },
            { key: "catalogue", label: "Catalogue", icon: "catalogue" },
            { key: "profile", label: "Profile", icon: "profile" }
          ].map((item) => {
            const active = activeTab === item.key && !viewedUserProfile;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleTabSwitch(item.key)}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  active ? "accent-text border-t-2 accent-border" : "text-inkMuted"
                }`}
              >
                <SvgIcon name={item.icon} className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      );
    }

    return (
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-creamSoft border-t border-ink/15 h-16 grid grid-cols-4">
        {[
          { key: "home", label: "Home", icon: "home" },
          { key: "search", label: "Search", icon: "search" },
          { key: "users", label: "Users", icon: "users" },
          { key: "profile", label: "Profile", icon: "profile" }
        ].map((item) => {
          const active = activeTab === item.key && !viewedUserProfile;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleTabSwitch(item.key)}
              className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold ${
                active ? "accent-text border-t-2 accent-border" : "text-inkMuted"
              }`}
            >
              <SvgIcon name={item.icon} className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    );
  };

  // Product Card Component
  const renderProductCard = (item, showMerchant = true) => (
    <div
      key={item.id}
      onClick={() => {
        setSelectedProduct(item);
        setProductQty(1);
      }}
      className="bg-creamSoft border border-ink/15 outer-card p-3 flex flex-col cursor-pointer hover:border-avocado transition-colors"
    >
      <div className="w-full aspect-square bg-white inner-card overflow-hidden flex items-center justify-center border border-ink/10">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
        ) : (
          <SvgIcon name="image" className="w-8 h-8 text-inkMuted/40" />
        )}
      </div>
      <div className="mt-2.5 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-sm font-bold text-ink line-clamp-2">{item.name}</p>
          <p className="text-sm font-semibold accent-text mt-1">
            {formatRupiah(item.price)}
            {item.listingType === "Rent" ? ` / ${item.rentUnit || "day"}` : ""}
            <span className="text-xs font-medium text-inkMuted"> • {item.listingType === "Rent" ? "Rental" : "Buy"}</span>
          </p>
        </div>
        {showMerchant && (
          <div className="mt-2 pt-1.5 border-t border-ink/10 text-xs text-inkMuted space-y-0.5">
            <p className="font-medium text-ink truncate">{item.merchantName}</p>
            <p className="truncate">{item.university}</p>
          </div>
        )}
      </div>
    </div>
  );

  // ===================== BUYER MODE HOME =====================
  const renderBuyerHome = () => {
    const completedHistory = currentUser
      ? cartOrders.filter(
          (o) =>
            o.buyerId === currentUser.id &&
            (o.status === "Already grabbed" || o.status === "Already returned")
        )
      : [];

    return (
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-5 space-y-6">
        {/* Welcome banner */}
        <div className="home-promo buyer-promo w-full min-h-36 md:min-h-48 border border-avocado/30 outer-card bg-creamSoft/60 flex flex-col justify-between p-4 md:p-6">
          <div className="flex items-center justify-between gap-4"><div><p className="text-[11px] uppercase tracking-[.15em] font-bold accent-text">Campus marketplace</p><h2 className="text-lg md:text-2xl font-bold text-ink mt-1">Find it. Share it. Pass it on.</h2><p className="text-xs md:text-sm text-inkMuted mt-1">Useful things, closer to your campus community.</p></div><div className="promo-art buyer-art"><span>↗</span><i>✳</i></div></div>
          {!isMobile && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[240px] flex items-center bg-white border border-ink/20 inner-input px-3.5 py-2.5">
                <SvgIcon name="search" className="w-4 h-4 text-inkMuted mr-2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && triggerSearch(searchQuery)}
                  placeholder="Search books, lab coats, apps, dorm needs..."
                  className="w-full text-sm text-ink outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setTxTypeFilter({ borrow: true, buy: false });
                  setActiveTab("search");
                }}
                className="px-6 py-2.5 bg-creamSoft border-2 accent-border inner-input text-sm font-bold text-ink flex items-center gap-2"
              >
                <SvgIcon name="borrow" className="w-5 h-5 accent-text" />
                <span>BORROW</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setTxTypeFilter({ borrow: false, buy: true });
                  setActiveTab("search");
                }}
                className="px-6 py-2.5 primary-btn inner-input text-sm font-bold flex items-center gap-2"
              >
                <SvgIcon name="buy" className="w-5 h-5" />
                <span>BUY</span>
              </button>
            </div>
          )}
        </div>

        {isMobile && (
          <>
            <div className="flex items-center bg-creamSoft border border-ink/20 inner-input px-3.5 py-2.5">
              <SvgIcon name="search" className="w-4 h-4 text-inkMuted mr-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && triggerSearch(searchQuery)}
                placeholder="Search books, lab coats, apps..."
                className="w-full bg-transparent text-sm text-ink outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setTxTypeFilter({ borrow: true, buy: false });
                  setActiveTab("search");
                }}
                className="bg-creamSoft border-2 accent-border outer-card py-5 px-3 flex flex-col items-center justify-center text-center"
              >
                <SvgIcon name="borrow" className="w-8 h-8 accent-text mb-1.5" />
                <span className="text-base font-bold text-ink">BORROW</span>
                <span className="text-xs text-inkMuted mt-0.5">Rent student items</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setTxTypeFilter({ borrow: false, buy: true });
                  setActiveTab("search");
                }}
                className="bg-creamSoft border-2 accent-border outer-card py-5 px-3 flex flex-col items-center justify-center text-center"
              >
                <SvgIcon name="buy" className="w-8 h-8 accent-text mb-1.5" />
                <span className="text-base font-bold text-ink">BUY</span>
                <span className="text-xs text-inkMuted mt-0.5">Buy student gear</span>
              </button>
            </div>
          </>
        )}

        {/* 8 Borderless Category Icons */}
        <div>
          {!isMobile && <h2 className="text-base font-bold text-ink mb-3">Find By Category</h2>}
          <div className="grid grid-cols-4 md:grid-cols-8 gap-3">
            {ALL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setTxTypeFilter({ borrow: true, buy: true });
                  setCurrentPage(1);
                  setActiveTab("search");
                }}
                className="flex flex-col items-center text-center py-2 px-1 hover:opacity-80"
              >
                <SvgIcon name={cat} className="w-7 h-7 text-ink mb-1.5" />
                <span className="text-xs font-medium text-ink leading-tight">{cat}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Explore / Recently Ordered */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">
              {isMobile ? "Recently Borrowed & Bought" : "Explore"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory(null);
                setTxTypeFilter({ borrow: true, buy: true });
                setActiveTab("search");
              }}
              className="text-sm font-semibold accent-text"
            >
              See All
            </button>
          </div>

          {products.length === 0 && completedHistory.length === 0 ? (
            <EmptyState
              title="Page empty"
              subtitle="No student listings have been posted yet."
            />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              {products.slice(0, 8).map((p) => renderProductCard(p))}
            </div>
          )}
        </div>
      </div>
    );
  };

  // ===================== SEARCH / FOR YOU / CATEGORIZED SHOP PAGE =====================
  const renderSearchPage = () => {
    const filtered = getFilteredProducts();
    const perPage = isMobile ? 30 : 50;
    const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
    const pagedItems = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

    return (
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-5">
        {selectedCategory && (
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-lg font-bold text-ink">{selectedCategory}</h1>
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className="text-xs font-semibold accent-text underline"
            >
              Clear category
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-6">
          {/* Desktop Left Filter Sidebar */}
          {!isMobile && (
            <aside className="w-60 shrink-0 space-y-4">
              <h2 className="text-base font-bold text-ink">Filter</h2>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">City</label>
                <input
                  type="text"
                  placeholder="City name"
                  value={locationFilter.city}
                  onChange={(e) => setLocationFilter({ ...locationFilter, city: e.target.value })}
                  className="w-full px-3 py-2 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">University</label>
                <input
                  type="text"
                  placeholder="University name"
                  value={locationFilter.university}
                  onChange={(e) => setLocationFilter({ ...locationFilter, university: e.target.value })}
                  className="w-full px-3 py-2 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Price Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Min Rp"
                    value={priceFilter.min}
                    onChange={(e) => setPriceFilter({ ...priceFilter, min: e.target.value })}
                    className="w-full px-2.5 py-2 bg-creamSoft border border-ink/20 inner-input text-xs text-ink"
                  />
                  <input
                    type="number"
                    placeholder="Max Rp"
                    value={priceFilter.max}
                    onChange={(e) => setPriceFilter({ ...priceFilter, max: e.target.value })}
                    className="w-full px-2.5 py-2 bg-creamSoft border border-ink/20 inner-input text-xs text-ink"
                  />
                </div>
                {priceFilter.min !== "" && priceFilter.max !== "" && Number(priceFilter.min) > Number(priceFilter.max) && (
                  <p className="text-xs text-red-700 font-medium mt-1">
                    Min price must be less than or equal to max price.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setLocationFilter({ city: "", university: "" });
                  setPriceFilter({ min: "", max: "" });
                  setTxTypeFilter({ borrow: true, buy: true });
                }}
                className="w-full py-2 border border-ink/25 inner-input text-xs font-semibold text-ink"
              >
                Reset Filters
              </button>
            </aside>
          )}

          {/* Main Results Area */}
          <div className="flex-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-1.5 bg-creamSoft border border-ink/25 inner-input text-xs font-semibold text-ink"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="bestselling">Best Selling</option>
                </select>

                {isMobile && (
                  <button
                    type="button"
                    onClick={() => setShowLocationModal(true)}
                    className="px-3 py-1.5 bg-creamSoft border border-ink/25 inner-input text-xs font-semibold text-ink flex items-center gap-1"
                  >
                    <SvgIcon name="pin" className="w-3.5 h-3.5" />
                    <span>
                      {locationFilter.university || locationFilter.city
                        ? `${locationFilter.university || locationFilter.city}`
                        : "Location: All"}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTxTypeFilter({ ...txTypeFilter, buy: !txTypeFilter.buy })}
                  className={`px-3 py-1.5 inner-input text-xs font-semibold border ${
                    txTypeFilter.buy ? "primary-btn border-transparent" : "bg-creamSoft border-ink/25 text-ink"
                  }`}
                >
                  Buy
                </button>
                <button
                  type="button"
                  onClick={() => setTxTypeFilter({ ...txTypeFilter, borrow: !txTypeFilter.borrow })}
                  className={`px-3 py-1.5 inner-input text-xs font-semibold border ${
                    txTypeFilter.borrow ? "primary-btn border-transparent" : "bg-creamSoft border-ink/25 text-ink"
                  }`}
                >
                  Rental
                </button>
              </div>
            </div>

            {pagedItems.length === 0 ? (
              <EmptyState
                title="Page empty"
                subtitle="No matching items found. Try adjusting your search or filters."
              />
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                  {pagedItems.map((p) => renderProductCard(p))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-4">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
                        className={`w-8 h-8 inner-input text-xs font-bold ${
                          currentPage === pageNum
                            ? "primary-btn"
                            : "bg-creamSoft border border-ink/20 text-ink"
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ===================== CART PAGE (BUYER) =====================
  const renderCartPage = () => {
    const myCart = cartOrders.filter((o) => o.buyerId === currentUser?.id);

    const statusOptions = [
      "Not requested yet",
      "Requesting",
      "Accepted",
      "Canceled",
      "Packed",
      "Ready to grab",
      "Rented until",
      "Already returned",
      "Overdue",
      "Already grabbed"
    ];

    let filtered = [...myCart];
    if (cartOnlyType !== "all") {
      filtered = filtered.filter((o) => o.type.toLowerCase() === cartOnlyType);
    }
    if (cartOnlyStatus !== "all") {
      filtered = filtered.filter((o) => o.status === cartOnlyStatus);
    }

    if (cartSortBy === "name") {
      filtered.sort((a, b) => a.productName.localeCompare(b.productName));
    } else if (cartSortBy === "type") {
      filtered.sort((a, b) => a.type.localeCompare(b.type));
    } else if (cartSortBy === "status") {
      filtered.sort((a, b) => a.status.localeCompare(b.status));
    } else {
      filtered.sort((a, b) => b.updatedAt - a.updatedAt);
    }

    const deletableStatuses = ["Canceled", "Already grabbed", "Already returned"];
    const selectedItems = filtered.filter((o) => cartSelectedIds.includes(o.id));
    const selectedTotal = selectedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const canBatchAction =
      selectedItems.length > 0 && selectedItems.every((item) => deletableStatuses.includes(item.status));

    const toggleSelectOrder = (id) => {
      setCartSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    };

    const handleBatchDelete = () => {
      if (!canBatchAction) {
        showToast("Only Canceled, Already grabbed, or Already returned items can be deleted");
        return;
      }
      setCartOrders((prev) => prev.filter((o) => !cartSelectedIds.includes(o.id)));
      setCartSelectedIds([]);
      setCartSelectMode(false);
      showToast("Selected items removed");
    };

    const handleBatchOrderAgain = () => {
      if (!canBatchAction) {
        showToast("Select completed or canceled items to order again");
        return;
      }
      const clones = selectedItems.map((item, idx) => ({
        ...item,
        id: "ord-" + Date.now() + "-" + idx,
        status: "Not requested yet",
        updatedAt: Date.now()
      }));
      setCartOrders((prev) => [...clones, ...prev]);
      setCartSelectedIds([]);
      setCartSelectMode(false);
      showToast("Added back to cart as new draft");
    };

    return (
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold text-ink">My Cart</h1>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cartSortBy}
              onChange={(e) => setCartSortBy(e.target.value)}
              className="px-3 py-1.5 bg-creamSoft border border-ink/20 inner-input text-xs font-semibold text-ink"
            >
              <option value="date">Sort: Status Date</option>
              <option value="status">Sort: Status</option>
              <option value="type">Sort: Buy / Borrow</option>
              <option value="name">Sort: Product Name</option>
            </select>

            <select
              value={cartOnlyType}
              onChange={(e) => setCartOnlyType(e.target.value)}
              className="px-3 py-1.5 bg-creamSoft border border-ink/20 inner-input text-xs font-semibold text-ink"
            >
              <option value="all">Show: All Types</option>
              <option value="buy">Only Buy</option>
              <option value="borrow">Only Borrow</option>
            </select>

            <select
              value={cartOnlyStatus}
              onChange={(e) => setCartOnlyStatus(e.target.value)}
              className="px-3 py-1.5 bg-creamSoft border border-ink/20 inner-input text-xs font-semibold text-ink"
            >
              <option value="all">Show: All Statuses</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Selection Toolbar */}
        {(!isMobile || cartSelectMode || cartSelectedIds.length > 0) && filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 px-3.5 bg-creamSoft border border-ink/15 inner-card text-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (cartSelectedIds.length === filtered.length) {
                    setCartSelectedIds([]);
                  } else {
                    setCartSelectedIds(filtered.map((o) => o.id));
                  }
                }}
                className="font-bold accent-text"
              >
                {cartSelectedIds.length === filtered.length ? "Unselect All" : `Select All (${filtered.length})`}
              </button>
              <span className="font-semibold text-ink">Selected Total: {formatRupiah(selectedTotal)}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canBatchAction}
                onClick={handleBatchOrderAgain}
                className={`px-3 py-1.5 inner-input font-semibold ${
                  canBatchAction ? "primary-btn" : "bg-ink/10 text-inkMuted cursor-not-allowed"
                }`}
              >
                Buy / Borrow Again
              </button>
              <button
                type="button"
                disabled={!canBatchAction}
                onClick={handleBatchDelete}
                className={`px-3 py-1.5 inner-input font-semibold ${
                  canBatchAction ? "bg-red-700 text-white" : "bg-ink/10 text-inkMuted cursor-not-allowed"
                }`}
              >
                Delete
              </button>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            title="Page empty"
            subtitle="Your cart has no items yet."
            actionLabel="Browse Items"
            onAction={() => setActiveTab("search")}
          />
        ) : (
          <div className="divide-y divide-ink/15 border-t border-b border-ink/15">
            {filtered.map((order) => {
              const isSelected = cartSelectedIds.includes(order.id);
              return (
                <div
                  key={order.id}
                  onMouseDown={() => {
                    if (isMobile) {
                      longPressTimer.current = setTimeout(() => {
                        setCartSelectMode(true);
                        toggleSelectOrder(order.id);
                      }, 500);
                    }
                  }}
                  onMouseUp={() => clearTimeout(longPressTimer.current)}
                  onTouchStart={() => {
                    if (isMobile) {
                      longPressTimer.current = setTimeout(() => {
                        setCartSelectMode(true);
                        toggleSelectOrder(order.id);
                      }, 500);
                    }
                  }}
                  onTouchEnd={() => clearTimeout(longPressTimer.current)}
                  onClick={() => {
                    if (cartSelectMode) {
                      toggleSelectOrder(order.id);
                    } else {
                      setSelectedCartOrder(order);
                    }
                  }}
                  className={`py-3.5 px-2 flex items-center gap-3 cursor-pointer ${
                    isSelected ? "bg-avocado/10" : "hover:bg-creamSoft/60"
                  }`}
                >
                  {(!isMobile || cartSelectMode) && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleSelectOrder(order.id)}
                      className="w-4 h-4 accent-avocado"
                    />
                  )}

                  <div className="w-14 h-14 bg-white border border-ink/15 inner-card overflow-hidden flex items-center justify-center shrink-0">
                    {order.productImage ? (
                      <img src={order.productImage} alt={order.productName} className="w-full h-full object-cover" />
                    ) : (
                      <SvgIcon name="image" className="w-6 h-6 text-inkMuted/40" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-ink truncate">{order.productName}</p>
                    <p className="text-xs text-inkMuted">
                      {order.merchantName} • {order.type} • Qty: {order.quantity}
                    </p>
                    <p className="text-xs font-semibold accent-text mt-1">
                      {order.status}
                      {order.status === "Rented until" && order.rentUntilDate ? ` (${order.rentUntilDate})` : ""}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-ink">{formatRupiah(order.price * order.quantity)}</p>
                    <p className="text-xs text-inkMuted mt-0.5">Qty: {order.quantity}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // ===================== NOTIFICATIONS PAGE =====================
  const renderNotificationsPage = () => {
    const myNotifs = notifications.filter((n) => n.userId === currentUser?.id);
    const displayed = myNotifs.filter((n) => (n.category || "shop") === notifFilter);

    const toggleNotifSelect = (id) => {
      setNotifSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

    return (
      <div className="max-w-3xl mx-auto px-4 md:px-4 py-3 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {[
              { key: "shop", label: "Shop Updates" },
              { key: "platform", label: "Platform Updates" }
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setNotifFilter(tab.key)}
                className={`px-3.5 py-1.5 inner-input text-xs font-semibold border ${
                  notifFilter === tab.key ? "primary-btn border-transparent" : "bg-creamSoft border-ink/20 text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {notifSelectedIds.length === 0 && displayed.some((n) => !n.read) && (
            <button type="button" onClick={() => setNotifications((prev) => prev.map((n) => displayed.some((d) => d.id === n.id) ? { ...n, read: true } : n))} className="text-xs font-bold accent-text">Read all</button>
          )}
          {notifSelectedIds.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNotifications((prev) =>
                    prev.map((n) => (notifSelectedIds.includes(n.id) ? { ...n, read: true } : n))
                  );
                  setNotifSelectedIds([]);
                }}
                className="px-3 py-1.5 primary-btn inner-input text-xs font-semibold"
              >
                Mark Read
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotifications((prev) => prev.filter((n) => !notifSelectedIds.includes(n.id)));
                  setNotifSelectedIds([]);
                }}
                className="px-3 py-1.5 bg-red-700 text-white inner-input text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          )}
        </div>

        {displayed.length === 0 ? (
          <EmptyState title="Page empty" subtitle="No notifications yet." />
        ) : (
          <div className="divide-y divide-ink/15 border-t border-b border-ink/15">
            {displayed.map((n) => (
              <div
                key={n.id}
                onMouseDown={() => {
                  if (isMobile) {
                    longPressTimer.current = setTimeout(() => toggleNotifSelect(n.id), 500);
                  }
                }}
                onMouseUp={() => clearTimeout(longPressTimer.current)}
                onClick={() => {
                  if (notifSelectedIds.includes(n.id)) return;
                  if (notifSelectedIds.length > 0) { toggleNotifSelect(n.id); return; }
                  setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                  setSelectedNotif(n);
                  setShowNotificationsPopover(false);
                }}
                className={`py-3.5 px-2 flex items-start gap-3 cursor-pointer ${
                  !n.read ? "bg-avocado/10" : "hover:bg-creamSoft/60"
                }`}
              >
                {(!isMobile || notifSelectedIds.length > 0) && (
                  <input
                    type="checkbox"
                    checked={notifSelectedIds.includes(n.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleNotifSelect(n.id)}
                    className="mt-1 w-4 h-4 accent-avocado"
                  />
                )}
                <div className="w-9 h-9 rounded-full bg-avocado/10 text-avocado flex items-center justify-center shrink-0 mt-0.5">
                  <SvgIcon name={(n.category || "shop") === "platform" ? "bell" : "orders"} className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className={`text-sm text-ink ${!n.read ? "font-bold" : "font-semibold"}`}>{n.title}</p>
                  <p className="text-xs text-inkMuted mt-0.5">{n.body}</p>
                  <p className="text-xs text-inkMuted mt-1">{n.time}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ===================== SETTINGS PAGE =====================
  const renderSettingsPage = () => {
    const handleClearCompletedHistory = () => {
      if (!currentUser) return;
      // Only clear items already returned or already received safely
      setCartOrders((prev) =>
        prev.filter(
          (o) =>
            !(
              o.buyerId === currentUser.id &&
              (o.status === "Already grabbed" || o.status === "Already returned")
            )
        )
      );
      showToast("Completed borrow & purchase history cleared");
    };

    return (
      <div className="max-w-2xl mx-auto px-4 md:px-6 py-5 space-y-6">
        {/* Campus & Location */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-ink">Campus & Location</h2>
          <button
            type="button"
            onClick={() => setShowDefaultLocModal(true)}
            className="w-full py-3 px-3.5 bg-creamSoft border border-ink/15 inner-card flex items-center justify-between text-left"
          >
            <span className="text-sm font-medium text-ink">Default Location & Campus</span>
            <span className="text-xs font-semibold text-inkMuted">
              {defaultLocation.city || defaultLocation.university
                ? `${defaultLocation.city}${defaultLocation.city && defaultLocation.university ? " • " : ""}${defaultLocation.university}`
                : "Not set"}
            </span>
          </button>
        </section>

        {/* Appearance */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-ink">Appearance</h2>
          <div>
            <p className="text-xs font-medium text-inkMuted mb-1.5">Theme Mode</p>
            <div className="grid grid-cols-3 border border-ink/20 inner-input overflow-hidden bg-creamSoft">
              {[
                { key: "green", label: "Green (Avocado)" },
                { key: "light", label: "Light (Cream)" },
                { key: "dark", label: "Dark Mode" }
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setThemeMode(m.key)}
                  className={`py-2 text-xs font-semibold ${
                    themeMode === m.key ? "primary-btn" : "text-ink"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-sm font-medium text-ink">Push Notifications on Phone</span>
            <button
              type="button"
              onClick={() => setPushEnabled(!pushEnabled)}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                pushEnabled ? "bg-avocado" : "bg-ink/25"
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  pushEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between py-2">
            <span className="text-sm font-medium text-ink">App Language</span>
            <select
              value={appLanguage}
              onChange={(e) => setAppLanguage(e.target.value)}
              className="bg-transparent text-sm font-semibold text-ink outline-none"
            >
              <option value="English">English</option>
              <option value="Bahasa Indonesia">Bahasa Indonesia</option>
            </select>
          </div>
        </section>

        {/* Role-specific Settings */}
        {role === "buyer" && (
          <section className="space-y-2 border-t border-ink/15 pt-4">
            <h2 className="text-sm font-bold text-ink">History</h2>
            <button
              type="button"
              onClick={() => {
                setSearchHistory([]);
                showToast("Search history cleared");
              }}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Clear Search History
            </button>
            <button
              type="button"
              onClick={handleClearCompletedHistory}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Clear Completed Borrow & Purchase History
            </button>
            <button
              type="button"
              onClick={() => {
                setCartOrders((prev) =>
                  prev.filter((o) => !(o.buyerId === currentUser?.id && o.status === "Not requested yet"))
                );
                showToast("Unrequested cart items cleared");
              }}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Empty Unrequested Cart Items
            </button>
            <button
              type="button"
              onClick={() => {
                setNotifications((prev) => prev.filter((n) => n.userId !== currentUser?.id));
                showToast("All notifications cleared");
              }}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Clear All Notifications
            </button>
          </section>
        )}

        {role === "merchant" && (
          <section className="space-y-2 border-t border-ink/15 pt-4">
            <h2 className="text-sm font-bold text-ink">Merchant Preferences</h2>
            <button
              type="button"
              onClick={() => setActiveTab("add-product")}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Manage Product Categories & Listings
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Review Active Rents & COD Schedules
            </button>
            <button
              type="button"
              onClick={() => {
                setNotifications((prev) => prev.filter((n) => n.userId !== currentUser?.id));
                showToast("All notifications cleared");
              }}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Clear All Notifications
            </button>
          </section>
        )}

        {role === "moderator" && (
          <section className="space-y-2 border-t border-ink/15 pt-4">
            <h2 className="text-sm font-bold text-ink">Moderation Management</h2>
            <button
              type="button"
              onClick={() => setShowBannedListModal(true)}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Banned Accounts List
            </button>
            <button
              type="button"
              onClick={() => setShowManageReportsModal(true)}
              className="w-full py-2.5 text-left text-sm font-medium text-ink hover:opacity-75"
            >
              Manage Opened Report History
            </button>
          </section>
        )}

        {/* Help & Terms (Empty placeholders as instructed) */}
        <section className="space-y-2 border-t border-ink/15 pt-4">
          <h2 className="text-sm font-bold text-ink">Help & Terms</h2>
          <div className="py-2 text-sm text-inkMuted">Help Center & FAQ</div>
          <div className="py-2 text-sm text-inkMuted">Report an Issue</div>
          <div className="py-2 text-sm text-inkMuted">Terms of Service & Privacy</div>
        </section>

        <div className="pt-4 text-center space-y-2">
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="text-sm font-bold text-red-700"
          >
            Reset Settings to Default
          </button>
        </div>
      </div>
    );
  };

  // ===================== VIEW: PROFILE PAGE (OWN ACCOUNT) =====================
  const renderOwnProfilePage = () => {
    if (!currentUser) return null;
    const { avg, count } = getUserAverageRating(currentUser.id);
    const myReviews = reviews.filter((r) => r.targetUserId === currentUser.id);
    const myActivities = loginActivities.filter((a) => a.userId === currentUser.id);
    const myHistory = cartOrders.filter(
      (o) =>
        o.buyerId === currentUser.id &&
        (o.status === "Already grabbed" || o.status === "Already returned")
    );

    return (
      <div className="max-w-2xl mx-auto px-4 md:px-6 py-5 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-ink/15">
          <label className="profile-photo-wrap w-20 h-20 rounded-full bg-avocado text-white flex items-center justify-center text-xl font-bold shrink-0 overflow-hidden cursor-pointer relative" title="Change profile photo">
            {currentUser.photoUrl ? <img src={currentUser.photoUrl} alt="Profile" className="w-full h-full object-cover" /> : currentUser.fullName.charAt(0).toUpperCase()}
            <span className="absolute inset-x-0 bottom-0 bg-black/45 text-white text-[9px] text-center py-1">Edit photo</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageFileUpload(e.target.files[0], (url) => { const updated = { ...currentUser, photoUrl: url }; setCurrentUser(updated); setAccounts((prev) => prev.map((a) => a.id === updated.id ? updated : a)); })} />
          </label>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-ink">{currentUser.fullName}</h1>
            <p className="text-xs font-semibold accent-text mt-0.5">
              Verified Student ({currentUser.email.split("@")[1] || "ac.id"})
            </p>
            <p className="text-xs text-inkMuted mt-0.5">
              {currentUser.university}{currentUser.city ? ` • ${currentUser.city}` : ""}
            </p>
          </div>
        </div>

        {/* Student Identity (Read-only) */}
        <section className="space-y-2.5 pb-4 border-b border-ink/15">
          <h2 className="text-sm font-bold text-ink">Student Identity</h2>
          <div className="flex justify-between text-sm">
            <span className="text-inkMuted">Full Name</span>
            <span className="font-semibold text-ink">{currentUser.fullName}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-inkMuted">Campus Email</span>
            <span className="font-semibold text-ink">{currentUser.email}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-inkMuted">Role</span>
            <span className="font-semibold text-ink capitalize">{currentUser.role}</span>
          </div>
        </section>

        <section className="space-y-2.5 pb-4 border-b border-ink/15">
          <div className="flex items-center justify-between"><h2 className="text-sm font-bold text-ink">Contact Details</h2><span className="text-[11px] text-inkMuted">Editable</span></div>
          <label className="block text-xs font-semibold text-inkMuted">Phone / WhatsApp number</label>
          <div className="flex gap-2">
            <input type="tel" value={profilePhoneDraft} onChange={(e) => setProfilePhoneDraft(e.target.value)} placeholder="Add phone number" className="flex-1 min-w-0 px-3 py-2 bg-white border border-ink/20 inner-input text-sm" />
            <button type="button" onClick={() => { const updated = { ...currentUser, whatsapp: profilePhoneDraft.trim() }; setCurrentUser(updated); setAccounts((prev) => prev.map((a) => a.id === updated.id ? updated : a)); setProfilePhoneDraft(""); showToast("Phone number updated"); }} className="px-4 py-2 primary-btn inner-input text-xs font-bold">Save</button>
          </div>
        </section>

        {/* Account & Security */}
        <section className="space-y-2 pb-4 border-b border-ink/15">
          <h2 className="text-sm font-bold text-ink">Account & Security</h2>
          <button
            type="button"
            onClick={() => setShowChangePasswordModal(true)}
            className="w-full py-2.5 flex items-center justify-between text-sm font-medium text-ink"
          >
            <span>Change Password</span>
            <span className="text-inkMuted">&gt;</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLoginActivityModal(true)}
            className="w-full py-2.5 flex items-center justify-between text-sm font-medium text-ink"
          >
            <span>Login Activity ({myActivities.length})</span>
            <span className="text-inkMuted">&gt;</span>
          </button>
        </section>

        {/* Activity & Trust (No Saved Items / Wishlist) */}
        <section className="space-y-2 pb-4 border-b border-ink/15">
          <h2 className="text-sm font-bold text-ink">Activity & Trust</h2>
          <button
            type="button"
            onClick={() => setShowMyRatingsModal(true)}
            className="w-full py-2.5 flex items-center justify-between text-sm font-medium text-ink"
          >
            <span>My Ratings & Reviews ({avg} ★ • {count})</span>
            <span className="text-inkMuted">&gt;</span>
          </button>
          {role === "buyer" && (
            <button
              type="button"
              onClick={() => {
                setCartOnlyStatus("Already grabbed");
                setActiveTab("cart");
              }}
              className="w-full py-2.5 flex items-center justify-between text-sm font-medium text-ink"
            >
              <span>Borrow & Purchase History ({myHistory.length})</span>
              <span className="text-inkMuted">&gt;</span>
            </button>
          )}
        </section>

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={handleLogout}
            className="px-6 py-2.5 border border-red-700 text-red-700 inner-input text-sm font-bold"
          >
            Log Out
          </button>
        </div>
      </div>
    );
  };

  // ===================== MERCHANT HOME & CATALOGUE =====================
  const renderMerchantHome = () => {
    const myProducts = products.filter((p) => p.merchantId === currentUser?.id);

    return (
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-5 space-y-6">
        {/* Merchant welcome banner */}
        <div className="home-promo merchant-promo w-full border border-avocado/30 outer-card bg-creamSoft/60 p-5 md:p-7 flex items-center justify-between gap-4 min-h-[150px]">
          <div><p className="text-[11px] uppercase tracking-[.15em] font-bold accent-text">Your little campus shop</p><h2 className="text-lg md:text-2xl font-bold text-ink mt-1">Give good things a second home.</h2><p className="text-xs md:text-sm text-inkMuted mt-1 max-w-md">List items, connect with students, and make sharing easier.</p></div><div className="promo-art merchant-art"><span>♡</span><i>↗</i></div>
          <div>
            <button
              type="button"
              onClick={() => setActiveTab("add-product")}
              className="px-6 py-3 primary-btn inner-input text-sm font-bold inline-flex items-center gap-2"
            >
              <SvgIcon name="plus" className="w-4 h-4" />
              <span>Add New Product</span>
            </button>
          </div>
        </div>

        {/* Your Catalogue */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Your Catalogue</h2>
            <button
              type="button"
              onClick={() => setActiveTab("catalogue")}
              className="text-sm font-semibold accent-text"
            >
              See All
            </button>
          </div>

          {myProducts.length === 0 ? (
            <EmptyState
              title="Page empty"
              subtitle="You have not added any products yet."
              actionLabel="+ Add New Product"
              onAction={() => setActiveTab("add-product")}
            />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              {myProducts.slice(0, 8).map((p) => renderProductCard(p, false))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderMerchantCataloguePage = () => {
    const myProducts = products.filter((p) => p.merchantId === currentUser?.id);
    return (
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-5 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-ink">Catalogue ({myProducts.length})</h1>
          <button
            type="button"
            onClick={() => setActiveTab("add-product")}
            className="px-4 py-2 primary-btn inner-input text-xs font-bold inline-flex items-center gap-1.5"
          >
            <SvgIcon name="plus" className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>

        {myProducts.length === 0 ? (
          <EmptyState
            title="Page empty"
            subtitle="No items in your catalogue yet."
            actionLabel="+ Add New Product"
            onAction={() => setActiveTab("add-product")}
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            {myProducts.map((p) => renderProductCard(p, false))}
          </div>
        )}
      </div>
    );
  };

  // ===================== ADD NEW PRODUCT (MERCHANT) =====================
  const renderAddProductPage = () => {
    const availableCats = [...CORE_CATEGORIES, ...customCategories];
    return (
      <div className="max-w-xl mx-auto px-4 md:px-6 py-5">
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <label className="block border-2 border-dashed border-ink/25 outer-card bg-creamSoft p-6 text-center cursor-pointer hover:border-avocado">
            {newProductForm.imageUrl ? (
              <img
                src={newProductForm.imageUrl}
                alt="Preview"
                className="h-36 mx-auto object-contain inner-card"
              />
            ) : (
              <div className="space-y-1">
                <SvgIcon name="image" className="w-7 h-7 mx-auto text-inkMuted" />
                <p className="text-sm font-bold text-ink">+ Add Image</p>
                <p className="text-xs text-inkMuted">Upload product photo</p>
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                handleImageFileUpload(e.target.files[0], (dataUrl) =>
                  setNewProductForm({ ...newProductForm, imageUrl: dataUrl })
                )
              }
            />
          </label>

          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Product Name</label>
            <input
              type="text"
              placeholder="Enter product name"
              value={newProductForm.name}
              onChange={(e) => setNewProductForm({ ...newProductForm, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Description</label>
            <textarea
              rows="3"
              placeholder="Describe condition, size, specifications, and meetup details..."
              value={newProductForm.description}
              onChange={(e) => setNewProductForm({ ...newProductForm, description: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Category</label>
            <select
              value={newProductForm.category}
              onChange={(e) => setNewProductForm({ ...newProductForm, category: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
            >
              {availableCats.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
              <option value="__new__">+ Add new category...</option>
            </select>
            {newProductForm.category === "__new__" && (
              <input
                type="text"
                placeholder="Type new category name"
                value={newProductForm.customCategoryInput}
                onChange={(e) => setNewProductForm({ ...newProductForm, customCategoryInput: e.target.value })}
                className="mt-2 w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">Listing Type</label>
              <select
                value={newProductForm.listingType}
                onChange={(e) => setNewProductForm({ ...newProductForm, listingType: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
              >
                <option value="Buy">Buy</option>
                <option value="Rent">Rent</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink mb-1">Stock / Quantity</label>
              <div className="flex items-center border border-ink/20 inner-input bg-creamSoft overflow-hidden">
                <button
                  type="button"
                  onClick={() => setNewProductForm({ ...newProductForm, stock: Math.max(1, Number(newProductForm.stock) - 1) })}
                  className="px-3.5 py-2.5 font-bold text-ink"
                >
                  -
                </button>
                <input
                  type="number"
                  min="1"
                  value={newProductForm.stock}
                  onChange={(e) => setNewProductForm({ ...newProductForm, stock: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-full text-center bg-transparent text-sm font-semibold text-ink outline-none"
                />
                <button
                  type="button"
                  onClick={() => setNewProductForm({ ...newProductForm, stock: Number(newProductForm.stock) + 1 })}
                  className="px-3.5 py-2.5 font-bold text-ink"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-1">Price (Rp)</label>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="10000"
                value={newProductForm.price}
                onChange={(e) => setNewProductForm({ ...newProductForm, price: e.target.value })}
                className="flex-1 px-3.5 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
              />
              {newProductForm.listingType === "Rent" && (
                <select
                  value={newProductForm.rentUnit}
                  onChange={(e) => setNewProductForm({ ...newProductForm, rentUnit: e.target.value })}
                  className="px-3 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
                >
                  <option value="hour">/ hour</option>
                  <option value="day">/ day</option>
                  <option value="week">/ week</option>
                  <option value="month">/ month</option>
                  <option value="semester">/ semester</option>
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">Province</label>
              <select
                value={newProductForm.province}
                onChange={(e) => setNewProductForm({ ...newProductForm, province: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
              >
                <option value="">Select province</option>
                {PROVINCES_38.map((prov) => (
                  <option key={prov} value={prov}>{prov}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-ink mb-1">Campus / University</label>
              <input
                type="text"
                placeholder="University name"
                value={newProductForm.university}
                onChange={(e) => setNewProductForm({ ...newProductForm, university: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-creamSoft border border-ink/20 inner-input text-sm text-ink"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab("home")}
              className="py-3 bg-creamSoft border border-ink/25 inner-input text-sm font-bold text-ink"
            >
              Back
            </button>
            <button
              type="submit"
              className="py-3 primary-btn inner-input text-sm font-bold"
            >
              List Item
            </button>
          </div>
        </form>
      </div>
    );
  };

  // ===================== MERCHANT ORDERS & RENTS =====================
  const renderMerchantOrdersPage = () => {
    const incoming = cartOrders.filter(
      (o) => o.merchantId === currentUser?.id && o.status !== "Not requested yet"
    );

    const statusTabs = [
      { key: "all", label: "All" },
      { key: "Requesting", label: "Requests" },
      { key: "Accepted", label: "Accepted" },
      { key: "To deliver", label: "To Deliver" },
      { key: "Active rents", label: "Active Rents" },
      { key: "Already returned", label: "Already Returned" },
      { key: "Already grabbed", label: "Already Grabbed" },
      { key: "Canceled", label: "Canceled" }
    ];

    const displayed =
      merchantOrderFilter === "all"
        ? incoming
        : incoming.filter((o) => o.status === merchantOrderFilter);

    const completedStatuses = ["Already grabbed", "Already returned", "Canceled"];
    const selectedOrders = displayed.filter((o) => merchantOrderSelectedIds.includes(o.id));
    const canDeleteSelected =
      selectedOrders.length > 0 && selectedOrders.every((o) => completedStatuses.includes(o.status));

    const toggleMerchantOrderSelect = (id) => {
      setMerchantOrderSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
      );
    };

    return (
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-5 space-y-4">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {statusTabs.map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={() => setMerchantOrderFilter(st.key)}
              className={`px-3.5 py-1.5 inner-input text-xs font-semibold whitespace-nowrap border ${
                merchantOrderFilter === st.key
                  ? "primary-btn border-transparent"
                  : "bg-creamSoft border-ink/20 text-ink"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {(!isMobile || merchantOrderSelectMode || merchantOrderSelectedIds.length > 0) && displayed.length > 0 && (
          <div className="flex items-center justify-between py-2 px-3.5 bg-creamSoft border border-ink/15 inner-card text-xs">
            <span className="font-semibold text-ink">{merchantOrderSelectedIds.length} Selected</span>
            <button
              type="button"
              disabled={!canDeleteSelected}
              onClick={() => {
                setCartOrders((prev) => prev.filter((o) => !merchantOrderSelectedIds.includes(o.id)));
                setMerchantOrderSelectedIds([]);
                setMerchantOrderSelectMode(false);
                showToast("Completed records deleted");
              }}
              className={`px-3 py-1.5 inner-input font-semibold ${
                canDeleteSelected ? "bg-red-700 text-white" : "bg-ink/10 text-inkMuted cursor-not-allowed"
              }`}
            >
              Delete Completed
            </button>
          </div>
        )}

        {displayed.length === 0 ? (
          <EmptyState title="Page empty" subtitle="No buyer requests or orders in this view." />
        ) : (
          <div className="divide-y divide-ink/15 border-t border-b border-ink/15">
            {displayed.map((ord) => {
              const isSel = merchantOrderSelectedIds.includes(ord.id);
              return (
                <div
                  key={ord.id}
                  onMouseDown={() => {
                    if (isMobile) {
                      longPressTimer.current = setTimeout(() => {
                        setMerchantOrderSelectMode(true);
                        toggleMerchantOrderSelect(ord.id);
                      }, 500);
                    }
                  }}
                  onMouseUp={() => clearTimeout(longPressTimer.current)}
                  onClick={() => {
                    if (merchantOrderSelectMode) {
                      toggleMerchantOrderSelect(ord.id);
                    } else {
                      setSelectedMerchantOrder(ord);
                    }
                  }}
                  className={`py-3.5 px-2 flex items-center gap-3 cursor-pointer ${
                    isSel ? "bg-avocado/10" : "hover:bg-creamSoft/60"
                  }`}
                >
                  {(!isMobile || merchantOrderSelectMode) && (
                    <input
                      type="checkbox"
                      checked={isSel}
                      onClick={(e) => e.stopPropagation()}
                      onChange={() => toggleMerchantOrderSelect(ord.id)}
                      className="w-4 h-4 accent-avocado"
                    />
                  )}

                  <div className="w-12 h-12 bg-white border border-ink/15 inner-card overflow-hidden flex items-center justify-center shrink-0">
                    {ord.productImage ? (
                      <img src={ord.productImage} alt={ord.productName} className="w-full h-full object-cover" />
                    ) : (
                      <SvgIcon name="image" className="w-5 h-5 text-inkMuted/40" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-ink truncate">
                      {ord.productName} • {ord.type} • {formatRupiah(ord.price * ord.quantity)}
                    </p>
                    <p className="text-xs text-inkMuted mt-0.5">
                      by{" "}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openUserProfile(ord.buyerId);
                        }}
                        className="font-bold text-ink underline"
                      >
                        {ord.buyerName}
                      </button>{" "}
                      • {ord.buyerUniversity}
                    </p>
                    <p className="text-xs font-semibold accent-text mt-0.5">{ord.status}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // ===================== MODERATOR HOME, ACCOUNTS LIST, REPORTS =====================
  const renderModeratorHome = () => {
    return (
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-5 space-y-6">
        <div className="home-promo mod-promo w-full min-h-36 md:min-h-48 border border-avocado/30 outer-card bg-creamSoft/60 flex items-center justify-between gap-4 p-4 md:p-6">
          <div><p className="text-[11px] uppercase tracking-[.15em] font-bold accent-text">Community care</p><h2 className="text-lg md:text-2xl font-bold text-ink mt-1">Keep Bekongsi kind and safe.</h2><p className="text-xs md:text-sm text-inkMuted mt-1">Review reports and help maintain a trusted campus marketplace.</p></div><div className="promo-art mod-art"><span>✓</span><i>✳</i></div>
          {isMobile && (
            <div className="flex items-center bg-white border border-ink/20 inner-input px-3.5 py-2.5">
              <SvgIcon name="search" className="w-4 h-4 text-inkMuted mr-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && triggerSearch(searchQuery)}
                placeholder="Search products..."
                className="w-full text-sm text-ink outline-none"
              />
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Recent Reports</h2>
            <button
              type="button"
              onClick={() => setActiveTab("reports")}
              className="text-sm font-semibold accent-text"
            >
              See All
            </button>
          </div>

          {reports.length === 0 ? (
            <EmptyState title="Page empty" subtitle="No reports have been submitted yet." />
          ) : (
            <div className="divide-y divide-ink/15 border-t border-b border-ink/15">
              {reports.slice(0, 5).map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => {
                    setReports((prev) =>
                      prev.map((r) => (r.id === rep.id ? { ...r, isOpened: true } : r))
                    );
                    setSelectedReport({ ...rep, isOpened: true });
                  }}
                  className="py-3 flex items-center justify-between cursor-pointer hover:bg-creamSoft/60 px-2"
                >
                  <p className={`text-sm text-ink ${!rep.isOpened ? "font-bold" : "font-medium"}`}>
                    {rep.targetUserName} — {rep.reason}
                  </p>
                  <span className="text-xs text-inkMuted">{rep.createdAt}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderModeratorAccountsPage = () => {
    const nonModAccounts = accounts.filter((a) => a.role !== "moderator");
    const filtered = nonModAccounts.filter((a) => {
      if (modAccountRoleFilter !== "all" && a.role !== modAccountRoleFilter) return false;
      if (modAccountSearch.trim()) {
        const q = modAccountSearch.toLowerCase();
        return (
          a.fullName.toLowerCase().includes(q) ||
          (a.university && a.university.toLowerCase().includes(q))
        );
      }
      return true;
    });

    return (
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[220px] flex items-center bg-creamSoft border border-ink/20 inner-input px-3.5 py-2">
            <SvgIcon name="search" className="w-4 h-4 text-inkMuted mr-2" />
            <input
              type="text"
              placeholder="Search user by name or campus..."
              value={modAccountSearch}
              onChange={(e) => setModAccountSearch(e.target.value)}
              className="w-full bg-transparent text-sm text-ink outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            {[
              { key: "all", label: "All" },
              { key: "merchant", label: "Merchants" },
              { key: "buyer", label: "Buyers" }
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setModAccountRoleFilter(pill.key)}
                className={`px-3.5 py-1.5 inner-input text-xs font-semibold border ${
                  modAccountRoleFilter === pill.key
                    ? "primary-btn border-transparent"
                    : "bg-creamSoft border-ink/20 text-ink"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="Page empty" subtitle="No registered student accounts match this view." />
        ) : (
          <div className="divide-y divide-ink/15 border-t border-b border-ink/15">
            {filtered.map((acc) => {
              const { avg } = getUserAverageRating(acc.id);
              const statusText =
                acc.status === "banned"
                  ? "Banned"
                  : isAccountTimedOut(acc)
                  ? "Timeout"
                  : acc.warns > 0
                  ? "Warned"
                  : "Active";
              return (
                <div
                  key={acc.id}
                  onClick={() => openUserProfile(acc.id)}
                  className="py-3.5 px-2 flex items-center justify-between cursor-pointer hover:bg-creamSoft/60"
                >
                  <div>
                    <p className="text-sm font-bold text-ink capitalize">
                      {acc.fullName} — {acc.role}
                    </p>
                    <p className="text-xs text-inkMuted mt-0.5">{acc.university}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold accent-text">★ {avg}</p>
                    <p
                      className={`text-xs font-semibold mt-0.5 ${
                        statusText === "Banned"
                          ? "text-red-700"
                          : statusText === "Timeout"
                          ? "text-amber-700"
                          : "text-inkMuted"
                      }`}
                    >
                      {statusText}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderModeratorReportsPage = () => {
    const visibleReports = reports.filter((r) => !modHiddenReportIds[r.id]);
    const filtered =
      modReportRoleFilter === "all"
        ? visibleReports
        : visibleReports.filter((r) => r.targetUserRole === modReportRoleFilter);

    return (
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-5 space-y-4">
        <div className="flex items-center gap-2">
          {[
            { key: "all", label: "All" },
            { key: "merchant", label: "Merchants" },
            { key: "buyer", label: "Buyers" }
          ].map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setModReportRoleFilter(pill.key)}
              className={`px-3.5 py-1.5 inner-input text-xs font-semibold border ${
                modReportRoleFilter === pill.key
                  ? "primary-btn border-transparent"
                  : "bg-creamSoft border-ink/20 text-ink"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="Page empty" subtitle="No reports to review." />
        ) : (
          <div className="divide-y divide-ink/15 border-t border-b border-ink/15">
            {filtered.map((rep) => (
              <div
                key={rep.id}
                onClick={() => {
                  // All moderator can read reports, but only the first moderator to open it will mark it as opened
                  setReports((prev) =>
                    prev.map((r) => (r.id === rep.id ? { ...r, isOpened: true } : r))
                  );
                  setSelectedReport({ ...rep, isOpened: true });
                }}
                className="py-3.5 px-2 cursor-pointer hover:bg-creamSoft/60"
              >
                <div className="flex items-center justify-between">
                  <p className={`text-sm text-ink capitalize ${!rep.isOpened ? "font-bold" : "font-medium"}`}>
                    <span className="underline">{rep.targetUserName}</span> • {rep.targetUserRole}
                  </p>
                  <span className="text-xs text-inkMuted">{rep.createdAt}</span>
                </div>
                <p className={`text-xs mt-1 ${!rep.isOpened ? "font-semibold text-ink" : "text-inkMuted"}`}>
                  {rep.reason} — {rep.details}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // ===================== OTHER USER PROFILE (MERCHANT / BUYER / MODERATOR VIEW) =====================
  const renderViewedUserProfile = () => {
    if (!viewedUserProfile) return null;
    const { avg, count } = getUserAverageRating(viewedUserProfile.id);
    const userReviews = reviews.filter((r) => r.targetUserId === viewedUserProfile.id);
    const userListings = products.filter((p) => p.merchantId === viewedUserProfile.id);
    const completedBorrows = cartOrders.filter(
      (o) => o.buyerId === viewedUserProfile.id && o.status === "Already returned"
    ).length;
    const completedPurchases = cartOrders.filter(
      (o) => o.buyerId === viewedUserProfile.id && o.status === "Already grabbed"
    ).length;

    const isBanned = viewedUserProfile.status === "banned";
    const isTimedOut = isAccountTimedOut(viewedUserProfile);

    return (
      <div className="max-w-4xl mx-auto px-4 md:px-6 py-5 space-y-5">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setViewedUserProfile(null)}
            className="text-sm font-semibold accent-text inline-flex items-center gap-1"
          >
            <SvgIcon name="back" className="w-4 h-4" />
            <span>Back</span>
          </button>
        )}

        {/* Ratings & Reviews */}
        {profileRatingTabOpen ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-lg font-bold text-ink">Ratings & Reviews for {viewedUserProfile.fullName}</h1>
                <p className="text-sm font-bold accent-text mt-0.5">
                  ★ {avg} ({count} reviews)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileRatingTabOpen(false)}
                className="px-3.5 py-1.5 bg-creamSoft border border-ink/20 inner-input text-xs font-semibold text-ink"
              >
                Back to Profile
              </button>
            </div>

            {canRateViewedUser() && (
              <form
                onSubmit={handleSubmitReview}
                className="bg-creamSoft border border-ink/15 outer-card p-4 space-y-3"
              >
                <p className="text-sm font-bold text-ink">Write a Review</p>
                <label className="block text-xs font-semibold text-inkMuted">Transaction / item
                  <select value={reviewOrderId} onChange={(e) => setReviewOrderId(e.target.value)} required={getEligibleReviewOrders().length > 1} className="mt-1 w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink">
                    <option value="">{getEligibleReviewOrders().length === 1 ? getEligibleReviewOrders()[0].productName : "Choose an item"}</option>
                    {getEligibleReviewOrders().map((o) => <option key={o.id} value={o.id}>{o.productName} — {o.type}</option>)}
                  </select>
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                      className={star <= reviewForm.rating ? "accent-text" : "text-ink/25"}
                    >
                      <SvgIcon name="star" className="w-6 h-6" />
                    </button>
                  ))}
                </div>
                <textarea
                  rows="3"
                  placeholder="Share your transaction experience..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold accent-text cursor-pointer underline">
                    {reviewForm.imageUrl ? "Photo attached" : "+ Attach item photo"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleImageFileUpload(e.target.files[0], (url) =>
                          setReviewForm({ ...reviewForm, imageUrl: url })
                        )
                      }
                    />
                  </label>
                  <button
                    type="submit"
                    className="px-5 py-2 primary-btn inner-input text-xs font-bold"
                  >
                    Submit Review
                  </button>
                </div>
              </form>
            )}

            {userReviews.length === 0 ? (
              <EmptyState title="Page empty" subtitle="No reviews posted for this user yet." />
            ) : (
              <div className="divide-y divide-ink/15 border-t border-b border-ink/15">
                {userReviews.map((rev) => (
                  <div key={rev.id} className="py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-ink">{rev.authorName}</span>
                      <span className="text-xs font-bold accent-text">★ {rev.rating}.0 • {rev.createdAt}</span>
                    </div>
                    {rev.comment && <p className="text-sm text-ink">{rev.comment}</p>}
                    {rev.imageUrl && (
                      <img
                        src={rev.imageUrl}
                        alt="Review attachment"
                        onClick={() => setImagePreviewUrl(rev.imageUrl)}
                        className="w-20 h-20 object-cover inner-card border border-ink/15 cursor-pointer"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Main Profile Tab */
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-ink/15">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-avocado text-white flex items-center justify-center text-xl font-bold shrink-0 overflow-hidden">
                  {viewedUserProfile.photoUrl ? <img src={viewedUserProfile.photoUrl} alt="Profile" className="w-full h-full object-cover" /> : viewedUserProfile.fullName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-lg font-bold text-ink">{viewedUserProfile.fullName}</h1>
                  <button
                    type="button"
                    onClick={() => setProfileRatingTabOpen(true)}
                    className="text-xs font-bold accent-text underline mt-0.5 block"
                  >
                    ★ {avg} ({count} reviews)
                  </button>
                  {role === "moderator" && (
                    <p className="text-xs font-semibold text-inkMuted mt-1">
                      Status: {isBanned ? "Banned" : isTimedOut ? "Timeout" : "Active"} • Warns: {viewedUserProfile.warns || 0} • Timeouts: {viewedUserProfile.timeouts || 0}
                    </p>
                  )}
                </div>
              </div>

              {role !== "moderator" && currentUser && currentUser.id !== viewedUserProfile.id && (
                <button
                  type="button"
                  onClick={() => setReportModalTarget(viewedUserProfile)}
                  className="px-3 py-1.5 border border-ink/25 inner-input text-xs font-semibold text-ink flex items-center gap-1"
                >
                  <SvgIcon name="megaphone" className="w-3.5 h-3.5" />
                  <span>Report</span>
                </button>
              )}
            </div>

            <div className="space-y-2 pb-4 border-b border-ink/15 text-sm">
              <p className="text-ink">
                <span className="font-semibold">University:</span> {viewedUserProfile.university}
                {viewedUserProfile.faculty ? ` • ${viewedUserProfile.faculty}` : ""}
              </p>
              {viewedUserProfile.city && (
                <p className="text-ink">
                  <span className="font-semibold">City:</span> {viewedUserProfile.city}
                </p>
              )}
              {viewedUserProfile.whatsapp && (
                <p className="text-ink">
                  <span className="font-semibold">WhatsApp:</span> {viewedUserProfile.whatsapp}
                </p>
              )}
              {viewedUserProfile.bio && <p className="text-inkMuted pt-1">{viewedUserProfile.bio}</p>}
            </div>

            {/* Moderator Actions */}
            {role === "moderator" && (
              <div className="pb-4 border-b border-ink/15 space-y-2.5">
                <h2 className="text-sm font-bold text-ink">Moderator Actions</h2>
                {isBanned ? (
                  <button
                    type="button"
                    onClick={() => handleBanToggle(viewedUserProfile.id, false)}
                    className="px-5 py-2.5 primary-btn inner-input text-xs font-bold"
                  >
                    Unban Account
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleWarnUser(viewedUserProfile.id)}
                      className="px-5 py-2.5 bg-creamSoft border border-ink/30 inner-input text-xs font-bold text-ink"
                    >
                      Warn
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimeoutModalTarget(viewedUserProfile)}
                      className="px-5 py-2.5 bg-creamSoft border border-amber-700 text-amber-800 inner-input text-xs font-bold"
                    >
                      Timeout
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBanToggle(viewedUserProfile.id, true)}
                      className="px-5 py-2.5 bg-red-700 text-white inner-input text-xs font-bold"
                    >
                      Ban User
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Buyer Transaction Summary (shown when viewing a Buyer) */}
            {viewedUserProfile.role === "buyer" && (
              <div className="space-y-2">
                <h2 className="text-sm font-bold text-ink">Transaction Summary</h2>
                <div className="flex justify-between text-sm py-1.5 border-b border-ink/10">
                  <span className="text-inkMuted">Completed Borrows</span>
                  <span className="font-bold text-ink">{completedBorrows}</span>
                </div>
                <div className="flex justify-between text-sm py-1.5">
                  <span className="text-inkMuted">Completed Purchases</span>
                  <span className="font-bold text-ink">{completedPurchases}</span>
                </div>
              </div>
            )}

            {/* Merchant Listings */}
            {viewedUserProfile.role === "merchant" && (
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-ink">Listings by {viewedUserProfile.fullName}</h2>
                {userListings.length === 0 ? (
                  <EmptyState title="Page empty" subtitle="No active products listed by this merchant." />
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {userListings.map((p) => renderProductCard(p, false))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // ===================== MAIN CONTENT ROUTER =====================
  const renderMainContent = () => {
    if (viewedUserProfile) return renderViewedUserProfile();

    if (activeTab === "settings") return renderSettingsPage();
    if (activeTab === "profile") return renderOwnProfilePage();

    if (role === "buyer") {
      if (activeTab === "search") return renderSearchPage();
      if (activeTab === "cart") return renderCartPage();
      return renderBuyerHome();
    }

    if (role === "merchant") {
      if (activeTab === "catalogue") return renderMerchantCataloguePage();
      if (activeTab === "add-product") return renderAddProductPage();
      if (activeTab === "orders") return renderMerchantOrdersPage();
      return renderMerchantHome();
    }

    if (role === "moderator") {
      if (activeTab === "search") return renderSearchPage();
      if (activeTab === "users") return renderModeratorAccountsPage();
      if (activeTab === "reports") return renderModeratorReportsPage();
      return renderModeratorHome();
    }

    return null;
  };

  return (
    <div className={`min-h-screen bg-cream text-ink ${themeClass} pb-20 md:pb-10`}>
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-ink text-cream px-4 py-2 inner-card text-sm font-medium shadow">
          {toast}
        </div>
      )}

      {renderTopHeader()}
      {showNotificationsPopover && (role === "buyer" || role === "merchant") && (
        <div className="notification-popover fixed z-40 top-[58px] right-3 md:right-8 w-[min(440px,calc(100vw-24px))] max-h-[78vh] overflow-y-auto outer-card bg-creamSoft border border-ink/15 shadow-xl">
          <div className="flex items-center justify-between px-4 pt-3"><h2 className="font-bold text-ink">Notifications</h2><button type="button" onClick={() => setShowNotificationsPopover(false)} className="p-1 text-inkMuted"><SvgIcon name="close" /></button></div>
          {renderNotificationsPage()}
        </div>
      )}
      <main>{renderMainContent()}</main>
      {renderMobileBottomNav()}
      {renderSiteFooter()}
      {aboutModalOpen && <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"><div className="bg-creamSoft outer-card w-full max-w-md p-6 space-y-4"><div className="flex justify-between items-center"><h2 className="bekongsi-wordmark text-2xl">About Bekongsi</h2><button type="button" onClick={() => setAboutModalOpen(false)}><SvgIcon name="close" /></button></div><p className="text-sm text-inkMuted leading-relaxed">Bekongsi is a campus marketplace where students can buy, sell, and borrow useful items from one another. It makes campus essentials easier to find, more affordable, and worth sharing.</p><button type="button" onClick={() => setAboutModalOpen(false)} className="w-full py-2.5 primary-btn inner-input text-sm font-bold">Close</button></div></div>}
      {termsModalOpen && <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"><div className="bg-creamSoft outer-card w-full max-w-2xl p-6 space-y-4"><div className="flex justify-between items-center"><h2 className="text-lg font-bold">Terms &amp; Conditions</h2><button type="button" onClick={() => termsAgreed && setTermsModalOpen(false)} disabled={!termsAgreed} className="disabled:opacity-30"><SvgIcon name="close" /></button></div><div className="max-h-[55vh] overflow-y-auto rounded-xl border border-ink/10 bg-white/50 p-4 text-sm text-inkMuted space-y-3 leading-relaxed">
        {appLanguage === "Bahasa Indonesia" ? <>
          <p><b>1. Tentang platform.</b> Bekongsi adalah proyek website marketplace kampus yang dikembangkan oleh tiga mahasiswa dan belum berafiliasi, mewakili, atau menjadi layanan resmi universitas maupun lembaga tertentu. Profil toko/penjual wajib memuat informasi yang relevan dan kontak yang dapat dihubungi. Pengelola platform bertugas menyediakan fitur dan menjaga penggunaan platform sesuai ketentuan yang berlaku.</p>
          <p><b>2. Kelayakan akun.</b> Platform ditujukan khusus untuk mahasiswa. Pengguna wajib memberikan informasi akun yang benar dan menjaga keamanan akun masing-masing. Pengelola dapat meminta verifikasi kelayakan mahasiswa serta membatasi akun yang melanggar ketentuan.</p>
          <p><b>3. Tanggung jawab transaksi.</b> Pembeli dan penjual wajib membaca deskripsi, memastikan kondisi dan jumlah barang, menyepakati harga, metode pembayaran, lokasi serah terima, serta ketentuan pembatalan sebelum transaksi. Dengan melanjutkan transaksi, kedua pihak dianggap menyetujui aturan toko/penjual dan kesepakatan yang dibuat.</p>
          <p><b>4. Pengiriman dan serah terima.</b> Pilihan jasa kirim, estimasi waktu pemrosesan dan pengiriman, ongkos kirim, serta metode pelacakan harus disepakati penjual dan pembeli sebelum pengiriman. Penjual bertanggung jawab memastikan barang dikemas dengan layak dan diserahkan kepada jasa kirim dengan bukti. Risiko atas barang beralih kepada pembeli saat pembeli atau wakilnya menerima barang dan serah terima tercatat. Jika memakai jasa kirim, tanggung jawab selama pengangkutan mengikuti ketentuan jasa kirim. Setelah diterima, pembeli wajib memeriksa barang dan mengonfirmasi penerimaan.</p>
          <p><b>5. Barang yang dilarang.</b> Pengguna dilarang menawarkan barang ilegal, berbahaya, palsu, hasil kejahatan, atau barang lain yang dilarang oleh hukum maupun kebijakan kampus. Pengelola dapat menghapus listing dan mengambil tindakan terhadap akun yang melanggar.</p>
          <p><b>6. Peran pengelola.</b> Bekongsi merupakan sarana penghubung, bukan pihak dalam transaksi. Pengguna bertanggung jawab atas keakuratan informasi, komunikasi, pembayaran, pengiriman, dan penyelesaian perselisihan. Pengelola dapat meninjau laporan, memberi peringatan, membatasi, atau menonaktifkan akun bila diperlukan.</p>
          <p><b>7. Persetujuan.</b> Dengan menggunakan Bekongsi dan melakukan transaksi, pengguna menyatakan telah membaca serta menyetujui ketentuan umum ini. Ketentuan dapat diperbarui seiring pengembangan platform.</p>
        </> : <>
          <p><b>1. About the platform.</b> Bekongsi is a campus marketplace website project developed by three students. It is not affiliated with, does not represent, and is not an official service of any university or institution. Seller/store profiles must contain relevant information and a reachable contact. The platform team provides the features and oversees use of the platform under these general terms.</p>
          <p><b>2. Account eligibility.</b> The platform is intended exclusively for students. Users must provide accurate account information and keep their accounts secure. The platform team may request student eligibility verification and restrict accounts that violate these terms.</p>
          <p><b>3. Transaction responsibilities.</b> Buyers and sellers must review the listing, confirm item condition and quantity, and agree on price, payment method, handover location, and cancellation terms before a transaction. Proceeding with a transaction means both parties accept the seller's shop rules and their agreed terms.</p>
          <p><b>4. Shipping and handover.</b> The courier option, processing and delivery estimates, shipping fees, and tracking method must be agreed by the buyer and seller before shipping. The seller must pack the item appropriately and hand it to the courier with proof of dispatch. Responsibility for the item transfers to the buyer when the buyer or their representative receives it and the handover is recorded. For courier shipments, responsibility during transit is subject to the courier’s terms. After receipt, the buyer must inspect the item and confirm delivery.</p>
          <p><b>5. Prohibited items.</b> Users may not list illegal, dangerous, counterfeit, stolen, or otherwise unlawful items or items prohibited by campus policy. The platform team may remove listings and take action against violating accounts.</p>
          <p><b>6. Platform operator.</b> Bekongsi is a connecting platform and is not a party to user transactions. Users are responsible for information accuracy, communication, payment, shipping, and dispute resolution. The platform team may review reports, issue warnings, restrict, or disable accounts when necessary.</p>
          <p><b>7. Agreement.</b> By using Bekongsi and proceeding with a transaction, users confirm that they have read and accepted these general terms. The terms may be updated as the platform develops.</p>
        </>}
        </div><label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} className="accent-avocado" /> I agree to the Terms &amp; Conditions.</label><button type="button" disabled={!termsAgreed} onClick={() => setTermsModalOpen(false)} className="w-full py-2.5 primary-btn inner-input text-sm font-bold">I Agree</button></div></div>}

      {/* ===================== MODAL: PRODUCT DETAIL ===================== */}
      {selectedProduct && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-2xl max-h-[88vh] overflow-y-auto p-5 md:p-6 relative">
            <button
              type="button"
              onClick={() => setSelectedProduct(null)}
              className="absolute top-4 right-4 p-1.5 text-ink hover:opacity-70"
            >
              <SvgIcon name="close" className="w-5 h-5" />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-10 gap-5">
              <div className="md:col-span-4">
                <div
                  onClick={() => selectedProduct.imageUrl && setImagePreviewUrl(selectedProduct.imageUrl)}
                  className="w-full aspect-square bg-white border border-ink/15 inner-card overflow-hidden flex items-center justify-center cursor-pointer"
                >
                  {selectedProduct.imageUrl ? (
                    <img src={selectedProduct.imageUrl} alt={selectedProduct.name} className="w-full h-full object-cover" />
                  ) : (
                    <SvgIcon name="image" className="w-10 h-10 text-inkMuted/40" />
                  )}
                </div>
              </div>

              <div className="md:col-span-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h2 className="text-lg font-bold text-ink pr-6">{selectedProduct.name}</h2>
                  <p className="text-base font-bold accent-text">
                    {formatRupiah(selectedProduct.price)}
                    {selectedProduct.listingType === "Rent" ? ` / ${selectedProduct.rentUnit || "day"}` : ""}
                  </p>
                  <p className="text-xs text-inkMuted">
                    Stock: {selectedProduct.stock} • {selectedProduct.listingType === "Rent" ? "Rental" : "Buy"} • {selectedProduct.category}
                  </p>

                  <div className="pt-2 border-t border-ink/15 space-y-1 text-xs">
                    <p className="text-ink">
                      Merchant:{" "}
                      <button
                        type="button"
                        onClick={() => {
                          const mId = selectedProduct.merchantId;
                          setSelectedProduct(null);
                          openUserProfile(mId);
                        }}
                        className="font-bold underline"
                      >
                        {selectedProduct.merchantName}
                      </button>
                    </p>
                    <p className="text-inkMuted">{selectedProduct.university} • {selectedProduct.province}</p>
                    {selectedProduct.merchantWhatsapp && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(selectedProduct.merchantWhatsapp);
                          showToast("WhatsApp number copied");
                        }}
                        className="font-semibold accent-text underline"
                      >
                        WhatsApp: {selectedProduct.merchantWhatsapp} (Tap to copy)
                      </button>
                    )}
                  </div>

                  <div className="pt-2">
                    <p className="text-xs font-bold text-ink">Description</p>
                    <p className="text-sm text-ink mt-1 whitespace-pre-line">{selectedProduct.description}</p>
                  </div>
                </div>

                {role === "buyer" && (
                  <div className="pt-3 border-t border-ink/15 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink">Quantity</span>
                      <div className="flex items-center border border-ink/20 inner-input bg-white">
                        <button
                          type="button"
                          onClick={() => setProductQty(Math.max(1, productQty - 1))}
                          className="px-3 py-1 font-bold text-ink"
                        >
                          -
                        </button>
                        <span className="px-3 text-xs font-bold text-ink">{productQty}</span>
                        <button
                          type="button"
                          onClick={() => setProductQty(Math.min(selectedProduct.stock, productQty + 1))}
                          className="px-3 py-1 font-bold text-ink"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="w-full py-3 primary-btn inner-input text-sm font-bold"
                    >
                      Add to Cart
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: FULLSCREEN IMAGE PREVIEW ===================== */}
      {imagePreviewUrl && (
        <div
          onClick={() => setImagePreviewUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="relative max-w-3xl max-h-[90vh]">
            <button
              type="button"
              onClick={() => setImagePreviewUrl(null)}
              className="absolute -top-10 right-0 text-white text-sm font-bold"
            >
              Close
            </button>
            <img src={imagePreviewUrl} alt="Full view" className="max-h-[85vh] max-w-full object-contain inner-card" />
          </div>
        </div>
      )}

      {/* ===================== MODAL: CART ORDER DETAIL (BUYER) ===================== */}
      {selectedCartOrder && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Order Details</h2>
              <button type="button" onClick={() => setSelectedCartOrder(null)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5 text-sm">
              <p className="font-bold text-ink">{selectedCartOrder.productName}</p>
              <p className="text-inkMuted">
                Type: {selectedCartOrder.type} • Qty: {selectedCartOrder.quantity} • Total: {formatRupiah(selectedCartOrder.price * selectedCartOrder.quantity)}
              </p>
              <p className="font-semibold accent-text">Status: {selectedCartOrder.status}</p>
              <p className="text-xs text-inkMuted">Meetup Location: {selectedCartOrder.meetupLocation}</p>
              <p className="text-xs text-ink">
                Merchant:{" "}
                <button
                  type="button"
                  onClick={() => {
                    const mId = selectedCartOrder.merchantId;
                    setSelectedCartOrder(null);
                    openUserProfile(mId);
                  }}
                  className="font-bold underline"
                >
                  {selectedCartOrder.merchantName}
                </button>
              </p>
            </div>

            {/* Rate Merchant after completion */}
            {(selectedCartOrder.status === "Already grabbed" || selectedCartOrder.status === "Already returned") && (
              <div className="p-3 bg-white border border-ink/15 inner-card space-y-2">
                <p className="text-xs font-bold text-ink">You have completed this order.</p>
                <button
                  type="button"
                  onClick={() => {
                    const mId = selectedCartOrder.merchantId;
                    setSelectedCartOrder(null);
                    openUserProfile(mId);
                    setProfileRatingTabOpen(true);
                  }}
                  className="w-full py-2 primary-btn inner-input text-xs font-bold"
                >
                  Rate & Review Merchant
                </button>
              </div>
            )}

            {/* Return Now!!!! */}
            {(selectedCartOrder.status === "Rented until" || selectedCartOrder.status === "Overdue") && (
              <button
                type="button"
                onClick={() => {
                  setCartOrders((prev) =>
                    prev.map((o) =>
                      o.id === selectedCartOrder.id
                        ? { ...o, status: "Return pending confirmation", updatedAt: Date.now() }
                        : o
                    )
                  );
                  setSelectedCartOrder(null);
                  showToast("Return submitted. Awaiting merchant confirmation");
                }}
                className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
              >
                Return Now
              </button>
            )}

            {/* Send Request if still draft */}
            {selectedCartOrder.status === "Not requested yet" && (
              <button
                type="button"
                onClick={() => {
                  setCartOrders((prev) =>
                    prev.map((o) =>
                      o.id === selectedCartOrder.id ? { ...o, status: "Requesting", updatedAt: Date.now() } : o
                    )
                  );
                  setNotifications((prev) => [
                    {
                      id: "ntf-" + Date.now(),
                      userId: selectedCartOrder.merchantId,
                      category: "shop",
                      title: `New ${selectedCartOrder.type} Request: ${selectedCartOrder.productName}`,
                      body: `${currentUser.fullName} requested ${selectedCartOrder.quantity} item(s).`,
                      time: "Just now",
                      read: false
                    },
                    ...prev
                  ]);
                  setSelectedCartOrder(null);
                  showToast("Request sent to merchant");
                }}
                className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
              >
                Send Request to Merchant
              </button>
            )}

            {/* Contact via WhatsApp */}
            {selectedCartOrder.merchantWhatsapp && (
              <a
                href={`https://wa.me/${selectedCartOrder.merchantWhatsapp.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="block w-full py-2.5 text-center bg-white border border-ink/25 inner-input text-xs font-bold text-ink"
              >
                Contact via WhatsApp
              </a>
            )}

            {/* Cancel allowed only on Not requested yet, Requesting, Accepted */}
            {["Not requested yet", "Requesting", "Accepted"].includes(selectedCartOrder.status) && (
              <button
                type="button"
                onClick={() => {
                  setCartOrders((prev) =>
                    prev.map((o) =>
                      o.id === selectedCartOrder.id ? { ...o, status: "Canceled", updatedAt: Date.now() } : o
                    )
                  );
                  setSelectedCartOrder(null);
                  showToast("Order canceled");
                }}
                className="w-full py-2.5 bg-red-700 text-white inner-input text-xs font-bold"
              >
                Cancel Order
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODAL: MERCHANT ORDER ACTION POPUP ===================== */}
      {selectedMerchantOrder && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Manage Order</h2>
              <button type="button" onClick={() => setSelectedMerchantOrder(null)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5 text-sm">
              <p className="font-bold text-ink">{selectedMerchantOrder.productName}</p>
              <p className="text-xs text-inkMuted">
                Buyer:{" "}
                <button
                  type="button"
                  onClick={() => {
                    const bId = selectedMerchantOrder.buyerId;
                    setSelectedMerchantOrder(null);
                    openUserProfile(bId);
                  }}
                  className="font-bold text-ink underline"
                >
                  {selectedMerchantOrder.buyerName}
                </button>{" "}
                ({selectedMerchantOrder.buyerUniversity})
              </p>
              <p className="text-xs text-inkMuted">
                Type: {selectedMerchantOrder.type} • Qty: {selectedMerchantOrder.quantity} • Total:{" "}
                {formatRupiah(selectedMerchantOrder.price * selectedMerchantOrder.quantity)}
              </p>
              <p className="text-xs font-semibold accent-text">Current Status: {selectedMerchantOrder.status}</p>
            </div>

            {selectedMerchantOrder.status === "Requesting" && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCartOrders((prev) =>
                      prev.map((o) =>
                        o.id === selectedMerchantOrder.id ? { ...o, status: "Accepted", updatedAt: Date.now() } : o
                      )
                    );
                    setSelectedMerchantOrder(null);
                    showToast("Request accepted");
                  }}
                  className="py-2.5 primary-btn inner-input text-xs font-bold"
                >
                  Accept Request
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCartOrders((prev) =>
                      prev.map((o) =>
                        o.id === selectedMerchantOrder.id ? { ...o, status: "Canceled", updatedAt: Date.now() } : o
                      )
                    );
                    setSelectedMerchantOrder(null);
                    showToast("Request canceled");
                  }}
                  className="py-2.5 bg-red-700 text-white inner-input text-xs font-bold"
                >
                  Cancel Request
                </button>
              </div>
            )}

            {selectedMerchantOrder.status === "Accepted" && (
              <button
                type="button"
                onClick={() => {
                  setCartOrders((prev) =>
                    prev.map((o) =>
                      o.id === selectedMerchantOrder.id ? { ...o, status: "To deliver", updatedAt: Date.now() } : o
                    )
                  );
                  setSelectedMerchantOrder(null);
                  showToast("Marked as To deliver");
                }}
                className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
              >
                Mark as To Deliver
              </button>
            )}

            {selectedMerchantOrder.status === "To deliver" && (
              <button
                type="button"
                onClick={() => {
                  const nextStatus =
                    selectedMerchantOrder.type === "Borrow" ? "Active rents" : "Already grabbed";
                  setCartOrders((prev) =>
                    prev.map((o) =>
                      o.id === selectedMerchantOrder.id ? { ...o, status: nextStatus, updatedAt: Date.now() } : o
                    )
                  );
                  setSelectedMerchantOrder(null);
                  showToast(`Updated to ${nextStatus}`);
                }}
                className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
              >
                {selectedMerchantOrder.type === "Borrow" ? "Start Active Rent" : "Mark Already Grabbed"}
              </button>
            )}

            {(selectedMerchantOrder.status === "Active rents" ||
              selectedMerchantOrder.status === "Return pending confirmation") && (
              <button
                type="button"
                onClick={() => {
                  setCartOrders((prev) =>
                    prev.map((o) =>
                      o.id === selectedMerchantOrder.id
                        ? { ...o, status: "Already returned", updatedAt: Date.now() }
                        : o
                    )
                  );
                  setSelectedMerchantOrder(null);
                  showToast("Marked as Already returned");
                }}
                className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
              >
                Confirm Return Received
              </button>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODAL: ADVANCED SEARCH ===================== */}
      {showAdvancedSearch && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Advanced Search</h2>
              <button type="button" onClick={() => setShowAdvancedSearch(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            {searchHistory.length > 0 && (
              <div>
                <p className="text-xs font-bold text-ink mb-1">Recent Searches</p>
                <div className="flex flex-wrap gap-1.5">
                  {searchHistory.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setSearchQuery(term);
                        setShowAdvancedSearch(false);
                        setActiveTab("search");
                      }}
                      className="px-2.5 py-1 bg-white border border-ink/15 inner-input text-xs text-ink"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-bold text-ink mb-1">Transaction Type</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTxTypeFilter({ ...txTypeFilter, borrow: !txTypeFilter.borrow })}
                  className={`py-2 inner-input text-xs font-semibold border ${
                    txTypeFilter.borrow ? "primary-btn border-transparent" : "bg-white border-ink/20 text-ink"
                  }`}
                >
                  Borrow / Rental
                </button>
                <button
                  type="button"
                  onClick={() => setTxTypeFilter({ ...txTypeFilter, buy: !txTypeFilter.buy })}
                  className={`py-2 inner-input text-xs font-semibold border ${
                    txTypeFilter.buy ? "primary-btn border-transparent" : "bg-white border-ink/20 text-ink"
                  }`}
                >
                  Buy / Secondhand
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Category</label>
              <select
                value={selectedCategory || ""}
                onChange={(e) => setSelectedCategory(e.target.value || null)}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-xs text-ink"
              >
                <option value="">All Categories</option>
                {CORE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Campus / University</label>
              <input
                type="text"
                placeholder="Type university name"
                value={locationFilter.university}
                onChange={(e) => setLocationFilter({ ...locationFilter, university: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-xs text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Price Range (Rp)</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Min Rp"
                  value={priceFilter.min}
                  onChange={(e) => setPriceFilter({ ...priceFilter, min: e.target.value })}
                  className="px-3 py-2 bg-white border border-ink/20 inner-input text-xs text-ink"
                />
                <input
                  type="number"
                  placeholder="Max Rp"
                  value={priceFilter.max}
                  onChange={(e) => setPriceFilter({ ...priceFilter, max: e.target.value })}
                  className="px-3 py-2 bg-white border border-ink/20 inner-input text-xs text-ink"
                />
              </div>
              {priceFilter.min !== "" && priceFilter.max !== "" && Number(priceFilter.min) > Number(priceFilter.max) && (
                <p className="text-xs text-red-700 font-semibold mt-1">
                  Minimum price must be less than or equal to maximum price.
                </p>
              )}
            </div>

            <div>
              <p className="text-xs font-bold text-ink mb-1">Location Range</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setLocationRangeFilter({ ...locationRangeFilter, onCampus: !locationRangeFilter.onCampus })
                  }
                  className={`py-2 inner-input text-xs font-semibold border ${
                    locationRangeFilter.onCampus ? "primary-btn border-transparent" : "bg-white border-ink/20 text-ink"
                  }`}
                >
                  On campus
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLocationRangeFilter({ ...locationRangeFilter, aroundCity: !locationRangeFilter.aroundCity })
                  }
                  className={`py-2 inner-input text-xs font-semibold border ${
                    locationRangeFilter.aroundCity ? "primary-btn border-transparent" : "bg-white border-ink/20 text-ink"
                  }`}
                >
                  Around city
                </button>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory(null);
                  setTxTypeFilter({ borrow: true, buy: true });
                  setLocationFilter({ city: "", university: "" });
                  setPriceFilter({ min: "", max: "" });
                }}
                className="text-xs font-bold text-inkMuted"
              >
                Reset
              </button>
              <button
                type="button"
                disabled={
                  priceFilter.min !== "" &&
                  priceFilter.max !== "" &&
                  Number(priceFilter.min) > Number(priceFilter.max)
                }
                onClick={() => {
                  setShowAdvancedSearch(false);
                  setActiveTab("search");
                }}
                className="px-5 py-2 primary-btn inner-input text-xs font-bold disabled:opacity-40"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: LOCATION FILTER (MOBILE) ===================== */}
      {showLocationModal && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Select Campus & City</h2>
              <button type="button" onClick={() => setShowLocationModal(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Campus / University</label>
              <input
                type="text"
                placeholder="Type or add university name"
                value={locationFilter.university}
                onChange={(e) => setLocationFilter({ ...locationFilter, university: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">City</label>
              <input
                type="text"
                placeholder="Type or add city name"
                value={locationFilter.city}
                onChange={(e) => setLocationFilter({ ...locationFilter, city: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowLocationModal(false)}
              className="w-full py-2.5 primary-btn inner-input text-sm font-bold"
            >
              Save Location
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL: DEFAULT LOCATION IN SETTINGS ===================== */}
      {showDefaultLocModal && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Default Location & Campus</h2>
              <button type="button" onClick={() => setShowDefaultLocModal(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">City</label>
              <input
                type="text"
                placeholder="City name"
                value={defaultLocation.city}
                onChange={(e) => setDefaultLocation({ ...defaultLocation, city: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">University</label>
              <input
                type="text"
                placeholder="University name"
                value={defaultLocation.university}
                onChange={(e) => setDefaultLocation({ ...defaultLocation, university: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setLocationFilter(defaultLocation);
                setShowDefaultLocModal(false);
                showToast("Default location saved");
              }}
              className="w-full py-2.5 primary-btn inner-input text-sm font-bold"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL: NOTIFICATION DETAIL ===================== */}
      {selectedNotif && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">{selectedNotif.title}</h2>
              <button type="button" onClick={() => setSelectedNotif(null)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-ink leading-relaxed">{selectedNotif.body}</p>
            <p className="text-xs text-inkMuted">{selectedNotif.time}</p>
            <p className="text-[11px] uppercase tracking-wider font-bold accent-text">{selectedNotif.category === "platform" ? "Platform update" : "Shop update"}</p>
            {selectedNotif.category !== "platform" && (role === "buyer" || role === "merchant") && (
              <button type="button" onClick={() => { setSelectedNotif(null); handleTabSwitch(role === "buyer" ? "cart" : "orders"); }} className="w-full py-2.5 primary-btn inner-input text-xs font-bold">
                {role === "buyer" ? "View Cart & Orders" : "View Orders"}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedNotif(null)}
              className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL: REPORT DETAIL (MODERATOR) ===================== */}
      {selectedReport && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Report Details</h2>
              <button type="button" onClick={() => setSelectedReport(null)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5 text-sm">
              <p className="text-ink">
                Reported User:{" "}
                <button
                  type="button"
                  onClick={() => {
                    const targetId = selectedReport.targetUserId;
                    setSelectedReport(null);
                    openUserProfile(targetId);
                  }}
                  className="font-bold accent-text underline"
                >
                  {selectedReport.targetUserName}
                </button>{" "}
                ({selectedReport.targetUserRole})
              </p>
              <p className="text-xs text-inkMuted">Submitted by: {selectedReport.reporterName} • {selectedReport.createdAt}</p>
              <p className="font-semibold text-ink pt-1">{selectedReport.reason}</p>
              <p className="text-sm text-ink">{selectedReport.details}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedReport(null)}
              className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL: SUBMIT REPORT (BUYER / MERCHANT) ===================== */}
      {reportModalTarget && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Report {reportModalTarget.fullName}</h2>
              <button type="button" onClick={() => setReportModalTarget(null)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              {REPORT_REASONS.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                  <input
                    type="radio"
                    name="reportReason"
                    checked={reportForm.reason === r}
                    onChange={() => setReportForm({ ...reportForm, reason: r })}
                    className="accent-avocado"
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>

            <textarea
              rows="3"
              placeholder="Provide additional details..."
              value={reportForm.details}
              onChange={(e) => setReportForm({ ...reportForm, details: e.target.value })}
              className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
            />

            <button type="submit" className="w-full py-2.5 bg-red-700 text-white inner-input text-xs font-bold">
              Submit Report
            </button>
          </form>
        </div>
      )}

      {/* ===================== MODAL: TIMEOUT DURATION (MODERATOR) ===================== */}
      {timeoutModalTarget && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleTimeoutUser}
            className="bg-creamSoft border border-ink/20 outer-card w-full max-w-sm p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Timeout {timeoutModalTarget.fullName}</h2>
              <button type="button" onClick={() => setTimeoutModalTarget(null)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Duration</label>
              <select
                value={timeoutForm.duration}
                onChange={(e) => setTimeoutForm({ ...timeoutForm, duration: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              >
                <option value="1 Hour">1 Hour</option>
                <option value="24 Hours">24 Hours</option>
                <option value="3 Days">3 Days</option>
                <option value="7 Days">7 Days</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ink mb-1">Reason</label>
              <textarea
                rows="3"
                placeholder="Reason for timeout..."
                value={timeoutForm.reason}
                onChange={(e) => setTimeoutForm({ ...timeoutForm, reason: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            </div>

            <button type="submit" className="w-full py-2.5 primary-btn inner-input text-xs font-bold">
              Confirm Timeout
            </button>
          </form>
        </div>
      )}

      {/* ===================== MODAL: BANNED ACCOUNTS LIST (MODERATOR SETTINGS) ===================== */}
      {showBannedListModal && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Banned Accounts</h2>
              <button type="button" onClick={() => setShowBannedListModal(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            {accounts.filter((a) => a.status === "banned").length === 0 ? (
              <EmptyState title="Page empty" subtitle="No banned accounts." />
            ) : (
              <div className="divide-y divide-ink/15">
                {accounts
                  .filter((a) => a.status === "banned")
                  .map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-ink">{b.fullName}</p>
                        <p className="text-xs text-inkMuted">{b.university} • {b.role}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleBanToggle(b.id, false)}
                        className="px-3 py-1.5 primary-btn inner-input text-xs font-bold"
                      >
                        Unban
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODAL: MANAGE OPENED REPORTS (MODERATOR SETTINGS) ===================== */}
      {showManageReportsModal && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Manage Opened Reports</h2>
              <button type="button" onClick={() => setShowManageReportsModal(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-inkMuted">
              Clear opened reports from your personal moderator view. Other moderators will still see them.
            </p>
            <button
              type="button"
              onClick={() => {
                const openedIds = {};
                reports.filter((r) => r.isOpened).forEach((r) => (openedIds[r.id] = true));
                setModHiddenReportIds((prev) => ({ ...prev, ...openedIds }));
                setShowManageReportsModal(false);
                showToast("Opened reports cleared from your view");
              }}
              className="w-full py-2.5 primary-btn inner-input text-xs font-bold"
            >
              Clear My Opened Report History
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL: CHANGE PASSWORD ===================== */}
      {showChangePasswordModal && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (passwordChangeForm.current !== currentUser.password) {
                showToast("Current password is incorrect");
                return;
              }
              if (!passwordChangeForm.next) {
                showToast("Enter a new password");
                return;
              }
              setAccounts((prev) =>
                prev.map((a) => (a.id === currentUser.id ? { ...a, password: passwordChangeForm.next } : a))
              );
              setCurrentUser({ ...currentUser, password: passwordChangeForm.next });
              setPasswordChangeForm({ current: "", next: "" });
              setShowChangePasswordModal(false);
              showToast("Password updated");
            }}
            className="bg-creamSoft border border-ink/20 outer-card w-full max-w-sm p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Change Password</h2>
              <button type="button" onClick={() => setShowChangePasswordModal(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Current Password</label>
              <input
                type="password"
                value={passwordChangeForm.current}
                onChange={(e) => setPasswordChangeForm({ ...passwordChangeForm, current: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">New Password</label>
              <input
                type="password"
                value={passwordChangeForm.next}
                onChange={(e) => setPasswordChangeForm({ ...passwordChangeForm, next: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-ink/20 inner-input text-sm text-ink"
              />
            </div>
            <button type="submit" className="w-full py-2.5 primary-btn inner-input text-xs font-bold">
              Update Password
            </button>
          </form>
        </div>
      )}

      {/* ===================== MODAL: LOGIN ACTIVITY ===================== */}
      {showLoginActivityModal && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Login Activity</h2>
              <button type="button" onClick={() => setShowLoginActivityModal(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-inkMuted">
              Total recorded sign-ins: {loginActivities.filter((a) => a.userId === currentUser?.id).length}
            </p>
            <div className="divide-y divide-ink/15 max-h-60 overflow-y-auto">
              {loginActivities
                .filter((a) => a.userId === currentUser?.id)
                .map((act) => (
                  <div key={act.id} className="py-2 text-xs text-ink">
                    Signed in on {act.time}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: MY RATINGS & REVIEWS ===================== */}
      {showMyRatingsModal && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">My Ratings & Reviews</h2>
              <button type="button" onClick={() => setShowMyRatingsModal(false)}>
                <SvgIcon name="close" className="w-5 h-5" />
              </button>
            </div>
            {reviews.filter((r) => r.targetUserId === currentUser?.id).length === 0 ? (
              <EmptyState title="Page empty" subtitle="No ratings or reviews received yet." />
            ) : (
              <div className="divide-y divide-ink/15 max-h-72 overflow-y-auto">
                {reviews
                  .filter((r) => r.targetUserId === currentUser?.id)
                  .map((r) => (
                    <div key={r.id} className="py-2.5 space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span>{r.authorName}</span>
                        <span className="accent-text">★ {r.rating}.0 • {r.createdAt}</span>
                      </div>
                      <p className="text-xs text-ink">{r.comment}</p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODAL: RESET SETTINGS CONFIRM ===================== */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-creamSoft border border-ink/20 outer-card w-full max-w-sm p-5 space-y-4">
            <h2 className="text-base font-bold text-ink">Reset Settings to Default?</h2>
            <p className="text-xs text-inkMuted">
              This will restore theme mode, default location, and notification preferences.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="py-2 bg-white border border-ink/20 inner-input text-xs font-bold text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setThemeMode("green");
                  setDefaultLocation({ city: "", university: "" });
                  setPushEnabled(true);
                  setAppLanguage("English");
                  setShowResetConfirm(false);
                  showToast("Settings reset to default");
                }}
                className="py-2 bg-red-700 text-white inner-input text-xs font-bold"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);