import React, { useState, useRef, useEffect } from "react"
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom"
import { ShoppingBag, Search, Menu, X, User, Package, LogOut, ChevronDown, ChevronRight, Truck, ShieldCheck, Lock, Sparkles, Heart } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { useAuth } from "../../context/AuthContext"
import { useCart } from "../../context/CartContext"
import { useWishlist } from "../../context/WishlistContext"
import { AuthModal } from "../ui/AuthModal"
import { SearchModal } from "../ui/SearchModal"
import { CartDrawer } from "../ui/CartDrawer"
import { CategoryHoverMenu, type HoverCategoryItem } from "../ui/CategoryHoverMenu"
import { LiveSocialProof } from "../ui/LiveSocialProof"
import { catalogApi } from "../../lib/api"

export function StoreLayout() {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth()
  const { totalItems } = useCart()
  const { wishlistCount } = useWishlist()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const isHome = location.pathname === "/"

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 30)
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const isTransparent = isHome && !isScrolled

  const isLinkActive = (to: string) => {
    if (to === "/") return location.pathname === "/" && !location.search
    return (location.pathname + location.search) === to
  }

  const getLinkClasses = (to: string) => {
    const active = isLinkActive(to)
    const base = "px-3 py-1.5 text-[12.5px] sm:text-[13px] font-bold rounded-full transition-all whitespace-nowrap cursor-pointer"
    if (isTransparent) {
      return active
        ? `${base} bg-white/25 text-white shadow-xs ring-1 ring-white/30 backdrop-blur-md`
        : `${base} text-white/85 hover:text-white hover:bg-white/15`
    }
    return active
      ? `${base} bg-neutral-900 text-white shadow-xs`
      : `${base} text-neutral-700 hover:text-black hover:bg-neutral-100`
  }

  // Hover menu state
  const [hoveredCategory, setHoveredCategory] = useState<HoverCategoryItem | null>(null)
  const [isHoverMenuOpen, setIsHoverMenuOpen] = useState(false)
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Auto-close menu on route change
  useEffect(() => {
    setIsHoverMenuOpen(false)
  }, [location.pathname, location.search])

  const handleCategoryMouseEnter = (cat: HoverCategoryItem) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
    setHoveredCategory(cat)
    setIsHoverMenuOpen(true)
  }

  const handleCategoryMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHoverMenuOpen(false)
    }, 200)
  }

  const handleMenuMouseEnter = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
    setIsHoverMenuOpen(true)
  }

  const handleMenuMouseLeave = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHoverMenuOpen(false)
    }, 200)
  }

  const handleMenuClose = () => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current)
    setIsHoverMenuOpen(false)
  }

  // Fetch categories dynamically for navbar
  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => catalogApi.getCategories(),
    staleTime: 60 * 60 * 1000,
  })

  const categories = (categoriesData?.data?.data || [])
    .filter((c: any) => !c.parentCategory)
    .sort((a: any, b: any) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))

  return (
    <div className="min-h-screen flex flex-col bg-[#F4EFEA] text-neutral-900">
      <AuthModal />
      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      <CartDrawer isOpen={cartDrawerOpen} onClose={() => setCartDrawerOpen(false)} />

      {/* ─── Header Container ───────────────────────── */}
      <header className={`w-full z-50 transition-all duration-300 ${
        isHome ? "fixed top-0 left-0 right-0" : "sticky top-0"
      } px-2 sm:px-4 md:px-6 pt-1.5 sm:pt-3 pointer-events-none`}>
        {/* Main Floating Capsule Navbar */}
        <div className={`max-w-[1580px] mx-auto pointer-events-auto transition-all duration-300 rounded-full py-1.5 sm:py-2.5 px-3 sm:px-5 ${
          isTransparent
            ? "bg-white/95 text-neutral-900 border border-black/[0.08] shadow-[0_10px_35px_rgba(0,0,0,0.06)] sm:bg-black/40 sm:backdrop-blur-xl sm:text-white sm:border-white/20 sm:shadow-[0_8px_32px_rgba(0,0,0,0.35)]"
            : "bg-white/95 backdrop-blur-2xl text-neutral-900 border border-black/[0.08] shadow-[0_10px_35px_rgba(0,0,0,0.06)]"
        }`}>
          <div className="flex h-11 sm:h-14 items-center justify-between gap-1.5 sm:gap-3">

            {/* Official Printed Soul Unified Horizontal Logo */}
            <Link to="/" onMouseEnter={handleMenuClose} className="flex items-center shrink-0 group py-0.5">
              <img
                src="/logo-horizontal.png"
                alt="Printed Soul"
                className="h-5 w-auto object-contain transition-all duration-300 group-hover:scale-105 sm:hidden"
              />
              <img
                src={isTransparent ? "/logo-horizontal-white.png" : "/logo-horizontal.png"}
                alt="Printed Soul"
                className="h-8 md:h-9 w-auto object-contain transition-all duration-300 group-hover:scale-105 hidden sm:block"
              />
            </Link>

            {/* ─── Category Nav (desktop) ───────────── */}
            <nav className="hidden lg:flex items-center gap-1 flex-1 overflow-x-auto hide-scrollbar px-1 justify-center">
              <Link
                to="/"
                onMouseEnter={handleMenuClose}
                className={getLinkClasses("/")}
              >
                Home
              </Link>

              <Link
                to="/products?sort=new"
                onMouseEnter={() =>
                  handleCategoryMouseEnter({
                    type: "new",
                    name: "New Arrivals",
                    slug: "new",
                  })
                }
                onMouseLeave={handleCategoryMouseLeave}
                className={`${getLinkClasses("/products?sort=new")} flex items-center gap-1.5`}
              >
                <span>New Arrivals</span>
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
              </Link>

              {/* Dynamic categories from DB */}
              {categories.map((cat: any) => {
                const catPath = `/products?category=${cat.slug || cat._id}`
                return (
                  <Link
                    key={cat._id}
                    to={catPath}
                    onMouseEnter={() =>
                      handleCategoryMouseEnter({
                        type: "category",
                        _id: cat._id,
                        name: cat.name,
                        slug: cat.slug,
                        description: cat.description,
                        subcategories: cat.subcategories,
                      })
                    }
                    onMouseLeave={handleCategoryMouseLeave}
                    className={getLinkClasses(catPath)}
                  >
                    {cat.name}
                  </Link>
                )
              })}

              <Link
                to="/products"
                onMouseEnter={() =>
                  handleCategoryMouseEnter({
                    type: "all",
                    name: "All Collections",
                    slug: "all",
                  })
                }
                onMouseLeave={handleCategoryMouseLeave}
                className={getLinkClasses("/products")}
              >
                Shop All
              </Link>

              <Link
                to="/custom-design"
                onMouseEnter={handleMenuClose}
                className={getLinkClasses("/custom-design")}
              >
                Custom Design
              </Link>
            </nav>

            {/* ─── Action Icons ────────────────────── */}
            <div onMouseEnter={handleMenuClose} className="flex items-center gap-1 sm:gap-2 shrink-0">
              {/* Search */}
              <button
                onClick={() => setSearchOpen(true)}
                className={`h-8 w-8 sm:h-9 sm:w-auto sm:px-3 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer hover:scale-105 active:scale-95 text-neutral-700 bg-neutral-100/80 border border-black/[0.06] hover:bg-white hover:border-black ${
                  isTransparent
                    ? "sm:text-white sm:bg-white/15 sm:border-white/20 sm:hover:bg-white/25 sm:backdrop-blur-md"
                    : "sm:text-neutral-700 sm:bg-neutral-100/80 sm:border-black/[0.06]"
                }`}
                aria-label="Search"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={2.5} />
                <span className="hidden xl:inline">Search…</span>
              </button>

              {/* Wishlist */}
              <Link
                to="/products?wishlist=true"
                aria-label="Wishlist"
                className={`relative h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center transition-all group cursor-pointer rounded-full hover:scale-110 active:scale-95 text-neutral-800 hover:bg-neutral-100 ${
                  isTransparent ? "sm:text-white sm:hover:bg-white/20" : "sm:text-neutral-800"
                }`}
              >
                <Heart className="h-4 w-4 sm:h-4.5 sm:w-4.5" strokeWidth={2.2} />
                {wishlistCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 text-[8px] sm:text-[9px] font-black flex items-center justify-center rounded-full bg-rose-500 text-white shadow-sm">
                    {wishlistCount > 9 ? "9+" : wishlistCount}
                  </span>
                )}
              </Link>

              {/* Cart */}
              <button
                onClick={() => setCartDrawerOpen(true)}
                className={`relative h-8 w-8 sm:h-9 sm:w-9 flex items-center justify-center transition-all group cursor-pointer rounded-full hover:scale-110 active:scale-95 text-neutral-900 hover:bg-neutral-100 ${
                  isTransparent ? "sm:text-white sm:hover:bg-white/20" : "sm:text-neutral-900"
                }`}
              >
                <ShoppingBag className="h-4 w-4 sm:h-4.5 sm:w-4.5" strokeWidth={2.2} />
                {totalItems > 0 && (
                  <span className={`absolute -top-0.5 -right-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 text-[8px] sm:text-[9px] font-black flex items-center justify-center rounded-full shadow-sm bg-neutral-900 text-white ${
                    isTransparent ? "sm:bg-white sm:text-black" : "sm:bg-neutral-900 sm:text-white"
                  }`}>
                    {totalItems > 9 ? "9+" : totalItems}
                  </span>
                )}
              </button>

              {/* Account */}
              {isAuthenticated ? (
                <div className="relative">
                  <button
                    onClick={() => setAccountOpen(!accountOpen)}
                    className={`flex items-center gap-1.5 p-0.5 transition-all cursor-pointer rounded-full hover:scale-105 hover:bg-black/5 ${
                      isTransparent ? "sm:hover:bg-white/20" : ""
                    }`}
                  >
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-neutral-900 flex items-center justify-center text-white text-[11px] sm:text-xs font-black shadow-md border-2 border-white/20">
                      {user?.name[0].toUpperCase()}
                    </div>
                    <ChevronDown className={`h-3 w-3 hidden md:block ${isTransparent ? "text-white" : "text-neutral-700"}`} />
                  </button>
                  {accountOpen && (
                    <div
                      className="absolute right-0 mt-2 w-52 rounded-2xl border border-black/[0.08] bg-white shadow-2xl py-2 z-50 overflow-hidden text-neutral-900"
                      onMouseLeave={() => setAccountOpen(false)}
                    >
                      <div className="px-4 py-2.5 border-b border-black/[0.05]">
                        <p className="text-xs font-bold text-gray-900">{user?.name}</p>
                        <p className="text-[10px] text-gray-500 truncate">{user?.email}</p>
                      </div>
                      <Link to="/account" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
                        <User className="h-3.5 w-3.5 text-gray-500" /> My Account
                      </Link>
                      <Link to="/account/orders" onClick={() => setAccountOpen(false)} className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
                        <Package className="h-3.5 w-3.5 text-gray-500" /> My Orders
                      </Link>
                      <div className="border-t border-black/[0.05] my-1" />
                      <button onClick={() => { logout(); setAccountOpen(false) }} className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer">
                        <LogOut className="h-3.5 w-3.5" /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={openAuthModal}
                  className={`hidden md:flex items-center justify-center h-9 px-4.5 text-[11px] font-black tracking-wider rounded-full active:scale-95 hover:scale-105 transition-all cursor-pointer shadow-xs uppercase ${
                    isTransparent
                      ? "bg-white text-neutral-950 hover:bg-neutral-100"
                      : "bg-neutral-900 text-white hover:bg-black"
                  }`}
                >
                  Sign In
                </button>
              )}

              {/* Mobile Menu */}
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className={`lg:hidden h-8 w-8 flex items-center justify-center rounded-full cursor-pointer transition-colors text-neutral-800 hover:bg-neutral-100 ${
                  isTransparent ? "sm:text-white sm:hover:bg-white/20" : ""
                }`}
              >
                {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Modern Mobile Navigation Sheet */}
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 top-[58px] sm:top-[76px] z-50 bg-black/40 backdrop-blur-sm animate-in fade-in">
            <div className="bg-[#F4EFEA] border-b border-black/[0.08] shadow-2xl p-5 max-h-[85vh] overflow-y-auto space-y-4 rounded-b-3xl">
              {/* Quick Search Trigger */}
              <button
                onClick={() => { setMobileOpen(false); setSearchOpen(true); }}
                className="w-full flex items-center gap-2.5 px-4 py-3 bg-white border border-black/[0.08] rounded-2xl text-xs font-semibold text-neutral-500 shadow-2xs cursor-pointer"
              >
                <Search className="h-4 w-4 text-neutral-400" />
                <span>Search designs, models, anime...</span>
              </button>

              {/* Main Links */}
              <div className="bg-white rounded-2xl border border-black/[0.06] p-2 space-y-0.5 shadow-2xs">
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-neutral-900 hover:bg-neutral-50 transition-colors"
                >
                  <span>Home</span>
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                </Link>

                <Link
                  to="/products?sort=new"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-neutral-900 hover:bg-neutral-50 transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    New Arrivals
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                </Link>

                {categories.map((cat: any) => (
                  <Link
                    key={cat._id}
                    to={`/products?category=${cat.slug || cat._id}`}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-neutral-900 hover:bg-neutral-50 transition-colors"
                  >
                    <span>{cat.name}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                  </Link>
                ))}

                <Link
                  to="/custom-design"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-neutral-900 hover:bg-neutral-50 transition-colors"
                >
                  <span>Custom Design</span>
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                </Link>

                <Link
                  to="/products"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-neutral-900 hover:bg-neutral-50 transition-colors border-t border-black/[0.04] mt-1"
                >
                  <span>Explore All Collections</span>
                  <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
                </Link>

                <Link
                  to="/products?wishlist=true"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-neutral-900 hover:bg-neutral-50 transition-colors border-t border-black/[0.04] mt-1"
                >
                  <span className="flex items-center gap-2">
                    <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
                    <span>My Wishlist</span>
                  </span>
                  {wishlistCount > 0 && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500 text-white">
                      {wishlistCount}
                    </span>
                  )}
                </Link>
              </div>

              {/* User Account or Sign In */}
              <div className="bg-white rounded-2xl border border-black/[0.06] p-3 shadow-2xs">
                {isAuthenticated ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 pb-2 border-b border-black/[0.05]">
                      <div className="w-8 h-8 rounded-full bg-neutral-900 text-white font-black text-xs flex items-center justify-center">
                        {user?.name?.[0]?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-neutral-900 truncate">{user?.name}</p>
                        <p className="text-[10px] text-neutral-400 truncate">{user?.email}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Link
                        to="/account"
                        onClick={() => setMobileOpen(false)}
                        className="text-center py-2 text-xs font-bold text-neutral-700 bg-neutral-50 rounded-xl hover:bg-neutral-100"
                      >
                        Account
                      </Link>
                      <Link
                        to="/account/orders"
                        onClick={() => setMobileOpen(false)}
                        className="text-center py-2 text-xs font-bold text-neutral-700 bg-neutral-50 rounded-xl hover:bg-neutral-100"
                      >
                        My Orders
                      </Link>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => { setMobileOpen(false); openAuthModal(); }}
                    className="w-full py-3 bg-neutral-900 text-white text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-black transition-colors shadow-sm cursor-pointer"
                  >
                    Sign In / Create Account
                  </button>
                )}
              </div>

              {/* Track Order & Help shortcut */}
              <div className="flex items-center justify-between text-xs font-semibold text-neutral-600 px-2 pt-1">
                <Link to="/track" onClick={() => setMobileOpen(false)} className="hover:text-black">
                  📦 Track Order
                </Link>
                <a
                  href="https://wa.me/919999999999?text=Hi%20Printed%20Soul"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-black"
                >
                  💬 WhatsApp Help
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Compact Category Hover Dropdown */}
        <CategoryHoverMenu
          isOpen={isHoverMenuOpen}
          activeCategory={hoveredCategory}
          onMouseEnter={handleMenuMouseEnter}
          onMouseLeave={handleMenuMouseLeave}
          onClose={handleMenuClose}
        />
      </header>

      {/* Page Content */}
      <main className={`flex-1 ${!isHome ? "pt-2 sm:pt-3" : ""}`}>
        <Outlet />
      </main>

      {/* Live Social Proof Floating Notification */}
      <LiveSocialProof />

      {/* Floating WhatsApp CTA */}
      <aside aria-label="Customer Support" className="fixed bottom-4 md:bottom-6 right-3.5 md:right-6 z-40 flex items-center gap-2 group">
        <div className="hidden md:flex items-center bg-white/95 text-neutral-900 text-xs font-bold px-3.5 py-2 rounded-full shadow-lg border border-black/[0.08] backdrop-blur-md opacity-0 group-hover:opacity-100 transition-all duration-300 -translate-x-2 group-hover:translate-x-0 pointer-events-none">
          Need custom help? Chat with us! 👋
        </div>
        <a
          href="https://wa.me/919999999999?text=Hi%20Printed%20Soul%2C%20I%20have%20a%20question%20about%20an%20order"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="relative h-11 w-11 sm:h-14 sm:w-14 bg-[#25D366] text-white rounded-full flex items-center justify-center shadow-[0_6px_20px_rgba(37,211,102,0.4)] hover:bg-[#20ba59] hover:scale-110 active:scale-95 transition-all duration-300 cursor-pointer"
        >
          <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-30" />
          <svg className="h-5 w-5 sm:h-7 sm:w-7 fill-current relative z-10" viewBox="0 0 24 24">
            <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.669-.699c.969.54 1.772.78 2.791.78h.005c3.18 0 5.767-2.587 5.767-5.766.001-3.187-2.575-5.966-5.766-5.966zm3.385 8.232c-.144.405-.837.774-1.17.824-.312.045-.694.06-2.184-.555-1.907-.788-3.125-2.766-3.22-2.893-.095-.127-.775-1.03-.775-1.964 0-.933.49-1.392.664-1.581.174-.189.38-.236.507-.236.126 0 .253.002.364.007.118.005.276-.045.432.329.16.386.55 1.341.598 1.439.048.098.08.213.016.341-.063.128-.095.207-.19.317-.095.11-.2.247-.286.332-.095.095-.195.198-.084.388.111.19.493.813 1.058 1.317.728.648 1.342.849 1.532.944.19.095.302.08.414-.048.111-.127.476-.554.603-.744.127-.19.254-.158.428-.095.175.064 1.111.524 1.301.62.19.095.317.143.365.222.048.08.048.461-.096.866z"/>
          </svg>
        </a>
      </aside>

      {/* Trust Strip (Compact) */}
      <section className="max-w-[1700px] mx-auto px-3 md:px-6 my-3 sm:my-4 w-full">
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-black/[0.06] py-4 sm:py-5 px-4 sm:px-6 shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            {[
              { icon: Truck, title: "Free Express Shipping", sub: "On all orders above ₹499" },
              { icon: ShieldCheck, title: "Armor Grade Cases", sub: "Drop-tested & scratch proof" },
              { icon: Lock, title: "100% Secure Checkout", sub: "Encrypted UPI, Cards & NetBanking" },
              { icon: Sparkles, title: "10,000+ Happy Souls", sub: "Rated 4.9/5 by verified buyers" },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div key={item.title} className="flex items-center gap-2.5 sm:gap-3">
                  <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl sm:rounded-2xl bg-[#F4EFEA] text-neutral-900 border border-black/[0.05] flex items-center justify-center shrink-0 shadow-2xs">
                    <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" strokeWidth={1.8} />
                  </div>
                  <div>
                    <p className="text-[11px] sm:text-xs font-bold text-neutral-900 uppercase tracking-wider">{item.title}</p>
                    <p className="text-[10px] sm:text-[10.5px] text-neutral-500 mt-0.5 leading-snug">{item.sub}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Footer (Compact Luxury) */}
      <footer className="bg-[#121211] text-neutral-400 border-t border-neutral-800">
        <div className="max-w-[1700px] mx-auto px-4 py-7 md:py-9">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-5 sm:gap-6 md:gap-8">
            <div className="col-span-2">
              <Link to="/" className="inline-flex items-center mb-3 group">
                <img src="/logo-horizontal-white.png" alt="Printed Soul" className="h-7 md:h-8 w-auto object-contain opacity-95 group-hover:opacity-100 transition-opacity" />
              </Link>
              <p className="text-xs leading-relaxed text-neutral-400 max-w-sm">
                Premium custom phone cases for every personality and device. Make it yours.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-2.5 text-xs text-white uppercase tracking-widest">Shop</h4>
              <ul className="space-y-1.5 text-xs">
                <li><Link to="/products" className="hover:text-white transition-colors">All Products</Link></li>
                <li><Link to="/products?featured=true" className="hover:text-white transition-colors">Featured</Link></li>
                {categories.slice(0, 4).map((cat: any) => (
                  <li key={cat._id}>
                    <Link to={`/products?category=${cat.slug}`} className="hover:text-white transition-colors">{cat.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2.5 text-xs text-white uppercase tracking-widest">Company</h4>
              <ul className="space-y-1.5 text-xs">
                <li><Link to="/about" className="hover:text-white transition-colors">About Us</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2.5 text-xs text-white uppercase tracking-widest">Support</h4>
              <ul className="space-y-1.5 text-xs">
                <li><Link to="/track" className="hover:text-white transition-colors">Track Order</Link></li>
                <li><a href="https://wa.me/919999999999?text=Hi%20Printed%20Soul%2C%20I%20need%20help" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">WhatsApp Support</a></li>
                <li><a href="mailto:support@printedsoul.in" className="hover:text-white transition-colors">Email Support</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2.5 text-xs text-white uppercase tracking-widest">Newsletter</h4>
              <p className="text-[11px] text-neutral-400 mb-2">Get exclusive drops &amp; discounts.</p>
              <form className="flex rounded-full overflow-hidden border border-neutral-800 bg-neutral-900 p-1" onSubmit={(e) => e.preventDefault()}>
                <input type="email" placeholder="Email address" className="bg-transparent text-white text-xs px-3 py-1.5 w-full focus:outline-none" required />
                <button type="submit" className="bg-white text-black font-bold px-3.5 py-1 text-xs rounded-full hover:bg-neutral-200 transition-colors cursor-pointer shrink-0">Join</button>
              </form>
            </div>
          </div>
          <div className="mt-7 pt-5 border-t border-neutral-800/80 flex flex-col md:flex-row items-center justify-between text-[11px] gap-3">
            <p>© {new Date().getFullYear()} Printed Soul Store. All rights reserved.</p>
            <div className="flex items-center gap-2 grayscale opacity-70 hover:opacity-100 transition-opacity">
              {["VISA", "MC", "UPI", "RUPAY"].map(m => (
                <div key={m} className="h-5 w-10 bg-white rounded flex items-center justify-center text-[9px] font-black text-black">{m}</div>
              ))}
            </div>
            <div className="flex gap-4">
              <Link to="/privacy" className="hover:text-white transition-colors">Privacy</Link>
              <Link to="/terms" className="hover:text-white transition-colors">Terms</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
