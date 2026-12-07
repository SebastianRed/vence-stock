
export type ReviewDay = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface Product {
  id: number
  name: string
  brand: string | null
  presentation: string | null
  barcode: string | null
  isActive: boolean
  reviewDays: ReviewDay[]
  createdAt: string
  updatedAt: string
}

export interface ProductInput {
  name: string
  brand?: string | null
  presentation?: string | null
  barcode?: string | null
}

export interface CreateProductInput extends ProductInput {
  reviewDays?: ReviewDay[]
}