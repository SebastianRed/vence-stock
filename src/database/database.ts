
import { Capacitor } from '@capacitor/core'
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from '@capacitor-community/sqlite'
import {
  DATABASE_VERSION,
  migrations,
} from './migrations'

const DATABASE_NAME = 'vencestock'

const sqlite = new SQLiteConnection(CapacitorSQLite)

let connectionPromise: Promise<SQLiteDBConnection> | null = null

async function openDatabase(): Promise<SQLiteDBConnection> {
  if (Capacitor.getPlatform() !== 'android') {
    throw new Error(
      'La base de datos está disponible únicamente en Android.'
    )
  }

  await sqlite.checkConnectionsConsistency()

  const exists = await sqlite.isConnection(
    DATABASE_NAME,
    false
  )

  // Evitar reutilizar una conexión con una versión anterior.
  if (exists.result) {
    await sqlite.closeConnection(DATABASE_NAME, false)
  }

  // Registrar las migraciones antes de abrir la base de datos.
  await sqlite.addUpgradeStatement(
    DATABASE_NAME,
    migrations
  )

  const db = await sqlite.createConnection(
    DATABASE_NAME,
    false,
    'no-encryption',
    DATABASE_VERSION,
    false
  )

  try {
    await db.open()

    // Activar las claves foráneas fuera de una transacción.
    await db.execute('PRAGMA foreign_keys = ON;', false)

    // Comprobar que quedaron activadas.
    const foreignKeys = await db.query(
      'PRAGMA foreign_keys;'
    )

    if (foreignKeys.values?.[0]?.foreign_keys !== 1) {
      throw new Error(
        'No fue posible activar las claves foráneas.'
      )
    }

    // Verificar la versión real de la base de datos.
    const version = await db.getVersion()

    if (version.version !== DATABASE_VERSION) {
      throw new Error(
        `Versión SQLite inesperada: ${version.version}`
      )
    }

    return db
  } catch (error) {
    try {
      await sqlite.closeConnection(DATABASE_NAME, false)
    } catch (closeError) {
      console.error(
        'Error al cerrar la conexión SQLite:',
        closeError
      )
    }

    throw error
  }
}

export function getDatabase(): Promise<SQLiteDBConnection> {
  if (!connectionPromise) {
    connectionPromise = openDatabase().catch(
      (error: unknown) => {
        connectionPromise = null
        throw error
      }
    )
  }

  return connectionPromise
}