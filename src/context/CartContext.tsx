import React, { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { cartApi } from "../lib/api"
import { useAuth } from "./AuthContext"

export interface CartItem {
  _id?: string
  product?: { _id: string; name: string; price: number; images: any[]; slug: string; stock: number; category?: any }
  isCustom?: boolean
  name?: string
  customDesign?: {
    tempFilename: string
    originalName: string
    mimeType: string
    size: number
    previewFilename?: string
    previewUrl?: string
    productType: "phone-cover" | "2d-product" | "upload-only"
    categoryName?: string
    targetId?: string
    targetName?: string
    caseType?: string
  }
  quantity: number
  price: number
}

interface CartContextType {
  items: CartItem[]
  totalAmount: number
  totalItems: number
  isLoading: boolean
  addToCart: (productId: string, quantity?: number) => Promise<void>
  addCustomToCart: (customDesign: any, quantity?: number) => Promise<void>
  updateQuantity: (itemIdOrProductId: string, quantity: number) => Promise<void>
  removeFromCart: (itemIdOrProductId: string) => Promise<void>
  clearCart: () => Promise<void>
  refreshCart: () => Promise<void>
}

const CartContext = createContext<CartContextType | undefined>(undefined)

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated } = useAuth()
  const [items, setItems] = useState<CartItem[]>([])
  const [totalAmount, setTotalAmount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)

  const refreshCart = async () => {
    if (!isAuthenticated) { setItems([]); return }
    try {
      const { data } = await cartApi.get()
      setItems(data.data?.items || [])
      setTotalAmount(data.data?.totalAmount || 0)
    } catch { setItems([]) }
  }

  useEffect(() => { refreshCart() }, [isAuthenticated])

  const addToCart = async (productId: string, quantity = 1) => {
    setIsLoading(true)
    try {
      await cartApi.add(productId, quantity)
      await refreshCart()
    } finally {
      setIsLoading(false)
    }
  }

  const addCustomToCart = async (customDesign: any, quantity = 1) => {
    setIsLoading(true)
    try {
      await cartApi.addCustom(customDesign, quantity)
      await refreshCart()
    } finally {
      setIsLoading(false)
    }
  }

  const updateQuantity = async (itemIdOrProductId: string, quantity: number) => {
    setIsLoading(true)
    try {
      await cartApi.update(itemIdOrProductId, quantity)
      await refreshCart()
    } finally {
      setIsLoading(false)
    }
  }

  const removeFromCart = async (itemIdOrProductId: string) => {
    setIsLoading(true)
    try {
      await cartApi.remove(itemIdOrProductId)
      await refreshCart()
    } finally {
      setIsLoading(false)
    }
  }

  const clearCart = async () => {
    setIsLoading(true)
    try {
      await cartApi.clear()
      setItems([])
      setTotalAmount(0)
    } finally {
      setIsLoading(false)
    }
  }

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)

  return (
    <CartContext.Provider
      value={{ items, totalAmount, totalItems, isLoading, addToCart, addCustomToCart, updateQuantity, removeFromCart, clearCart, refreshCart }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error("useCart must be used within CartProvider")
  return ctx
}
