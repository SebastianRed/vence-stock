
import { getDatabase } from '../database/database'
import type {
  CreateProductInput,
  Product,
  ProductInput,
  ReviewDay,
} from '../models/product'

interface ProductRow {
  id: number
  name: string
  brand: string | null
  presentation: string | null
  barcode: string | null
  is_active: number
  day_of_week: number | null
  created_at: string
  updated_at: string
}

function normalizeRequiredText(value: string): string {
  const normalized = value.trim()

  if (!normalized) {
    throw new Error('El nombre del producto es obligatorio.')
  }

  return normalized
}

function normalizeOptionalText(
  value: string | null | undefined,
): string | null {
  return value?.trim() || null
}

function validateReviewDays(days: ReviewDay[]): void {
  const validDays = [1, 2, 3, 4, 5, 6, 7]

  if (
    days.some(
      (day) =>
        !Number.isInteger(day) ||
        !validDays.includes(day),
    )
  ) {
    throw new Error('Los días de revisión no son válidos.')
  }

  if (new Set(days).size !== days.length) {
    throw new Error('No se pueden repetir los días de revisión.')
  }
}

function validateId(id: number): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('El identificador del producto no es válido.')
  }
}

function mapProductRows(rows: ProductRow[]): Product[] {
  const products = new Map<number, Product>()

  for (const row of rows) {
    let product = products.get(row.id)

    if (!product) {
      product = {
        id: row.id,
        name: row.name,
        brand: row.brand,
        presentation: row.presentation,
        barcode: row.barcode,
        isActive: row.is_active === 1,
        reviewDays: [],
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }

      products.set(row.id, product)
    }

    if (row.day_of_week !== null) {
      product.reviewDays.push(row.day_of_week as ReviewDay)
    }
  }

  return Array.from(products.values())
}

async function getProductRows(
  productId?: number,
  includeInactive = false,
): Promise<Product[]> {
  const db = await getDatabase()

  let sql = `
    SELECT
      p.id,
      p.name,
      p.brand,
      p.presentation,
      p.barcode,
      p.is_active,
      p.created_at,
      p.updated_at,
      d.day_of_week
    FROM products p
    LEFT JOIN product_review_days d
      ON d.product_id = p.id
    WHERE 1 = 1
  `

  const values: (number | string)[] = []

  if (productId !== undefined) {
    sql += ' AND p.id = ?'
    values.push(productId)
  }

  if (!includeInactive) {
    sql += ' AND p.is_active = 1'
  }

  sql += `
    ORDER BY
      p.name COLLATE NOCASE,
      d.day_of_week;
  `

  const result = await db.query(sql, values)
  const rows = (result.values ?? []) as ProductRow[]

  return mapProductRows(rows)
}

export async function getProducts(
  includeInactive = false,
): Promise<Product[]> {
  return getProductRows(undefined, includeInactive)
}

export async function getProductById(
  id: number,
): Promise<Product | null> {
  validateId(id)

  const products = await getProductRows(id, true)

  return products[0] ?? null
}

export async function createProduct(
  input: CreateProductInput,
): Promise<Product> {
  const db = await getDatabase()

  const name = normalizeRequiredText(input.name)
  const brand = normalizeOptionalText(input.brand)
  const presentation = normalizeOptionalText(input.presentation)
  const barcode = normalizeOptionalText(input.barcode)
  const reviewDays = input.reviewDays ?? []

  validateReviewDays(reviewDays)

  const now = new Date().toISOString()

  await db.beginTransaction()

  try {
    await db.run(
      `
        INSERT INTO products (
          name,
          brand,
          presentation,
          barcode,
          created_at,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?);
      `,
      [name, brand, presentation, barcode, now, now],
    )

    const idResult = await db.query(
      'SELECT last_insert_rowid() AS id;',
    )

    const id = Number(idResult.values?.[0]?.id)

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error('No fue posible obtener el ID del producto.')
    }

    for (const day of reviewDays) {
      await db.run(
        `
          INSERT INTO product_review_days (
            product_id,
            day_of_week
          )
          VALUES (?, ?);
        `,
        [id, day],
      )
    }

    await db.commitTransaction()

    const product = await getProductById(id)

    if (!product) {
      throw new Error('El producto fue creado, pero no pudo consultarse.')
    }

    return product
  } catch (error) {
    try {
      await db.rollbackTransaction()
    } catch (rollbackError) {
      console.error(
        'No fue posible revertir la transacción:',
        rollbackError,
      )
    }

    throw error
  }
}

export async function updateProduct(
  id: number,
  input: ProductInput,
): Promise<Product> {
  validateId(id)

  const db = await getDatabase()

  const name = normalizeRequiredText(input.name)
  const brand = normalizeOptionalText(input.brand)
  const presentation = normalizeOptionalText(input.presentation)
  const barcode = normalizeOptionalText(input.barcode)
  const now = new Date().toISOString()

  await db.run(
    `
      UPDATE products
      SET
        name = ?,
        brand = ?,
        presentation = ?,
        barcode = ?,
        updated_at = ?
      WHERE id = ?;
    `,
    [name, brand, presentation, barcode, now, id],
  )

  const product = await getProductById(id)

  if (!product) {
    throw new Error('No existe el producto que intentas actualizar.')
  }

  return product
}

export async function setProductActive(
  id: number,
  isActive: boolean,
): Promise<Product> {
  validateId(id)

  const db = await getDatabase()

  await db.run(
    `
      UPDATE products
      SET
        is_active = ?,
        updated_at = ?
      WHERE id = ?;
    `,
    [isActive ? 1 : 0, new Date().toISOString(), id],
  )

  const product = await getProductById(id)

  if (!product) {
    throw new Error('No existe el producto indicado.')
  }

  return product
}

export async function setProductReviewDays(
  id: number,
  days: ReviewDay[],
): Promise<Product> {
  validateId(id)
  validateReviewDays(days)

  const db = await getDatabase()

  await db.beginTransaction()

  try {
    const existing = await db.query(
      'SELECT id FROM products WHERE id = ?;',
      [id],
    )

    if (!existing.values?.length) {
      throw new Error('No existe el producto indicado.')
    }

    await db.run(
      'DELETE FROM product_review_days WHERE product_id = ?;',
      [id],
    )

    for (const day of days) {
      await db.run(
        `
          INSERT INTO product_review_days (
            product_id,
            day_of_week
          )
          VALUES (?, ?);
        `,
        [id, day],
      )
    }

    await db.commitTransaction()

    const product = await getProductById(id)

    if (!product) {
      throw new Error('No fue posible consultar el producto actualizado.')
    }

    return product
  } catch (error) {
    try {
      await db.rollbackTransaction()
    } catch (rollbackError) {
      console.error(
        'No fue posible revertir la transacción:',
        rollbackError,
      )
    }

    throw error
  }
}