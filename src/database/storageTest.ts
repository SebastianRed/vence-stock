
import { getDatabase } from './database'

export interface StorageTestRecord {
  id: number
  message: string
  created_at: string
}

export async function initializeStorageTest(): Promise<void> {
  const db = await getDatabase()

  await db.execute(`
    CREATE TABLE IF NOT EXISTS storage_test (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `)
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
    ORDER BY id DESC
  `)

  return (result.values ?? []) as StorageTestRecord[]
}
