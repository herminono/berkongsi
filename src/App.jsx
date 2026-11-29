import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { request, login, logout, subscribe, getSession, imageForm } from "./api";
import { Cart, Checkout, Payments, Order } from "./Marketplace";
import { Reviews, Report, MyReports, InspectReport, Audit, AccountReviews, Disputes, IdentityOrders } from "./Moderation";
import { Form, Action, Status, useQuery, StarRating } from "./ui";
import { AccountSettings, OrderList, ModeratorAccounts, ModeratorReports, MerchantStats, ModeratorStats, LiveNotifications, ProductManagement } from "./LiveFeatures";
import "./tailwind.css";
import "./original.css";
import "./features.css";

// Preserve the seven original categories and add Hobby as the eighth.
const CATEGORY_CODES = {
  "Books": "books",
  "Lab Equipment": "lab_equipment",
  "Stationery": "stationery",
  "Apps & Software": "apps_software",
  "Electronics": "electronics",
  "Sports": "sports",
  "Dorm Needs": "dorm_needs",
  "Hobby": "hobby"
};
const CAMPUS_NAMES = {UI:"Universitas Indonesia",UGM:"Universitas Gadjah Mada",ITB:"Institut Teknologi Bandung",UNHAS:"Universitas Hasanuddin",UNPAD:"Universitas Padjadjaran",ITS:"Institut Teknologi Sepuluh Nopember",USU:"Universitas Sumatera Utara",UNY:"Universitas Negeri Yogyakarta"};
const adaptUser = u => ({...u, fullName:u.full_name, university:u.university || "", city:u.city || "", studentEmail:u.student_email || "", role:u.role, status:u.status});
const adaptProduct = (p,user) => ({...p,imageUrl:p.image_url || "", category:Object.keys(CATEGORY_CODES).find(k=>CATEGORY_CODES[k]===p.category)||(p.category==="academic_necessities"?"Academic Necessities (legacy)":p.category), listingType:p.listing_type==="rental"?"Rent":"Buy",rentUnit:"day", stock:p.available_stock,merchantId:p.merchant_id,merchantName:p.merchant_id===user?.id?user.fullName:(p.merchant_name || ("Campus merchant · "+p.merchant_id.slice(0,8))), university:p.university || "",city:"",province:"",createdAt:Date.parse(p.created_at)||0});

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

