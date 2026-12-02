
import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  initializeStorageTest,
  saveStorageTest,
  getStorageTestRecords,
  type StorageTestRecord,
  type DatabaseDiagnostics,
} from './database/storageTest'
import './App.css'

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

function App() {
  const [records, setRecords] = useState<StorageTestRecord[]>([])
  const [message, setMessage] = useState('Prueba de persistencia')
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [diagnostics, setDiagnostics] = useState<DatabaseDiagnostics | null>(null)

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        const info = await initializeStorageTest()
        const saved = await getStorageTestRecords()

        if (active) {
          setDiagnostics(info)
          setRecords(saved)
          setReady(true)
          setError(null)
        }
      } catch (err) {
        if (active) {
          setError(errorMessage(err))
        }
      } finally {
        if (active) {
          setBusy(false)
        }
      }
    }

    void initialize()

    return () => {
      active = false
    }
  }, [])

  async function refresh() {
    setBusy(true)
    setError(null)

    try {
      const saved = await getStorageTestRecords()
      setRecords(saved)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    setBusy(true)
    setError(null)

    try {
      await saveStorageTest(message)
      const saved = await getStorageTestRecords()
      setRecords(saved)
      setMessage('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="app">
      <header className="app-header">
        <span className="eyebrow">DESARROLLO · ETAPA 4.2</span>
        <h1>VenceStock</h1>
        <p>Prueba de almacenamiento local con SQLite</p>
      </header>

      <section className="panel">
        <h2>Estado de la base de datos</h2>

        <p className="status">
          <span
            className={
              ready ? 'status-dot connected' : 'status-dot'
            }
          />
          {busy && !ready
            ? 'Conectando...'
            : ready
              ? 'SQLite conectado'
              : 'SQLite no disponible'}
        </p>

        <p className="secondary">
          Plataforma: {Capacitor.getPlatform()}
        </p>

        {diagnostics && (
          <div>
            <p>
              Versión de la base de datos: {diagnostics.version}
            </p>

            <p>
              Claves foráneas:{' '}
              {diagnostics.foreignKeysEnabled
                ? 'Activadas'
                : 'Desactivadas'}
            </p>

            <p>
              Integridad:{' '}
              {diagnostics.integrityValid
                ? 'Correcta'
                : 'Error'}
            </p>

            <h3>Tablas disponibles</h3>

            <ul>
              {diagnostics.tables.map((table) => (
                <li key={table}>{table}</li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Guardar registro ficticio</h2>

        <label htmlFor="test-message">Mensaje de prueba</label>
        <input
          id="test-message"
          type="text"
          value={message}
          maxLength={120}
          onChange={(event) => setMessage(event.target.value)}
          disabled={!ready || busy}
        />

        <button
          type="button"
          onClick={() => void save()}
          disabled={!ready || busy || !message.trim()}
        >
          {busy ? 'Procesando...' : 'Guardar en SQLite'}
        </button>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>Registros guardados ({records.length})</h2>
          <button
            type="button"
            className="secondary-button"
            onClick={() => void refresh()}
            disabled={!ready || busy}
          >
            Consultar
          </button>
        </div>

        {records.length === 0 ? (
          <p className="secondary">
            Todavía no hay registros de prueba.
          </p>
        ) : (
          <ul className="record-list">
            {records.map((record) => (
              <li key={record.id}>
                <strong>#{record.id} — {record.message}</strong>
                <small>{record.created_at}</small>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer>
        Datos ficticios · No utilizar para inventario real
      </footer>
    </main>
  )
}

export default App