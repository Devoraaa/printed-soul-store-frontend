import React, { useState, useMemo, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import {
  Upload, Smartphone, Layers, Coffee, Sparkles, Loader2,
  CheckCircle2, ShoppingBag, AlertCircle, Image as ImageIcon, RefreshCw, Trash2
} from "lucide-react"
import { customApi } from "../../lib/api"
import { formatPrice, getImageUrl } from "../../lib/utils"
import { useCart } from "../../context/CartContext"
import { useAuth } from "../../context/AuthContext"
import { SEO } from "../../components/ui/SEO"

type Mode = "phone-cover" | "2d-product" | "upload-only"

const CASE_TYPES = [
  { id: "dual-case", label: "Dual Case" },
  { id: "metal-case", label: "Metal Case" },
  { id: "glass-case", label: "Glass Case" },
  // { id: "hard-case", label: "Hard Case" },
  // { id: "soft-case", label: "Soft Case" },
]

function isGlassCaseSupportedDevice(device: any): boolean {
  if (!device) return true
  const brandName = String(device.brand?.name || device.brand?.slug || "").toLowerCase()
  const modelName = String(device.displayName || device.name || "").toLowerCase()

  const isAppleIphone = brandName.includes("apple") || modelName.includes("iphone")
  const isSamsungSUltra =
    (brandName.includes("samsung") || modelName.includes("samsung") || modelName.includes("galaxy")) &&
    /\bs\s*\d*\s*ultra\b/i.test(modelName)

  return isAppleIphone || isSamsungSUltra
}

function getAvailableCaseTypes(device: any) {
  if (!device) return CASE_TYPES

  const templates: any[] = Array.isArray(device.templates) ? device.templates : []

  const filtered = CASE_TYPES.filter((ct) => {
    if (ct.id === "glass-case" && !isGlassCaseSupportedDevice(device)) {
      return false
    }
    if (templates.length > 0) {
      const targetKey = ct.id === "dual-case" ? "dual" : ct.id.split("-")[0]
      return templates.some(
        (t) =>
          t.id?.toLowerCase().includes(targetKey) ||
          t.name?.toLowerCase().includes(targetKey)
      )
    }
    return true
  })

  return filtered.length > 0 ? filtered : CASE_TYPES.filter((ct) => ct.id !== "glass-case" || isGlassCaseSupportedDevice(device))
}

export function CustomDesignPage() {
  const navigate = useNavigate()
  const { addCustomToCart, isLoading: cartLoading } = useCart()
  const { isAuthenticated, openAuthModal } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [mode, setMode] = useState<Mode>("phone-cover")
  const [selectedBrandId, setSelectedBrandId] = useState("")
  const [selectedDeviceId, setSelectedDeviceId] = useState("")
  const [selectedCaseType, setSelectedCaseType] = useState("glass-case")
  const [selectedTargetId, setSelectedTargetId] = useState("")
  const [selectedSubTemplateId, setSelectedSubTemplateId] = useState("")
  const [quantity, setQuantity] = useState(1)

  const [uploadedFile, setUploadedFile] = useState<{
    tempFilename: string
    tempUrl: string
    originalName: string
    mimeType: string
    size: number
  } | null>(null)
  const [previewData, setPreviewData] = useState<{ previewFilename: string; previewUrl: string } | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [addedSuccess, setAddedSuccess] = useState(false)

  const { data: optionsData, isLoading: loadingOptions } = useQuery({
    queryKey: ["custom-design-options"],
    queryFn: () => customApi.getOptions(),
  })

  const categories = optionsData?.data?.data?.categories || []
  const brands = optionsData?.data?.data?.brands || []
  const devices = optionsData?.data?.data?.devices || []
  const productTemplates = optionsData?.data?.data?.productTemplates || []

  // Only show brands that actually have phone models configured
  const phoneBrands = useMemo(() => {
    const brandIdsWithDevices = new Set(
      devices.map((d: any) => String(d.brand?._id || d.brand))
    )
    return brands.filter((b: any) => brandIdsWithDevices.has(String(b._id)))
  }, [brands, devices])

  const brandDevices = useMemo(() => {
    if (!selectedBrandId) return devices
    return devices.filter((d: any) => String(d.brand?._id || d.brand) === selectedBrandId)
  }, [devices, selectedBrandId])

  // 2D Preview items: Mousepads, Frames, Coasters, Tote Bags, etc. that have templates[]
  const twoDItems = useMemo(
    () =>
      productTemplates
        .filter((pt: any) => {
          const catName = pt.category?.name || pt.name || ""
          const isUploadOnlyCat = /mug|toddler|todler|tumbler/i.test(catName)
          return !isUploadOnlyCat && pt.templates && pt.templates.length > 0
        })
        .map((pt: any) => ({
          _id: pt._id,
          source: "template" as const,
          label: pt.displayName || pt.name,
          categoryName: pt.category?.name || pt.displayName || pt.name,
          basePrice: pt.basePrice ?? null,
          templates: pt.templates || [],
        })),
    [productTemplates]
  )

  // Upload-Only items: Mugs, Tumblers/Toddlers (from templates OR directly from categories)
  const uploadOnlyItems = useMemo(() => {
    const fromTemplates = productTemplates
      .filter((pt: any) => {
        const catName = pt.category?.name || pt.name || ""
        const isUploadOnlyCat = /mug|toddler|todler|tumbler/i.test(catName)
        return isUploadOnlyCat
      })
      .map((pt: any) => ({
        _id: pt._id,
        source: "template" as const,
        label: pt.displayName || pt.name,
        categoryName: pt.category?.name || pt.displayName || pt.name,
        categoryId: String(pt.category?._id || pt.category || ""),
        basePrice: pt.basePrice ?? null,
      }))

    const coveredCatIds = new Set(fromTemplates.map((t: any) => t.categoryId))
    const fromCategories = categories
      .filter((c: any) => /mug|toddler|todler|tumbler/i.test(c.name || c.slug || ""))
      .filter((c: any) => !coveredCatIds.has(String(c._id)))
      .map((c: any) => ({
        _id: c._id,
        source: "category" as const,
        label: c.name,
        categoryName: c.name,
        categoryId: String(c._id),
        basePrice: c.basePrice ?? c.price ?? null,
      }))

    return [...fromCategories, ...fromTemplates]
  }, [productTemplates, categories])

  const activeDevice = devices.find((d: any) => d._id === selectedDeviceId)
  const availableCaseTypes = useMemo(() => getAvailableCaseTypes(activeDevice), [activeDevice])
  const active2DItem = twoDItems.find((item: any) => item._id === selectedTargetId)
  const activeUploadOnlyItem = uploadOnlyItems.find((item: any) => item._id === selectedTargetId)

  const activePrice =
    mode === "phone-cover"
      ? activeDevice?.basePrice
      : mode === "2d-product"
      ? active2DItem?.basePrice
      : activeUploadOnlyItem?.basePrice

  const hasPrice = typeof activePrice === "number"
  const totalPrice = hasPrice ? activePrice * quantity : 0

  const generatePreviewIfNeeded = async (
    tempFilename: string,
    nextMode: Mode,
    targetId: string,
    caseType: string,
    templateId?: string
  ) => {
    if (!tempFilename || !targetId || nextMode === "upload-only") {
      setPreviewData(null)
      return
    }
    const targetTemplates =
      nextMode === "phone-cover"
        ? devices.find((d: any) => d._id === targetId)?.templates
        : twoDItems.find((item: any) => item._id === targetId)?.templates
    if (!Array.isArray(targetTemplates) || targetTemplates.length === 0) {
      setPreviewData(null)
      return
    }
    setIsGeneratingPreview(true)
    setErrorMsg(null)
    try {
      const res = await customApi.generatePreview({
        tempFilename,
        type: nextMode,
        targetId,
        caseType: nextMode === "phone-cover" ? caseType : undefined,
        templateId: templateId || undefined,
      })
      setPreviewData(res.data?.data || null)
    } catch (err: any) {
      setPreviewData(null)
      setErrorMsg(err.response?.data?.message || "Could not generate preview for this template")
    } finally {
      setIsGeneratingPreview(false)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const prevTemp = uploadedFile?.tempFilename
    const prevPreview = previewData?.previewFilename

    setErrorMsg(null)
    setIsUploading(true)
    try {
      const res = await customApi.uploadImage(file)
      const data = res.data?.data
      setUploadedFile(data)

      if (prevTemp || prevPreview) {
        customApi.discardTempFiles({ tempFilename: prevTemp, previewFilename: prevPreview }).catch(() => {})
      }

      const targetId = mode === "phone-cover" ? selectedDeviceId : selectedTargetId
      if (targetId && mode !== "upload-only") {
        await generatePreviewIfNeeded(data.tempFilename, mode, targetId, selectedCaseType, selectedSubTemplateId)
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Image upload failed")
    } finally {
      setIsUploading(false)
    }
  }

  const handleDiscardDesign = () => {
    if (uploadedFile || previewData) {
      customApi
        .discardTempFiles({
          tempFilename: uploadedFile?.tempFilename,
          previewFilename: previewData?.previewFilename,
        })
        .catch(() => {})
    }
    setUploadedFile(null)
    setPreviewData(null)
    setErrorMsg(null)
    setAddedSuccess(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleModeSwitch = (nextMode: Mode) => {
    if (previewData?.previewFilename) {
      customApi.discardTempFiles({ previewFilename: previewData.previewFilename }).catch(() => {})
    }
    setMode(nextMode)
    setPreviewData(null)
    setErrorMsg(null)
    setSelectedTargetId("")
    setSelectedSubTemplateId("")
    setSelectedDeviceId("")
  }

  const handleDeviceChange = (deviceId: string) => {
    setSelectedDeviceId(deviceId)
    const nextDevice = devices.find((d: any) => d._id === deviceId)
    const nextAvailable = getAvailableCaseTypes(nextDevice)
    const nextCaseType = nextAvailable.some((ct) => ct.id === selectedCaseType)
      ? selectedCaseType
      : nextAvailable[0]?.id || "dual-case"

    if (nextCaseType !== selectedCaseType) {
      setSelectedCaseType(nextCaseType)
    }

    if (uploadedFile && deviceId) {
      generatePreviewIfNeeded(uploadedFile.tempFilename, "phone-cover", deviceId, nextCaseType)
    }
  }

  const handleCaseTypeChange = (caseType: string) => {
    setSelectedCaseType(caseType)
    if (uploadedFile && selectedDeviceId) {
      generatePreviewIfNeeded(uploadedFile.tempFilename, "phone-cover", selectedDeviceId, caseType)
    }
  }

  const handleTargetChange = (targetId: string) => {
    setSelectedTargetId(targetId)
    const found = twoDItems.find((item: any) => item._id === targetId)
    const firstTplId = found?.templates?.[0]?.id || ""
    setSelectedSubTemplateId(firstTplId)

    if (uploadedFile && targetId && mode === "2d-product") {
      generatePreviewIfNeeded(uploadedFile.tempFilename, "2d-product", targetId, "", firstTplId)
    }
  }

  const handleSubTemplateChange = (tplId: string) => {
    setSelectedSubTemplateId(tplId)
    if (uploadedFile && selectedTargetId && mode === "2d-product") {
      generatePreviewIfNeeded(uploadedFile.tempFilename, "2d-product", selectedTargetId, "", tplId)
    }
  }

  const handleAddToCart = async () => {
    setErrorMsg(null)
    if (!uploadedFile) {
      setErrorMsg("Please upload your custom design image first.")
      return
    }
    const targetId = mode === "phone-cover" ? selectedDeviceId : selectedTargetId
    if (!targetId) {
      setErrorMsg(mode === "phone-cover" ? "Please select your phone model." : "Please select a product.")
      return
    }
    if (!hasPrice) {
      setErrorMsg("Price not available for this product. Please choose another.")
      return
    }
    if (!isAuthenticated) {
      openAuthModal()
      return
    }

    const activeItem = mode === "2d-product" ? active2DItem : activeUploadOnlyItem

    const customPayload = {
      tempFilename: uploadedFile.tempFilename,
      originalName: uploadedFile.originalName,
      mimeType: uploadedFile.mimeType,
      size: uploadedFile.size,
      previewFilename: previewData?.previewFilename,
      previewUrl: previewData?.previewUrl,
      productType: mode,
      categoryName: mode === "phone-cover" ? "Phone Cover" : activeItem?.categoryName || "Custom Product",
      targetId,
      targetName: mode === "phone-cover" ? activeDevice?.displayName : activeItem?.label,
      caseType: mode === "phone-cover" ? selectedCaseType : undefined,
    }

    try {
      await addCustomToCart(customPayload, quantity)
      setAddedSuccess(true)
      setTimeout(() => setAddedSuccess(false), 2500)
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || "Failed to add custom item to cart")
    }
  }

  const displayedPreview =
    mode === "upload-only"
      ? uploadedFile
        ? getImageUrl(uploadedFile.tempUrl)
        : null
      : previewData
      ? getImageUrl(previewData.previewUrl)
      : uploadedFile
      ? getImageUrl(uploadedFile.tempUrl)
      : null

  const activeList = mode === "2d-product" ? twoDItems : uploadOnlyItems

  return (
    <div className="bg-[#F4EFEA] min-h-screen py-10 px-4 md:px-8 text-neutral-900">
      <SEO title="Create Your Custom Design | Printed Soul" />

      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest px-3.5 py-1 rounded-full bg-white border border-black/[0.06] mb-3">
            <Sparkles className="h-3.5 w-3.5" /> Custom Print Studio
          </span>
          <h1 className="text-3xl md:text-5xl font-display font-black tracking-tight">
            Design Your Own Product
          </h1>
          <p className="text-sm text-neutral-600 mt-2">
            Upload your artwork in full original quality. Preview covers, mousepads &amp; frames instantly before ordering.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => handleModeSwitch("phone-cover")}
            className={`px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
              mode === "phone-cover" ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-700 border-black/[0.08]"
            }`}
          >
            <Smartphone className="h-4 w-4" /> Phone Covers (Live Preview)
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch("2d-product")}
            className={`px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
              mode === "2d-product" ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-700 border-black/[0.08]"
            }`}
          >
            <Layers className="h-4 w-4" /> Mousepads &amp; Frames (2D Preview)
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch("upload-only")}
            className={`px-5 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 border transition-all cursor-pointer ${
              mode === "upload-only" ? "bg-neutral-900 text-white border-neutral-900" : "bg-white text-neutral-700 border-black/[0.08]"
            }`}
          >
            <Coffee className="h-4 w-4" /> Mugs &amp; Tumblers (Direct Upload)
          </button>
        </div>

        {/* Main Workspace */}
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Left: Live Preview Box */}
          <div className="bg-white rounded-3xl border border-black/[0.06] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-neutral-800">
                  {mode === "upload-only"
                    ? "Your Uploaded Design"
                    : previewData
                    ? "Live Product Preview"
                    : "Uploaded Image (Select Model for Mockup)"}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                {uploadedFile &&
                  mode !== "upload-only" &&
                  ((mode === "phone-cover" && activeDevice?.templates?.length > 0) ||
                    (mode === "2d-product" && active2DItem?.templates?.length > 0)) && (
                  <button
                    type="button"
                    onClick={() =>
                      generatePreviewIfNeeded(
                        uploadedFile.tempFilename,
                        mode,
                        mode === "phone-cover" ? selectedDeviceId : selectedTargetId,
                        selectedCaseType,
                        selectedSubTemplateId
                      )
                    }
                    className="text-xs font-bold text-neutral-600 hover:text-black flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh Preview
                  </button>
                )}
                {(uploadedFile || previewData) && (
                  <button
                    type="button"
                    onClick={handleDiscardDesign}
                    className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Discard
                  </button>
                )}
              </div>
            </div>

            <div className="aspect-[4/5] rounded-2xl bg-[#F8F5F0] border border-black/[0.05] flex items-center justify-center overflow-hidden relative">
              {(isUploading || isGeneratingPreview) && (
                <div className="absolute inset-0 bg-white/80 backdrop-blur-xs z-10 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="h-8 w-8 animate-spin text-neutral-900" />
                  <p className="text-xs font-bold text-neutral-700">
                    {isUploading ? "Uploading full-resolution image..." : "Generating live preview..."}
                  </p>
                </div>
              )}

              {displayedPreview ? (
                <img src={displayedPreview} alt="Custom preview" className="w-full h-full object-contain p-4" />
              ) : (
                <div className="text-center p-8 text-neutral-400 space-y-2">
                  <ImageIcon className="h-14 w-14 mx-auto opacity-40" />
                  <p className="text-sm font-bold text-neutral-600">No design uploaded yet</p>
                  <p className="text-xs">Select your product &amp; upload an image on the right</p>
                </div>
              )}
            </div>

            {uploadedFile && (
              <p className="text-[11px] text-emerald-700 font-semibold mt-3 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Original file preserved ({uploadedFile.originalName} · {(uploadedFile.size / (1024 * 1024)).toFixed(2)} MB)
              </p>
            )}
          </div>

          {/* Right: Configuration & Upload Controls */}
          <div className="bg-white rounded-3xl border border-black/[0.06] p-6 sm:p-8 shadow-sm space-y-6">
            {loadingOptions ? (
              <div className="py-12 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : (
              <>
                {mode === "phone-cover" ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                        1. Select Brand
                      </label>
                      <select
                        value={selectedBrandId}
                        onChange={(e) => { setSelectedBrandId(e.target.value); setSelectedDeviceId(""); setPreviewData(null) }}
                        className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-neutral-50 text-sm font-semibold"
                      >
                        <option value="">All Brands</option>
                        {phoneBrands.map((b: any) => (
                          <option key={b._id} value={b._id}>{b.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                        2. Select Phone Model
                      </label>
                      <select
                        value={selectedDeviceId}
                        onChange={(e) => handleDeviceChange(e.target.value)}
                        className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-neutral-50 text-sm font-semibold"
                      >
                        <option value="">Choose Phone Model...</option>
                        {brandDevices.map((d: any) => (
                          <option key={d._id} value={d._id}>
                            {d.displayName}{d.basePrice != null ? ` — ${formatPrice(d.basePrice)}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                        3. Select Case Type
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {availableCaseTypes.map((ct) => (
                          <button
                            key={ct.id}
                            type="button"
                            onClick={() => handleCaseTypeChange(ct.id)}
                            className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              selectedCaseType === ct.id
                                ? "bg-neutral-900 text-white border-neutral-900"
                                : "bg-white text-neutral-800 border-neutral-200 hover:border-black"
                            }`}
                          >
                            {ct.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                        1. Select Product ({mode === "2d-product" ? "Mousepads, Frames, Coasters, Tote Bags" : "Mugs, Tumblers & More"})
                      </label>
                      <select
                        value={selectedTargetId}
                        onChange={(e) => handleTargetChange(e.target.value)}
                        className="w-full h-11 px-4 rounded-xl border border-neutral-200 bg-neutral-50 text-sm font-semibold"
                      >
                        <option value="">Choose Product...</option>
                        {activeList.map((pt: any) => (
                          <option key={pt._id} value={pt._id}>
                            {pt.label}{pt.basePrice != null ? ` — ${formatPrice(pt.basePrice)}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    {mode === "2d-product" && active2DItem && active2DItem.templates.length > 1 && (
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                          Preview Angle / Style
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {active2DItem.templates.map((t: any, idx: number) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => handleSubTemplateChange(t.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                                (selectedSubTemplateId || active2DItem.templates[0]?.id) === t.id
                                  ? "bg-neutral-900 text-white border-neutral-900"
                                  : "bg-white text-neutral-700 border-neutral-200 hover:border-black"
                              }`}
                            >
                              {t.name || `View ${idx + 1}`}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Upload Box */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 mb-1.5">
                    {mode === "phone-cover" ? "4." : "2."} Upload Your Image (Full Quality, Max 30MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="w-full py-6 border-2 border-dashed border-neutral-300 rounded-2xl hover:border-black hover:bg-neutral-50 transition-all flex flex-col items-center gap-2 cursor-pointer"
                  >
                    <Upload className="h-6 w-6 text-neutral-700" />
                    <span className="text-sm font-bold text-neutral-900">
                      {uploadedFile ? "Change Uploaded Image" : "Click to Upload Your Design"}
                    </span>
                    <span className="text-[11px] text-neutral-500">PNG, JPG, WebP · No compression applied</span>
                  </button>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Price + Quantity + CTA */}
                <div className="pt-4 border-t border-black/[0.06] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs text-neutral-500 font-semibold block">Price</span>
                      <span className="text-2xl font-black text-neutral-900">
                        {hasPrice ? formatPrice(totalPrice) : "—"}
                      </span>
                      {hasPrice && quantity > 1 && (
                        <span className="text-[11px] text-neutral-500 font-semibold block">
                           {formatPrice(activePrice)} × {quantity}
                        </span> )}
                    </div>
                    <div className="flex items-center gap-2 border border-neutral-200 rounded-full px-2 py-1">
                      <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="w-7 h-7 font-bold cursor-pointer">-</button>
                      <span className="w-6 text-center text-sm font-bold">{quantity}</span>
                      <button type="button" onClick={() => setQuantity((q) => q + 1)} className="w-7 h-7 font-bold cursor-pointer">+</button>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      disabled={cartLoading || isUploading}
                      className="flex-1 py-4 rounded-full bg-neutral-900 hover:bg-black text-white font-bold text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {addedSuccess ? (
                        <><CheckCircle2 className="h-4 w-4" /> Added to Bag!</>
                      ) : (
                        <><ShoppingBag className="h-4 w-4" /> Add Custom Design to Cart</>
                      )}
                    </button>
                    {addedSuccess && (
                      <button
                        type="button"
                        onClick={() => navigate("/checkout")}
                        className="px-6 py-4 rounded-full border border-neutral-900 font-bold text-xs uppercase tracking-widest hover:bg-neutral-100 cursor-pointer"
                      >
                        Checkout →
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