const CORE_CATEGORIES = Object.keys(CATEGORY_CODES);
const ALL_CATEGORIES = CORE_CATEGORIES;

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
    case "Hobby":
      return <svg {...props}><path d="M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.8H19a2 2 0 0 0 2-2A9 9 0 0 0 12 3Z"/><circle cx="7" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/><circle cx="17" cy="11" r="1"/></svg>;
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
  const [currentUser, setCurrentUser] = useState(null);
  const [isGuestExplore, setIsGuestExplore] = useState(false);
  const [authScreen, setAuthScreen] = useState("welcome");
  const [moderatorGateUnlocked, setModeratorGateUnlocked] = useState(false);

  // Initial page (login, reg,...)
  const [regForm, setRegForm] = useState({
    fullName: "",
    personalEmail: "",
    personalOtp: "",
    email: "",
    university: "",
    city: "",
    password: "",
    confirmPassword: "",
    role: "",
    otp: ""
  });
  const [otpSent, setOtpSent] = useState(false);
  const [challengeId, setChallengeId] = useState(null);
  const [featureArg, setFeatureArg] = useState(null);
  const [catalogueError, setCatalogueError] = useState("");
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [catalogueMore, setCatalogueMore] = useState(false);
  const [cataloguePage, setCataloguePage] = useState(1);
  const [catalogueVersion, setCatalogueVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const refreshCatalogue = () => setCatalogueVersion(v=>v+1);
  const go = (tab,arg=null) => { setFeatureArg(arg); setSelectedProduct(null); setViewedUserProfile(null); setActiveTab(tab); setShowNotificationsPopover(false); window.scrollTo(0,0); };
  const run = async (fn) => {
    if(pending.current) return;
    pending.current=true; setBusy(true);
    try {await fn();} catch(err){showToast(err.message || "Request failed.");}
    finally {pending.current=false;setBusy(false);}
  };
  const [loginForm, setLoginForm] = useState({
    fullName: "",
    password: "",
    role: ""
  });
  const [forgotForm, setForgotForm] = useState({
    role: "buyer",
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
  
  const [cartOrders, setCartOrders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reports, setReports] = useState([]);
  const [searchHistory, setSearchHistory] = useState([]);

  // Settings state
  const [themeMode, setThemeMode] = useState("green"); // green | light | dark
  const [defaultLocation, setDefaultLocation] = useState({ city: "", university: "" });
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
  const [currentPage, setCurrentPage] = useState(1);

  // Modals & Subviews
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productQty, setProductQty] = useState(1);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [viewedUserProfile, setViewedUserProfile] = useState(null);
  const [showAdvancedSearch, setShowAdvancedSearch] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [showNotificationsPopover, setShowNotificationsPopover] = useState(false);

  // Cart & Orders selection / filters


  // Mods filters


  // Add Product Form (Merchant mode)
  const [newProductForm, setNewProductForm] = useState({
    name: "",
    description: "",
    category: "Books",
    listingType: "Buy",
    stock: 1,
    price: "",
    rentUnit: "day",
    imageUrl: ""
  });

  // Review & Rating Form

  const role = isGuestExplore ? "buyer" : currentUser?.role || null;

  // Server-side auth and session. No demo credentials or persisted tokens.
  useEffect(()=>subscribe(()=>{
    if(!getSession()) {
      setCurrentUser(null);setIsGuestExplore(false);setAuthScreen("welcome");
      setCartOrders([]);setNotifications([]);setReports([]);
      setSelectedProduct(null);setViewedUserProfile(null);setFeatureArg(null);setLoginForm({fullName:"",password:"",role:""});
      setActiveTab("home");setShowNotificationsPopover(false);setCataloguePage(1);setProducts([]);
    }
  }),[]);
  const handleSendOtp = () => run(async()=>{
    if(!regForm.email.trim() || !regForm.personalEmail.trim()) throw Error("Enter your personal and campus email.");
    const r=await request("/auth/otp/request","POST",{personal_email:regForm.personalEmail,student_email:regForm.email},false);
    setChallengeId(r.challenge_id);setOtpSent(true);showToast("Verification codes sent. Check both inboxes.");
  });
  const handleRegisterSubmit = e => {
    e.preventDefault();
    run(async()=>{
      if(!challengeId) throw Error("Request verification codes first.");
      if(regForm.password!==regForm.confirmPassword) throw Error("Password confirmation does not match.");
      await request("/auth/register","POST",{challenge_id:challengeId,personal_otp:regForm.personalOtp,student_otp:regForm.otp,full_name:regForm.fullName,city:regForm.city,password:regForm.password,role:regForm.role},false);
      setLoginForm({fullName:regForm.personalEmail,password:"",role:regForm.role});
      setRegForm({fullName:"",personalEmail:"",personalOtp:"",email:"",university:"",city:"",password:"",confirmPassword:"",role:"",otp:""});
      setChallengeId(null);setOtpSent(false);setAuthScreen("login");showToast("Account created. Please sign in.");
    });
  };
  const handleLoginSubmit = e => {
    e.preventDefault();
    run(async()=>{
      const user=adaptUser(await login({email:loginForm.fullName,password:loginForm.password,role:loginForm.role}));
      setCurrentUser(user);setIsGuestExplore(false);setActiveTab("home");setCataloguePage(1);
      setLoginForm({fullName:"",password:"",role:""});
      setDefaultLocation({city:user.city,university:user.university});
    });
  };
  const handleForgotSubmit = e => {
    e.preventDefault();
    run(async()=>{
      const base={email:forgotForm.email,role:forgotForm.role};
      if(!forgotOtpSent){await request("/auth/forgot-password","POST",base,false);setForgotOtpSent(true);showToast("If eligible, check your personal inbox.");}
      else{await request("/auth/reset-password","POST",{...base,otp:forgotForm.otp,new_password:forgotForm.newPassword},false);setForgotForm({email:"",role:"buyer",otp:"",newPassword:""});setForgotOtpSent(false);setAuthScreen("login");showToast("Password updated.");}
    });
  };
  const requireAuth = fn => {
    if(!currentUser || isGuestExplore){setIsGuestExplore(false);setAuthScreen("login");setSelectedProduct(null);setViewedUserProfile(null);showToast("Please log in to access this feature.");return;}
    fn();
  };
  const handleLogout = () => run(async()=>{try{await logout();}finally{
    setCurrentUser(null);setIsGuestExplore(false);setAuthScreen("welcome");setActiveTab("home");setModeratorGateUnlocked(false);setProducts([]);setViewedUserProfile(null);
  }});

  // Catalog data comes from the gateway, never mock listings.
  useEffect(()=>{
    if(!currentUser&&!isGuestExplore) return;
    let live=true;
    const mine=currentUser?.role==="merchant";
    const qs=new URLSearchParams({page:String(cataloguePage),limit:"100"});
    if(!mine && activeTab==="search"){
      if(selectedCategory && CATEGORY_CODES[selectedCategory]) qs.set("category",CATEGORY_CODES[selectedCategory]);
      if(txTypeFilter.borrow!==txTypeFilter.buy) qs.set("listing_type",txTypeFilter.borrow?"rental":"secondhand");
      if(searchQuery.trim()) qs.set("search",searchQuery.trim().slice(0,100));
      if(CAMPUS_NAMES[locationFilter.university]) qs.set("university_id",locationFilter.university);
      qs.set("sort_by",({"price-asc":"price_asc","price-desc":"price_desc","rating":"rating_desc",campus:"campus",category:"category"})[sortBy]||"newest");
    }
    const timer=setTimeout(async()=>{
      setCatalogueLoading(true);setCatalogueError("");
      try{const r=await request("/marketplace/products"+(mine?"/mine":"")+"?"+qs,"GET",undefined,mine);
        if(live){setProducts(r.products.map(p=>adaptProduct(p,currentUser)));setCatalogueMore(r.products.length===100);}
      }catch(e){if(live){setCatalogueError(e.message);setProducts([]);}}
      finally{if(live)setCatalogueLoading(false);}
    },activeTab==="search"?250:0);
    return()=>{live=false;clearTimeout(timer)};
  },[currentUser?.id,isGuestExplore,activeTab,selectedCategory,searchQuery,locationFilter.university,txTypeFilter.borrow,txTypeFilter.buy,sortBy,cataloguePage,catalogueVersion]);

  useEffect(()=>{
    if(!currentUser)return;
    let live=true;
    const update=async()=>{
      try{
        if(currentUser.role==="buyer"){
          const r=await request("/marketplace/cart?limit=100");
          if(live)setCartOrders(r.items);
        }
        if(currentUser.role!=="moderator"){
          const r=await request("/notifications/unread-count");
          if(live)setNotifications(Array.from({length:Math.min(r.unread_count,100)},()=>({read:false})));
        }else{
          const r=await request("/moderation/moderator/reports?limit=5");
          if(live)setReports(r.reports.map(r=>({...r,targetUserName:"Reported account",reason:r.chronology,createdAt:new Date(r.created_at).toLocaleDateString(),isOpened:r.status!=="open"})));
        }
      }catch(e){/* Count is optional; main pages display API errors. */}
    };
    update();const timer=setInterval(update,30000);return()=>{live=false;clearInterval(timer)};
  },[currentUser?.id,activeTab,catalogueVersion,showNotificationsPopover]);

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
      list = list.filter((p) => p.category === selectedCategory);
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
          p.university.toLowerCase().includes(q) || (CAMPUS_NAMES[p.university]||"").toLowerCase().includes(q)
      );
    }

    if (locationFilter.university.trim()) {
      const u = locationFilter.university.toLowerCase();
      list = list.filter((p) => p.university.toLowerCase().includes(u) || (CAMPUS_NAMES[p.university]||"").toLowerCase().includes(u));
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
    } else if (sortBy === "rating") {
      list.sort((a,b)=>(b.merchant_rating??-1)-(a.merchant_rating??-1));
    } else if (sortBy === "campus") {
      list.sort((a,b)=>a.university.localeCompare(b.university));
    } else if (sortBy === "category") {
      list.sort((a,b)=>a.category.localeCompare(b.category));
    }

    return list;
  };

  // Authenticated mutations always use the backend.
  const handleAddToCart = () => requireAuth(()=>run(async()=>{
    if(!selectedProduct||selectedProduct.stock<productQty||productQty<1)throw Error("Insufficient stock.");
    await request("/marketplace/cart/items","POST",{product_id:selectedProduct.id,quantity:productQty});
    setSelectedProduct(null);setProductQty(1);refreshCatalogue();showToast("Added to cart.");
  }));
  const handleWishlist = () => requireAuth(()=>run(async()=>{
    await request("/marketplace/wishlist","POST",{product_id:selectedProduct.id});showToast("Saved to wishlist.");
  }));
  const handleCreateProduct = e => {
    e.preventDefault();
    run(async()=>{
      const f=newProductForm;
      await request("/marketplace/products","POST",imageForm(f.file,{name:f.name,description:f.description,category:CATEGORY_CODES[f.category],listing_type:f.listingType==="Rent"?"rental":"secondhand",stock:f.stock,price:f.price}));
      setNewProductForm({name:"",description:"",category:"Books",listingType:"Buy",stock:1,price:"",rentUnit:"day",imageUrl:"",file:null});
      refreshCatalogue();setActiveTab("catalogue");showToast("Product listed.");
    });
  };
  const handleImageFileUpload = (file, callback) => {
    try{imageForm(file);const reader=new FileReader();reader.onload=()=>callback(reader.result,file);reader.readAsDataURL(file);}catch(e){showToast(e.message);}
  };
  const openUserProfile = (id) => {
    const product=products.find(p=>p.merchantId===id);
    setViewedUserProfile({id,fullName:product?.merchantName||"Campus merchant",university:product?.university||"",role:"merchant"});
  };

  useEffect(()=>{setCataloguePage(1);setCurrentPage(1)},[searchQuery,selectedCategory,txTypeFilter.borrow,txTypeFilter.buy,locationFilter.university,sortBy]);

  // Theme wrap
  const themeClass = themeMode === "dark" ? "theme-dark" : themeMode === "light" ? "theme-light" : "theme-green";

  const renderSiteFooter = () => (
    <footer className="site-footer shrink-0 mt-4 md:mt-5 px-5 md:px-8 py-4 border-t border-ink/15 bg-creamSoft/70">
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
                <p className="text-sm text-inkMuted mt-1">Verify your personal email and campus email once.</p>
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
                <label className="block text-sm font-semibold text-ink mb-1">Personal Email</label>
                <input type="email" required disabled={otpSent} placeholder="you@example.com" value={regForm.personalEmail} onChange={e=>setRegForm({...regForm,personalEmail:e.target.value})} className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"/>
              </div>
              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Campus Email</label>
                <input
                  type="email"
                  placeholder="student@university.ac.id"
                  required disabled={otpSent} value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1">Campus / University</label>
                  <select value={regForm.university} onChange={e=>setRegForm({...regForm,university:e.target.value})} className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink">
                    <option value="">University (from email)</option>
                    {Object.entries(CAMPUS_NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}
                  </select>
                  <p className="text-[10px] text-inkMuted">Actual campus is determined by the verified email.</p>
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
                    placeholder="6-digit campus code" inputMode="numeric" maxLength={6} required
                    value={regForm.otp}
                    onChange={(e) => setRegForm({ ...regForm, otp: e.target.value })}
                    className="flex-1 px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp} disabled={busy}
                    className="px-4 py-2.5 primary-btn inner-input text-sm font-semibold whitespace-nowrap"
                  >
                    {otpSent ? "Resend OTP" : "Send OTP"}
                  </button>
                </div>
              </div>

              {otpSent && <div className="space-y-2">
                <label className="block text-sm font-semibold text-ink">Personal email OTP</label>
                <input value={regForm.personalOtp} onChange={e=>setRegForm({...regForm,personalOtp:e.target.value})} inputMode="numeric" maxLength={6} required placeholder="6-digit personal code" className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm"/>
                <button type="button" className="text-xs accent-text underline" onClick={()=>{setOtpSent(false);setChallengeId(null);setRegForm({...regForm,otp:"",personalOtp:""})}}>Change email / restart verification</button>
              </div>}
              <button
                type="submit" disabled={busy||!otpSent}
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
                <label className="block text-sm font-semibold text-ink mb-1">Personal Email</label>
                <input
                  type="email" required
                  placeholder="Enter your personal email"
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
                type="submit" disabled={busy}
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
                <p className="text-sm text-inkMuted mt-1">Verify your personal email with OTP</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-1">Personal Email</label>
                <input
                  type="email" required disabled={forgotOtpSent}
                  placeholder="you@example.com"
                  value={forgotForm.email}
                  onChange={(e) => setForgotForm({ ...forgotForm, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm text-ink"
                />
              </div>

              <div><label className="block text-sm font-semibold mb-1">Role</label><select disabled={forgotOtpSent} value={forgotForm.role} onChange={e=>setForgotForm({...forgotForm,role:e.target.value})} className="w-full px-3.5 py-2.5 bg-white border border-ink/20 inner-input text-sm"><option value="buyer">Buyer</option><option value="merchant">Merchant</option></select></div>
              {forgotOtpSent && (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-ink mb-1">OTP Code</label>
                    <input
                      type="text"
                      placeholder="6-digit code" inputMode="numeric" maxLength={6}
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
                type="submit" disabled={busy}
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
    setCataloguePage(1);setFeatureArg(null);
    setViewedUserProfile(null);
    setSelectedCategory(null);

    if (isGuestExplore) {
      // Guest explore allowed: home, search, settings, product detail, merchant profile, rating
      if (["profile","cart","notifications","wishlist","orders"].includes(targetTab)) {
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
    const isSubPage = ["settings", "notifications", "cart", "orders", "reports", "add-product","wishlist","checkout","order","payments","audit","myreports","inspectReport"].includes(activeTab) || viewedUserProfile;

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
                onClick={() => requireAuth(()=>setShowNotificationsPopover(v=>!v))}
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
              onClick={() => requireAuth(()=>setShowNotificationsPopover(v=>!v))}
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
          <img src={item.imageUrl} alt={item.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        ) : (
          <SvgIcon name="image" className="w-8 h-8 text-inkMuted/40" />
        )}
      </div>
      <div className="mt-2.5 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-sm font-bold text-ink line-clamp-2" data-user-content>{item.name}</p>{item.active===false&&<p className="text-xs text-inkMuted">Hidden listing</p>}
          <p className="text-sm font-semibold accent-text mt-1">
            {formatRupiah(item.price)}
            {item.listingType === "Rent" ? ` / ${item.rentUnit || "day"}` : ""}
            <span className="text-xs font-medium text-inkMuted"> • {item.listingType === "Rent" ? "Rental" : "Buy"}</span>
          </p>
        </div>
        {showMerchant && (
          <div className="mt-2 pt-1.5 border-t border-ink/10 text-xs text-inkMuted space-y-0.5">
            <p className="font-medium text-ink truncate">{item.merchantName}</p>
            <p className="truncate">{item.university} · {item.merchant_rating ?? "—"} ★</p>
          </div>
        )}
      </div>
    </div>
  );

  // ===================== BUYER MODE HOME =====================
  const renderBuyerHome = () => {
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
              {isMobile ? "Explore" : "Explore"}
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

          {products.length === 0 ? (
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
                <label className="block text-xs font-semibold text-ink mb-1">University</label>
                <select value={locationFilter.university} onChange={e=>{setLocationFilter({...locationFilter,university:e.target.value});setCataloguePage(1);}} className="w-full px-3 py-2 bg-creamSoft border border-ink/20 inner-input text-sm"><option value="">All campuses</option>{Object.entries(CAMPUS_NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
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
                  <option value="rating">Rating: Highest</option><option value="campus">Campus</option><option value="category">Category</option>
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
  const feature = node => <div className="max-w-5xl mx-auto px-4 md:px-6 py-5 backend-feature">{node}</div>;
  const renderCartPage = () => feature(<><div className="flex flex-wrap gap-2 mb-4"><button onClick={()=>go("wishlist")}>Wishlist</button><button onClick={()=>go("orders")}>Orders & Rents</button></div><Cart go={go}/></>);
  const renderNotificationsPage = () => <div className="backend-feature p-3"><LiveNotifications onChange={refreshCatalogue}/></div>;
  const renderSettingsPage = () => (
    <div className="max-w-2xl mx-auto px-4 md:px-6 py-5 space-y-6">
      <section className="space-y-2"><h2 className="text-sm font-bold">Campus & Location</h2><div className="w-full py-3 px-3.5 bg-creamSoft border border-ink/15 inner-card flex items-center justify-between"><span className="text-sm font-medium">Verified campus</span><span className="text-xs font-semibold text-inkMuted">{CAMPUS_NAMES[currentUser?.university]||currentUser?.university||"Not set"}</span></div></section>
      <section className="space-y-3"><h2 className="text-sm font-bold">Appearance</h2><p className="text-xs text-inkMuted">Theme Mode</p><div className="grid grid-cols-3 border border-ink/20 inner-input overflow-hidden bg-creamSoft">{[["green","Green (Avocado)"],["light","Light (Cream)"],["dark","Dark Mode"]].map(([k,label])=><button key={k} onClick={()=>setThemeMode(k)} className={"py-2 text-xs font-semibold "+(themeMode===k?"primary-btn":"text-ink")}>{label}</button>)}</div><div className="flex items-center justify-between py-2"><span className="text-sm font-medium">App Language</span><select value={appLanguage} onChange={e=>setAppLanguage(e.target.value)} className="bg-transparent text-sm font-semibold"><option>English</option><option>Bahasa Indonesia</option></select></div></section>
      {currentUser&&<section className="space-y-2 border-t border-ink/15 pt-4"><h2 className="text-sm font-bold">Account & activity</h2>{(role==="buyer"?[["wishlist","Wishlist"],["orders","Orders & Rents"],["myreports","My Reports"]]:role==="merchant"?[["catalogue","Manage Product Categories & Listings"],["payments","Payment Methods"],["orders","Orders & Rents"],["myreports","My Reports"]]:[["users","Accounts"],["reports","Reports"],["audit","Audit Log"],["disputes","Transaction Disputes"]]).map(([k,label])=><button key={k} onClick={()=>go(k)} className="w-full py-2.5 text-left text-sm font-medium hover:opacity-75">{label}</button>)}</section>}
      <section className="space-y-2 border-t border-ink/15 pt-4"><h2 className="text-sm font-bold">Help & Terms</h2><button className="block py-2 text-sm" onClick={()=>setTermsModalOpen(true)}>Terms & Conditions</button><button className="block py-2 text-sm" onClick={()=>setAboutModalOpen(true)}>About Bekongsi</button><button className="block py-2 text-sm" onClick={()=>{setSearchHistory([]);showToast("Search history cleared");}}>Clear Search History</button></section>
      <div className="pt-4 text-center"><button className="text-sm font-bold text-red-700" onClick={()=>{setThemeMode("green");setAppLanguage("English");showToast("Appearance reset.");}}>Reset Settings to Default</button></div>
    </div>
  );
  const renderOwnProfilePage = () => currentUser && (
    <div className="max-w-2xl mx-auto px-4 md:px-6 py-5 space-y-5">
      <div className="flex items-center gap-4 pb-4 border-b border-ink/15"><div className="profile-photo-wrap w-20 h-20 rounded-full bg-avocado text-white flex items-center justify-center text-xl font-bold shrink-0">{currentUser.fullName.charAt(0).toUpperCase()}</div><div className="min-w-0"><h1 className="text-lg font-bold text-ink">{currentUser.fullName}</h1><p className="text-xs font-semibold accent-text mt-0.5">{role==="moderator"?"Platform moderator":"Verified campus email"}</p><p className="text-xs text-inkMuted mt-0.5">{CAMPUS_NAMES[currentUser.university]||currentUser.university} {currentUser.city}</p></div></div>
      <section className="space-y-2.5 pb-4 border-b border-ink/15"><h2 className="text-sm font-bold">Student Identity</h2>{[["Full Name",currentUser.fullName],["Personal Email",currentUser.email],["Campus Email",currentUser.studentEmail],["Role",currentUser.role]].filter(([,v])=>v).map(([k,v])=><div key={k} className="flex justify-between gap-3 text-sm"><span className="text-inkMuted">{k}</span><span className="font-semibold text-right break-all">{v}</span></div>)}</section>
      <div className="backend-feature"><AccountSettings user={currentUser} onLogout={handleLogout}/></div>
      <section className="space-y-2 pb-4 border-b border-ink/15"><h2 className="text-sm font-bold">Activity & Trust</h2>{(role==="moderator"?[["audit","Audit Log"],["users","Accounts"],["reports","Reports"]]:[["myreviews","My Ratings & Reviews"],["orders","Orders & Rents"],["myreports","My Reports"],...(role==="buyer"?[["wishlist","Wishlist"]]:[["payments","Payment Methods"]])]).map(([k,label])=><button key={k} className="w-full py-2.5 flex items-center justify-between text-sm font-medium" onClick={()=>go(k)}><span>{label}</span><span className="text-inkMuted">&gt;</span></button>)}</section>
      <div className="pt-2 text-center"><button onClick={handleLogout} className="px-6 py-2.5 border border-red-700 text-red-700 inner-input text-sm font-bold">Log Out</button></div>
    </div>
  );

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

        <div className="backend-feature"><MerchantStats go={go}/></div>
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
    const availableCats = CORE_CATEGORIES;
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
                handleImageFileUpload(e.target.files[0], (dataUrl,file) =>
                  setNewProductForm(prev=>({...prev,imageUrl:dataUrl,file}))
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
              
            </select>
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
              {newProductForm.listingType === "Rent" && <span className="px-3 py-2.5 text-sm font-semibold text-inkMuted">/ day</span>}
            </div>
          </div>

          <div className="bg-creamSoft border border-ink/15 inner-card p-3 text-sm">
            <label className="font-bold">Verified campus</label>
            <p>{CAMPUS_NAMES[currentUser.university] || currentUser.university}</p>
            <p className="text-xs text-inkMuted">The server uses the merchant's verified campus.</p>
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
              type="submit" disabled={busy}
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
  const renderMerchantOrdersPage = () => feature(<OrderList go={go}/>);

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

        <div className="backend-feature"><ModeratorStats go={go}/></div>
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
                    go("inspectReport",rep.id);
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

  const renderModeratorAccountsPage = () => feature(<ModeratorAccounts go={go}/>);
  const renderModeratorReportsPage = () => feature(<ModeratorReports key={featureArg||"all"} go={go} accountId={featureArg}/>);
  const renderViewedUserProfile = () => (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-5 space-y-5">
      <button className="text-sm accent-text font-semibold" onClick={()=>setViewedUserProfile(null)}>← Back</button>
      <div className="flex items-center gap-4 pb-4 border-b border-ink/15"><div className="w-20 h-20 rounded-full bg-avocado text-white flex items-center justify-center text-xl font-bold">M</div><div><h1 className="text-lg font-bold">{viewedUserProfile.fullName}</h1><p className="text-xs text-inkMuted">{CAMPUS_NAMES[viewedUserProfile.university]||viewedUserProfile.university}</p></div></div>
      <div className="backend-feature"><Reviews merchantId={viewedUserProfile.id} allowReport={role!=="moderator"} go={(k,a)=>requireAuth(()=>go(k,a))}/></div>
      <h2 className="font-bold">Catalogue</h2><div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">{products.filter(p=>p.merchantId===viewedUserProfile.id&&p.active).map(p=>renderProductCard(p,false))}</div>
    </div>
  );

  const renderMainContent = () => {
    if(viewedUserProfile)return renderViewedUserProfile();
    if(activeTab==="settings")return renderSettingsPage();
    if(activeTab==="profile")return renderOwnProfilePage();
    const signedIn=!!currentUser;
    if(signedIn && role==="buyer"){
      if(activeTab==="cart")return renderCartPage();
      if(activeTab==="wishlist")return feature(<Cart go={go} wishlist/>);
      if(activeTab==="checkout" && featureArg)return feature(<Checkout items={featureArg} go={go}/>);
    }
    if(signedIn && ["buyer","merchant"].includes(role)){
      if(activeTab==="orders")return feature(<OrderList go={go}/>);
      if(activeTab==="myreviews")return feature(<Reviews go={go}/>);
      if(activeTab==="report"&&featureArg)return feature(<Report target={featureArg} go={(k,a)=>go(k==="reports"?"myreports":k,a)}/>);
      if(activeTab==="myreports")return feature(<MyReports/>);
      if(activeTab==="notifications")return feature(<LiveNotifications onChange={refreshCatalogue}/>);
    }
    if(signedIn && activeTab==="order"&&featureArg)return feature(<Order key={featureArg} id={featureArg} user={currentUser} go={go}/>);
    if(role==="merchant"){
      if(activeTab==="catalogue")return renderMerchantCataloguePage();
      if(activeTab==="add-product")return renderAddProductPage();
      if(activeTab==="payments")return feature(<Payments/>);
      return renderMerchantHome();
    }
    if(role==="moderator"){
      if(activeTab==="users")return renderModeratorAccountsPage();
      if(activeTab==="reports")return renderModeratorReportsPage();
      if(activeTab==="inspectReport"&&featureArg)return feature(<InspectReport key={featureArg} id={featureArg}/>);
      if(activeTab==="audit")return feature(<Audit/>);
      if(activeTab==="accountReviews"&&featureArg)return feature(<AccountReviews id={featureArg}/>);
      if(activeTab==="identityOrders"&&featureArg)return feature(<IdentityOrders id={featureArg} go={go}/>);
      if(activeTab==="disputes")return feature(<Disputes go={go}/>);
      if(activeTab!=="search")return renderModeratorHome();
    }
    if(activeTab==="search")return renderSearchPage();
    return renderBuyerHome();
  };

  return (
    <div className={`min-h-screen bg-cream text-ink ${themeClass} flex flex-col ${isMobile ? "pb-16" : ""}`}>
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
      <main className="flex-1 w-full">{["home","search","catalogue"].includes(activeTab)&&catalogueError&&<div className="max-w-5xl mx-auto px-4 py-3 text-sm text-red-700" role="alert">{catalogueError} <button className="underline" onClick={refreshCatalogue}>Retry</button></div>}{renderMainContent()}{["search","catalogue"].includes(activeTab)&&<div className="max-w-5xl mx-auto flex justify-center gap-4 px-4 py-4 text-sm">{catalogueLoading?"Loading catalogue…":<><button disabled={cataloguePage<=1} onClick={()=>{setCataloguePage(v=>v-1);setCurrentPage(1);}}>← Previous batch</button><span>Batch {cataloguePage}</span><button disabled={!catalogueMore} onClick={()=>{setCataloguePage(v=>v+1);setCurrentPage(1);}}>Next batch →</button></>}</div>}</main>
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
                    <img src={selectedProduct.imageUrl} alt={selectedProduct.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <SvgIcon name="image" className="w-10 h-10 text-inkMuted/40" />
                  )}
                </div>
              </div>

              <div className="md:col-span-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h2 data-user-content className="text-lg font-bold text-ink pr-6">{selectedProduct.name}</h2>
                  <p className="text-base font-bold accent-text">
                    {formatRupiah(selectedProduct.price)}
                    {selectedProduct.listingType === "Rent" ? ` / ${selectedProduct.rentUnit || "day"}` : ""}
                  </p>
                  <p className="text-xs text-inkMuted">
                    Stock: {selectedProduct.stock} · Rating: {selectedProduct.merchant_rating ?? "—"} ★ • {selectedProduct.listingType === "Rent" ? "Rental" : "Buy"} • {selectedProduct.category}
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
                    <p className="text-inkMuted">{selectedProduct.university} {selectedProduct.province && " • "+selectedProduct.province}</p>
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
                    <p data-user-content className="text-sm text-ink mt-1 whitespace-pre-line">{selectedProduct.description}</p>
                  </div>
                </div>

                {role === "merchant" && selectedProduct.merchantId===currentUser?.id && <div className="backend-feature"><ProductManagement product={selectedProduct} onChange={()=>{setSelectedProduct(null);refreshCatalogue()}}/></div>}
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
                          onClick={() => setProductQty(Math.max(1, Math.min(selectedProduct.stock, productQty + 1)))}
                          className="px-3 py-1 font-bold text-ink"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddToCart} disabled={busy||selectedProduct.stock<1}
                      className="w-full py-3 primary-btn inner-input text-sm font-bold"
                    >
                      Add to Cart
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" disabled={busy} onClick={handleWishlist} className="py-2.5 bg-creamSoft border border-ink/25 inner-input text-sm font-bold">♡ Wishlist</button>
                      <button type="button" disabled={busy||selectedProduct.stock<1} onClick={()=>requireAuth(()=>go("checkout",[{product_id:selectedProduct.id,quantity:productQty}]))} className="py-2.5 primary-btn inner-input text-sm font-bold">Checkout</button>
                    </div>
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
              <select value={locationFilter.university} onChange={e=>{setLocationFilter({...locationFilter,university:e.target.value});setCataloguePage(1);}} className="w-full px-3 py-2 bg-creamSoft border border-ink/20 inner-input text-sm"><option value="">All campuses</option>{Object.entries(CAMPUS_NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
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
              <select value={locationFilter.university} onChange={e=>{setLocationFilter({...locationFilter,university:e.target.value});setCataloguePage(1);}} className="w-full px-3 py-2 bg-creamSoft border border-ink/20 inner-input text-sm"><option value="">All campuses</option>{Object.entries(CAMPUS_NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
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

    </div>
  );
}

const root = createRoot(document.getElementById("root"));
root.render(<App />);
