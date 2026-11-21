import React, { useState, useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { useSearchParams, Link } from "react-router-dom"
import { Filter, X, Search, SlidersHorizontal, ChevronDown, ChevronRight, Heart } from "lucide-react"
import { productApi, catalogApi } from "../../lib/api"
import { ProductCard } from "../../components/ui/ProductCard"
import { formatPrice } from "../../lib/utils"
import { SEO } from "../../components/ui/SEO"
import { useWishlist } from "../../context/WishlistContext"

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [showMobileFilters, setShowMobileFilters] = useState(false)

  // --- URL Params ---
  const search = searchParams.get("search") || ""
  const categoryParam = searchParams.get("category") || ""
  const subCategoryParam = searchParams.get("subCategory") || ""
  const brandParam = searchParams.get("brand") || ""
  const deviceModelParam = searchParams.get("deviceModel") || ""
  const minPriceParam = searchParams.get("minPrice") || ""
  const maxPriceParam = searchParams.get("maxPrice") || ""
  const page = parseInt(searchParams.get("page") || "1")

  // Local state for price range inputs (avoid re-fetching on every keypress)
  const [localMinPrice, setLocalMinPrice] = useState(minPriceParam)
  const [localMaxPrice, setLocalMaxPrice] = useState(maxPriceParam)

  // Accordion state for sidebar sections
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    category: true, subCategory: true, brand: true, deviceModel: true, price: true
  })
  const toggleSection = (key: string) => setOpenSections(s => ({ ...s, [key]: !s[key] }))

  // --- Data Fetching ---
  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: () => catalogApi.getCategories(),
    staleTime: 60 * 60 * 1000,
  })

  const { data: brandsData } = useQuery({
    queryKey: ["brands"],
    queryFn: () => catalogApi.getBrands(),
    staleTime: 60 * 60 * 1000,
  })

  const allCategories: any[] = categoriesData?.data?.data || []
  const brands: any[] = brandsData?.data?.data || []

  // Top-level categories (no parent)
  const topLevelCategories = allCategories.filter((c: any) => !c.parentCategory)

  // Find selected category object (top-level)
  const selectedCatObj = topLevelCategories.find((c: any) => c.slug === categoryParam || c._id === categoryParam)

  // Sub-categories of selected top-level category
  const subCategories = selectedCatObj
    ? allCategories.filter((c: any) => {
        const parentId = typeof c.parentCategory === "object" ? c.parentCategory?._id : c.parentCategory
        return parentId === selectedCatObj._id
      })
    : []

  // Smart filter logic:
  // Show Brand + Device Model filters ONLY for categories that have sub-types (like Phone Cover)
  // or when no category is selected (show all filters by default)
  // For simple categories like Mug, hide irrelevant brand/device model filters
  const selectedCatHasSubcategories = subCategories.length > 0
  
  // Also check if the selected category IS itself a sub-category (its parent has subCategories)
  const selectedCatIsSubCategory = selectedCatObj
    ? !!(typeof selectedCatObj.parentCategory === "object"
        ? selectedCatObj.parentCategory?._id
        : selectedCatObj.parentCategory)
    : false

  // Show advanced filters (brand, device model) if:
  // 1. No category selected (all products), OR
  // 2. The selected category HAS sub-categories (it's a cover-type parent), OR  
  // 3. The selected category IS a sub-category (Dual Case, Glass Cover etc.)
  const showAdvancedFilters = !categoryParam || selectedCatHasSubcategories || selectedCatIsSubCategory

  // Device models — only fetch when advanced filters should show
  const { data: deviceModelsData } = useQuery({
    queryKey: ["deviceModels", brandParam],
    queryFn: () => brandParam
      ? catalogApi.getDevicesByBrand(brandParam)
      : catalogApi.getDevices({ limit: 100 }),
    staleTime: 5 * 60 * 1000,
    enabled: showAdvancedFilters,
  })
  const deviceModels: any[] = deviceModelsData?.data?.data || []

  // --- Build API params ---
  const activeCategory = subCategoryParam || categoryParam
  const params: any = { page, limit: 20 }
  if (search) params.search = search
  if (activeCategory) params.category = activeCategory
  if (brandParam) params.brand = brandParam
  if (deviceModelParam) params.deviceModel = deviceModelParam
  if (minPriceParam) params.minPrice = minPriceParam
  if (maxPriceParam) params.maxPrice = maxPriceParam
  // groupByDesign: show 1 card per unique design — skip when deviceModel filter is active
  // (when user picks a phone model, show ALL designs for that model, no dedup needed)
  if (!deviceModelParam) params.groupByDesign = "true"

  const { data: productsData, isLoading } = useQuery({
    queryKey: ["products", params],
    queryFn: () => productApi.getAll(params),
    enabled: !!categoriesData,
  })

  const { isInWishlist, wishlistCount } = useWishlist()
  const isWishlistMode = searchParams.get("wishlist") === "true"

  const products: any[] = productsData?.data?.data || []
  const meta: any = productsData?.data?.meta || {}

  // Filter for wishlist mode
  const displayedProducts = isWishlistMode
    ? products.filter((p: any) => isInWishlist(p._id))
    : products

  // --- Filter Helpers ---
  const setFilter = (key: string, value: string) => {
    const p = new URLSearchParams(searchParams)
    if (value) p.set(key, value); else p.delete(key)
    // Reset dependent filters
    if (key === "category") { p.delete("subCategory"); p.delete("deviceModel") }
    if (key === "brand") { p.delete("deviceModel") }
    p.set("page", "1")
    setSearchParams(p)
  }

  const clearFilters = () => {
    setLocalMinPrice("")
    setLocalMaxPrice("")
    setSearchParams(new URLSearchParams())
  }

  const applyPriceFilter = () => {
    const p = new URLSearchParams(searchParams)
    if (localMinPrice) p.set("minPrice", localMinPrice); else p.delete("minPrice")
    if (localMaxPrice) p.set("maxPrice", localMaxPrice); else p.delete("maxPrice")
    p.set("page", "1")
    setSearchParams(p)
  }

  const hasFilters = search || categoryParam || brandParam || deviceModelParam || minPriceParam || maxPriceParam || isWishlistMode

  // Page title logic
  const pageTitle = isWishlistMode
    ? "My Saved Wishlist"
    : selectedCatObj
    ? selectedCatObj.name
    : categoryParam
    ? categoryParam.replace(/-/g, " ")
    : "All Designs"

  // Sidebar content component (shared between desktop and mobile drawer)
  const SidebarContent = () => (
    <div className="space-y-1">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-gray-100">
        <h3 className="font-black text-sm uppercase tracking-widest text-gray-900 flex items-center gap-2">
          <Filter className="h-4 w-4" /> Filters
        </h3>
        {hasFilters && (
          <button onClick={clearFilters} className="text-xs text-red-500 font-bold hover:underline flex items-center gap-1 cursor-pointer">
            <X className="h-3 w-3" /> Reset All
          </button>
        )}
      </div>

      {/* Search */}
      <div className="py-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setFilter("search", e.target.value)}
            placeholder="Search design..."
            className="w-full pl-9 pr-3 py-2 text-xs font-semibold rounded-xl border border-neutral-200 bg-neutral-50/70 focus:outline-none focus:bg-white focus:border-black transition-all"
          />
        </div>
      </div>

      {/* ── Category ── */}
      <div className="border-t border-gray-100 pt-3">
        <button
          onClick={() => toggleSection("category")}
          className="flex items-center justify-between w-full mb-2 cursor-pointer"
        >
          <h4 className="font-black text-[11px] uppercase tracking-wider text-gray-500">Category</h4>
          <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${openSections.category ? "rotate-180" : ""}`} />
        </button>
        {openSections.category && (
          <div className="space-y-1">
            <button
              onClick={() => setFilter("category", "")}
              className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                !categoryParam ? "bg-black text-white shadow-xs" : "hover:bg-neutral-100 text-neutral-700"
              }`}
            >
              All Categories
            </button>
            {topLevelCategories.map((cat: any) => (
              <button
                key={cat._id}
                onClick={() => setFilter("category", cat.slug || cat._id)}
                className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                  categoryParam === cat.slug || categoryParam === cat._id
                    ? "bg-black text-white shadow-xs"
                    : "hover:bg-neutral-100 text-neutral-700"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Sub-Category (only if a category with children is selected) ── */}
      {subCategories.length > 0 && (
        <div className="border-t border-gray-100 pt-3">
          <button
            onClick={() => toggleSection("subCategory")}
            className="flex items-center justify-between w-full mb-2 cursor-pointer"
          >
            <h4 className="font-black text-[11px] uppercase tracking-wider text-gray-500">Cover Type</h4>
            <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${openSections.subCategory ? "rotate-180" : ""}`} />
          </button>
          {openSections.subCategory && (
            <div className="space-y-1">
              <button
                onClick={() => setFilter("subCategory", "")}
                className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                  !subCategoryParam ? "bg-neutral-900 text-white shadow-xs" : "hover:bg-neutral-100 text-neutral-700"
                }`}
              >
                All {selectedCatObj?.name}
              </button>
              {subCategories.map((sub: any) => (
                <button
                  key={sub._id}
                  onClick={() => setFilter("subCategory", sub.slug || sub._id)}
                  className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
                    subCategoryParam === sub.slug || subCategoryParam === sub._id
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "hover:bg-neutral-100 text-neutral-700"
                  }`}
                >
                  <ChevronRight className="h-3 w-3 shrink-0" />
                  {sub.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Brand ── */}
      {showAdvancedFilters && (
        <div className="border-t border-gray-100 pt-3">
          <button
            onClick={() => toggleSection("brand")}
            className="flex items-center justify-between w-full mb-2 cursor-pointer"
          >
            <h4 className="font-black text-[11px] uppercase tracking-wider text-gray-500">Brand</h4>
            <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${openSections.brand ? "rotate-180" : ""}`} />
          </button>
          {openSections.brand && (
            <div className="space-y-1">
              <button
                onClick={() => setFilter("brand", "")}
                className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                  !brandParam ? "bg-black text-white shadow-xs" : "hover:bg-neutral-100 text-neutral-700"
                }`}
              >
                All Brands
              </button>
              {brands.map((b: any) => (
                <button
                  key={b._id}
                  onClick={() => setFilter("brand", b.slug || b._id)}
                  className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                    brandParam === b.slug || brandParam === b._id
                      ? "bg-black text-white shadow-xs"
                      : "hover:bg-neutral-100 text-neutral-700"
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Device Model ── */}
      {showAdvancedFilters && deviceModels.length > 0 && (
        <div className="border-t border-gray-100 pt-3">
          <button
            onClick={() => toggleSection("deviceModel")}
            className="flex items-center justify-between w-full mb-2 cursor-pointer"
          >
            <h4 className="font-black text-[11px] uppercase tracking-wider text-gray-500">
              Model {brandParam ? `(${brands.find((b: any) => b.slug === brandParam || b._id === brandParam)?.name || ""})` : ""}
            </h4>
            <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${openSections.deviceModel ? "rotate-180" : ""}`} />
          </button>
          {openSections.deviceModel && (
            <div className="space-y-1 max-h-52 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-200">
              <button
                onClick={() => setFilter("deviceModel", "")}
                className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                  !deviceModelParam ? "bg-black text-white shadow-xs" : "hover:bg-neutral-100 text-neutral-700"
                }`}
              >
                All Models
              </button>
              {deviceModels.map((dm: any) => (
                <button
                  key={dm._id}
                  onClick={() => setFilter("deviceModel", dm._id)}
                  className={`w-full text-left text-xs font-bold px-3 py-2 rounded-xl transition-all cursor-pointer ${
                    deviceModelParam === dm._id
                      ? "bg-black text-white shadow-xs"
                      : "hover:bg-neutral-100 text-neutral-700"
                  }`}
                >
                  {dm.displayName || dm.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Price Range ── */}
      <div className="border-t border-gray-100 pt-3">
        <button
          onClick={() => toggleSection("price")}
          className="flex items-center justify-between w-full mb-3 cursor-pointer"
        >
          <h4 className="font-black text-[11px] uppercase tracking-wider text-gray-500">Price Range</h4>
          <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${openSections.price ? "rotate-180" : ""}`} />
        </button>
        {openSections.price && (
          <div className="space-y-3">
            <div className="flex gap-2 items-center">
              <div className="flex-1">
                <label className="text-[10px] font-bold text-gray-400 mb-1 block">Min (₹)</label>
                <input
                  type="number"
                  value={localMinPrice}
                  onChange={(e) => setLocalMinPrice(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-neutral-200 bg-neutral-50/70 focus:outline-none focus:bg-white focus:border-black"
                />
              </div>
              <div className="text-gray-300 font-bold mt-4">—</div>
              <div className="flex-1">
                <label className="text-[10px] font-bold text-gray-400 mb-1 block">Max (₹)</label>
                <input
                  type="number"
                  value={localMaxPrice}
                  onChange={(e) => setLocalMaxPrice(e.target.value)}
                  placeholder="∞"
                  className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-neutral-200 bg-neutral-50/70 focus:outline-none focus:bg-white focus:border-black"
                />
              </div>
            </div>
            {/* Quick price pills */}
            <div className="flex flex-wrap gap-1.5">
              {[["Under ₹299", "", "299"], ["₹299–₹499", "299", "499"], ["₹500+", "500", ""]].map(([label, min, max]) => (
                <button
                  key={label}
                  onClick={() => {
                    setLocalMinPrice(min)
                    setLocalMaxPrice(max)
                    const p = new URLSearchParams(searchParams)
                    if (min) p.set("minPrice", min); else p.delete("minPrice")
                    if (max) p.set("maxPrice", max); else p.delete("maxPrice")
                    p.set("page", "1")
                    setSearchParams(p)
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                    minPriceParam === min && maxPriceParam === max
                      ? "bg-black text-white border-black"
                      : "border-gray-200 text-gray-600 hover:border-black hover:text-black"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              onClick={applyPriceFilter}
              className="w-full py-2  bg-black text-white text-xs font-black uppercase tracking-wider hover:bg-gray-800 transition-colors cursor-pointer"
            >
              Apply Price
            </button>
          </div>
        )}
      </div>
    </div>
  )

  // Dynamic SEO metadata computation
  const getProductsPageSEO = () => {
    let title = "Custom Phone Cases & Designer Merchandise"
    let description =
      "Explore Printed Soul's curated collection of custom mobile back covers, 9H toughened glass cases, dual protection armor cases, and personalized accessories."
    let keywords = ["phone covers online india", "custom phone cases", "Printed Soul", "buy mobile cover"]
    let canonical = "https://printedsoul.in/products"

    if (subCategoryParam === "dual-case") {
      title = "Dual Protection Phone Cases | 10FT Drop Armor Covers"
      description =
        "Shop heavy-duty dual protection shockproof phone covers at Printed Soul. Built with impact-absorbing TPU and tough polycarbonate back. Free shipping above ₹499."
      keywords = [
        "dual protection case",
        "shockproof phone cover",
        "heavy duty back cover",
        "drop protection case india",
        "Printed Soul",
      ]
      canonical = "https://printedsoul.in/products?category=covers&subCategory=dual-case"
    } else if (subCategoryParam === "glass-case") {
      title = "Toughened Glass Phone Cases | 9H Scratch Proof Back Covers"
      description =
        "Shop vibrant 9H tempered glass back phone covers with optical clarity, scratch resistance, and raised camera bezels. Express your style at Printed Soul India."
      keywords = [
        "toughened glass phone case",
        "9H glass mobile cover",
        "glass back cover",
        "vibrant glass case",
        "Printed Soul",
      ]
      canonical = "https://printedsoul.in/products?category=covers&subCategory=glass-case"
    } else if (subCategoryParam === "metal-case") {
      title = "Metal Armor Phone Cases | Matte Brushed Metallic Covers"
      description =
        "Discover luxury metal armor mobile cases at Printed Soul. Engineered with brushed metallic finish and rugged shock resistance for maximum durability."
      keywords = [
        "metal armor case",
        "metal back phone cover",
        "aluminum bumper case india",
        "Printed Soul",
      ]
      canonical = "https://printedsoul.in/products?category=covers&subCategory=metal-case"
    } else if (brandParam) {
      const bName = brandParam.toUpperCase()
      title = `${bName} Phone Cases & Back Covers`
      description = `Shop the best designer, glass & shockproof cases for ${bName} mobile phones at Printed Soul. Precision fit & fast delivery across India.`
      keywords = [`${brandParam} phone cover`, `${brandParam} cases`, `custom ${brandParam} covers`, "Printed Soul"]
      canonical = `https://printedsoul.in/products?category=covers&brand=${brandParam}`
    } else if (selectedCatObj) {
      title = `${selectedCatObj.name} Collection`
      description =
        selectedCatObj.description ||
        `Explore custom printed ${selectedCatObj.name.toLowerCase()} at Printed Soul. Premium quality, vibrant colors & fast shipping.`
      keywords = [selectedCatObj.name, `${selectedCatObj.name} online`, "Printed Soul"]
      canonical = `https://printedsoul.in/products?category=${selectedCatObj.slug || categoryParam}`
    }

    const structuredData = [
      {
        "@type": "CollectionPage",
        "name": title,
        "description": description,
        "url": canonical,
        "mainEntity": {
          "@type": "ItemList",
          "itemListElement": products.slice(0, 12).map((p: any, idx: number) => ({
            "@type": "ListItem",
            "position": idx + 1,
            "url": `https://printedsoul.in/products/${p.slug || p._id}`,
            "name": p.name,
          })),
        },
      },
    ]

    const breadcrumbs = [
      { name: "Home", url: "/" },
      { name: "Products", url: "/products" },
      ...(brandParam ? [{ name: `${brandParam.toUpperCase()} Covers`, url: `/products?category=covers&brand=${brandParam}` }] : selectedCatObj ? [{ name: selectedCatObj.name, url: `/products?category=${selectedCatObj.slug}` }] : [])
    ]

    return { title, description, keywords, canonical, structuredData, breadcrumbs }
  }

  const seoData = getProductsPageSEO()

  return (
    <div className="bg-[#F4EFEA] min-h-screen text-gray-900 antialiased selection:bg-black selection:text-white">
      <SEO
        title={seoData.title}
        description={seoData.description}
        keywords={seoData.keywords}
        canonicalUrl={seoData.canonical}
        breadcrumbs={seoData.breadcrumbs}
        structuredData={seoData.structuredData}
      />

      {/* Page Header */}
      <div className="bg-white/80 border-b border-black/[0.05] backdrop-blur-md">
        <div className="max-w-[1700px] mx-auto px-3 md:px-6 py-5 md:py-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <nav className="flex items-center gap-1.5 text-[11px] text-neutral-400 font-semibold mb-1">
                <Link to="/" className="hover:text-black">Home</Link>
                <ChevronRight className="h-3 w-3" />
                <Link to="/products" className="hover:text-black">All Products</Link>
                {selectedCatObj && (
                  <>
                    <ChevronRight className="h-3 w-3" />
                    <span className="text-black">{selectedCatObj.name}</span>
                  </>
                )}
              </nav>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight text-neutral-900 capitalize font-display">
                {pageTitle}
              </h1>
              {selectedCatObj?.description && (
                <p className="text-neutral-500 text-xs mt-1 max-w-lg">{selectedCatObj.description}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {meta.total && (
                <span className="text-xs font-semibold text-neutral-600 bg-white border border-black/[0.08] px-3.5 py-1.5 rounded-full shadow-xs">
                  <strong className="text-black font-bold">{meta.total}</strong> designs
                </span>
              )}
              <button
                onClick={() => setShowMobileFilters(true)}
                className="md:hidden flex items-center gap-1.5 px-4 py-2 border border-black/[0.08] bg-white rounded-full text-xs font-bold shadow-xs cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Filters Drawer Overlay */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowMobileFilters(false)} />
          <div className="relative ml-auto w-[85vw] max-w-sm bg-white h-full overflow-y-auto p-5 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <span className="font-black text-sm">Filters</span>
              <button onClick={() => setShowMobileFilters(false)} className="p-2 rounded-full hover:bg-gray-100 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="max-w-[1700px] mx-auto px-3 md:px-6 py-4">
        <div className="flex gap-4">

          {/* Desktop Sidebar — Sticky */}
          <aside className="hidden md:block w-56 shrink-0">
            <div className="sticky top-20 bg-white p-5 rounded-3xl border border-black/[0.05] shadow-sm max-h-[calc(100vh-6rem)] overflow-y-auto">
              <SidebarContent />
            </div>
          </aside>

          {/* Products Grid */}
          <div className="flex-1 min-w-0">

            {/* Active filters chips */}
            {hasFilters && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {categoryParam && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-neutral-900 text-white text-[11px] font-bold rounded-full shadow-xs">
                    {selectedCatObj?.name || categoryParam}
                    <button onClick={() => setFilter("category", "")} className="hover:text-gray-300 cursor-pointer"><X className="h-3 w-3" /></button>
                  </span>
                )}
                {subCategoryParam && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-violet-600 text-white text-[11px] font-bold rounded-full shadow-xs">
                    {allCategories.find((c: any) => c.slug === subCategoryParam || c._id === subCategoryParam)?.name || subCategoryParam}
                    <button onClick={() => setFilter("subCategory", "")} className="hover:text-violet-200 cursor-pointer"><X className="h-3 w-3" /></button>
                  </span>
                )}
                {brandParam && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-neutral-900 text-white text-[11px] font-bold rounded-full shadow-xs">
                    {brands.find((b: any) => b.slug === brandParam || b._id === brandParam)?.name || brandParam}
                    <button onClick={() => setFilter("brand", "")} className="hover:text-gray-300 cursor-pointer"><X className="h-3 w-3" /></button>
                  </span>
                )}
                {deviceModelParam && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-neutral-900 text-white text-[11px] font-bold rounded-full shadow-xs">
                    {deviceModels.find((d: any) => d._id === deviceModelParam)?.displayName || "Model"}
                    <button onClick={() => setFilter("deviceModel", "")} className="hover:text-gray-300 cursor-pointer"><X className="h-3 w-3" /></button>
                  </span>
                )}
                {(minPriceParam || maxPriceParam) && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 text-white text-[11px] font-bold rounded-full shadow-xs">
                    {minPriceParam ? `₹${minPriceParam}` : "Any"} — {maxPriceParam ? `₹${maxPriceParam}` : "Any"}
                    <button onClick={() => { setLocalMinPrice(""); setLocalMaxPrice(""); const p = new URLSearchParams(searchParams); p.delete("minPrice"); p.delete("maxPrice"); setSearchParams(p) }} className="hover:text-emerald-200 cursor-pointer"><X className="h-3 w-3" /></button>
                  </span>
                )}
              </div>
            )}

            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-2.5 md:gap-2.5">
                {[...Array(10)].map((_, i) => (
                  <div key={i} className="aspect-[3/4] bg-neutral-200/50 animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : isWishlistMode && displayedProducts.length === 0 ? (
              <div className="text-center py-20 px-6 bg-white rounded-3xl border border-black/[0.06] shadow-sm max-w-lg mx-auto">
                <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center mx-auto mb-4">
                  <Heart className="h-8 w-8 fill-rose-500 text-rose-500" />
                </div>
                <h3 className="text-xl font-bold text-neutral-900 mb-2">Your Wishlist is Empty</h3>
                <p className="text-neutral-500 text-xs max-w-sm mx-auto mb-6">Explore our curated collections and tap the heart icon on any design to save your favorites!</p>
                <Link to="/products" className="inline-flex items-center gap-2 px-6 py-3 bg-neutral-900 text-white rounded-full font-bold text-xs uppercase tracking-wider hover:bg-black transition-colors shadow-sm cursor-pointer">
                  Explore Designs
                </Link>
              </div>
            ) : displayedProducts.length === 0 ? (
              <div className="text-center py-20 px-6 bg-white rounded-3xl border border-black/[0.06] shadow-sm max-w-lg mx-auto">
                <div className="text-4xl mb-3">✨</div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">No Designs Found</h3>
                <p className="text-gray-500 text-sm mb-6">Try resetting your filters or search term.</p>
                <button onClick={clearFilters} className="px-6 py-2.5 bg-black text-white font-bold text-xs uppercase tracking-widest rounded-full hover:bg-gray-800 transition-colors cursor-pointer shadow-sm">
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-2.5 md:gap-2.5">
                  {displayedProducts.map((product: any) => (
                    <ProductCard key={product._id} product={product} />
                  ))}
                </div>

                {/* Pagination */}
                {!isWishlistMode && meta.total > 20 && (
                  <div className="flex justify-center gap-2 mt-8 mb-4">
                    {page > 1 && (
                      <button
                        onClick={() => setFilter("page", String(page - 1))}
                        className="px-4 py-2 border border-black/[0.08] bg-white text-gray-900 font-bold text-xs rounded-full hover:border-black transition-all cursor-pointer shadow-xs"
                      >
                        ← Prev
                      </button>
                    )}
                    <span className="px-4 py-2 text-xs font-semibold text-gray-500 flex items-center">
                      {page} / {Math.ceil(meta.total / 20)}
                    </span>
                    {page * 20 < meta.total && (
                      <button
                        onClick={() => setFilter("page", String(page + 1))}
                        className="px-4 py-2 border border-black/[0.08] bg-white text-gray-900 font-bold text-xs rounded-full hover:border-black transition-all cursor-pointer shadow-xs"
                      >
                        Next →
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

        </div>
      </div>
    </div>
  )
}
