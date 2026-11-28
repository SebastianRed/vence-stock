
import { getDatabase } from './database'

export interface StorageTestRecord {
  id: number
  message: string
  created_at: string
}

export interface DatabaseDiagnostics {
  version: number
  tables: string[]
  foreignKeysEnabled: boolean
  integrityValid: boolean
}

const EXPECTED_TABLES = [
  'storage_test',
  'products',
  'product_review_days',
  'lots',
  'inventory_reviews',
  'review_items',
  'review_item_lots',
]

export async function initializeStorageTest():
  Promise<DatabaseDiagnostics> {
  const db = await getDatabase()

  const version = await db.getVersion()

  const result = await db.query(`
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
      AND name NOT LIKE 'sqlite_%'
    ORDER BY name;
  `)

  const tables = (result.values ?? []).map(
    (row) => String(row.name)
  )

  const missingTables = EXPECTED_TABLES.filter(
    (table) => !tables.includes(table)
  )

  if (missingTables.length > 0) {
    throw new Error(
      `Faltan tablas: ${missingTables.join(', ')}`
    )
  }

  const foreignKeys = await db.query(
    'PRAGMA foreign_keys;'
  )

  const violations = await db.query(
    'PRAGMA foreign_key_check;'
  )

  const integrity = await db.query(
    'PRAGMA integrity_check;'
  )

  const integrityValid =
    (violations.values ?? []).length === 0 &&
    integrity.values?.[0]?.integrity_check === 'ok'

  if (!integrityValid) {
    throw new Error(
      'La base de datos presenta problemas de integridad.'
    )
  }

  return {
    version: version.version,
    tables,
    foreignKeysEnabled:
      foreignKeys.values?.[0]?.foreign_keys === 1,
    integrityValid,
  }
}

export async function saveStorageTest(
  message: string
): Promise<void> {
  const trimmed = message.trim()

  if (!trimmed) {
    throw new Error('El mensaje no puede estar vacío.')
  }

  const db = await getDatabase()

  await db.run(
    `INSERT INTO storage_test (message, created_at)
     VALUES (?, ?)`,
    [trimmed, new Date().toISOString()]
  )
}

export async function getStorageTestRecords():
  Promise<StorageTestRecord[]> {
  const db = await getDatabase()

  const result = await db.query(`
    SELECT id, message, created_at
    FROM storage_test
    ORDER BY id DESC;
  `)

  return (result.values ?? []) as StorageTestRecord[]
}