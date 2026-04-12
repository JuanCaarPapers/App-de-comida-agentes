import { useState, useEffect, useRef } from 'react'
import { incidents } from '../services/api'

const TERMINAL = new Set(['COMPLETED', 'FAILED', 'ESCALATED_HEALTH_PRIORITY'])
const INTERVAL_MS = 2000

export function usePolling(incidentId) {
  const [status, setStatus] = useState(null)
  const [label, setLabel] = useState(null)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)
  const timerRef = useRef(null)

  useEffect(() => {
    if (!incidentId) return
    let cancelled = false

    async function poll() {
      try {
        const data = await incidents.status(incidentId)
        if (cancelled) return
        setStatus(data.status)
        setLabel(data.label || data.status)
        if (TERMINAL.has(data.status)) {
          setDone(true)
          return // stop polling
        }
        timerRef.current = setTimeout(poll, INTERVAL_MS)
      } catch (err) {
        if (cancelled) return
        setError(err.message)
        setDone(true)
      }
    }

    poll()

    return () => {
      cancelled = true
      clearTimeout(timerRef.current)
    }
  }, [incidentId])

  return { status, label, done, error }
}
