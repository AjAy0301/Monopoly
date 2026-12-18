'use client'

import { useEffect, useRef, useState, useCallback } from 'react'

type Burst = { id: number; x: number; y: number; color: string; amount: number; type: 'positive' | 'negative' | 'neutral' }
type ToastMsg = { id: number; text: string; variant: 'info' | 'success' | 'warning' | 'danger' }

let burstId = 0
let toastId = 0

export function useEffects() {
  const [bursts, setBursts] = useState<Burst[]>([])
  const [toasts, setToasts] = useState<ToastMsg[]>([])
  const [shake, setShake] = useState(false)
  const audioRef = useRef<AudioContext | null>(null)
  const toastTimers = useRef<Map<number, number>>(new Map())

  // Initialize audio context on first user interaction
  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new AudioContext()
    }
    return audioRef.current
  }, [])

  // ─── Sound effects ────────────────────────────────────

  const play = useCallback((type: string) => {
    try {
      const ctx = ensureAudio()
      if (ctx.state === 'suspended') void ctx.resume()

      const now = ctx.currentTime
      const notesLookup: Record<string, [number, number, number][]> = {
        roll: [[260, 0, 0.15], [320, 0.08, 0.15], [410, 0.16, 0.2]],
        buy: [[523, 0, 0.12], [659, 0.1, 0.15], [784, 0.2, 0.25]],
        build: [[392, 0, 0.1], [523, 0.1, 0.15], [659, 0.2, 0.2]],
        rent: [[330, 0, 0.15], [262, 0.12, 0.3]],
        tax: [[200, 0, 0.25], [180, 0.2, 0.35]],
        card: [[440, 0, 0.1], [554, 0.1, 0.1], [659, 0.2, 0.1]],
        win: [[523, 0, 0.15], [659, 0.15, 0.15], [784, 0.3, 0.15], [1047, 0.45, 0.4]],
        lose: [[392, 0, 0.2], [330, 0.2, 0.2], [262, 0.4, 0.3]],
        click: [[440, 0, 0.05]],
        pass: [[330, 0, 0.08]],
        alert: [[880, 0, 0.15]],
      }
      const notes = notesLookup[type] || []

      notes.forEach(([freq, delay, dur]) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = type === 'lose' || type === 'tax' ? 'sawtooth' : 'sine'
        osc.frequency.setValueAtTime(freq, now + delay)
        gain.gain.setValueAtTime(0.04, now + delay)
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur)
        osc.connect(gain).connect(ctx.destination)
        osc.start(now + delay)
        osc.stop(now + delay + dur + 0.05)
      })
    } catch {
      // Audio not available
    }
  }, [ensureAudio])

  // ─── Burst particles ──────────────────────────────────

  const emitBurst = useCallback((x: number, y: number, color: string, amount: number) => {
    const type: Burst['type'] = amount > 0 ? 'positive' : amount < 0 ? 'negative' : 'neutral'
    const id = ++burstId
    setBursts((b) => [...b, { id, x, y, color, amount, type }])
    setTimeout(() => setBursts((b) => b.filter((p) => p.id !== id)), 1200)
  }, [])

  // ─── Shake screen ─────────────────────────────────────

  const triggerShake = useCallback((intensity = 6) => {
    setShake(true)
    setTimeout(() => setShake(false), 400)
    // Store intensity for CSS to use
    document.documentElement.style.setProperty('--shake-intensity', String(intensity))
  }, [])

  // ─── Toast notifications ──────────────────────────────

  const showToast = useCallback((text: string, variant: ToastMsg['variant'] = 'info') => {
    const id = ++toastId
    setToasts((t) => [...t, { id, text, variant }])
    const timer = window.setTimeout(() => {
      setToasts((t) => t.filter((m) => m.id !== id))
      toastTimers.current.delete(id)
    }, 2500)
    toastTimers.current.set(id, timer)
  }, [])

  // ─── Turn timer warning ───────────────────────────────

  const [turnTimeLeft, setTurnTimeLeft] = useState(0)
  const turnTimerRef = useRef<number | null>(null)

  const startTurnTimer = useCallback((seconds = 60) => {
    setTurnTimeLeft(seconds)
    if (turnTimerRef.current) clearInterval(turnTimerRef.current)
    turnTimerRef.current = window.setInterval(() => {
      setTurnTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(turnTimerRef.current!)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => {
      if (turnTimerRef.current) clearInterval(turnTimerRef.current)
    }
  }, [])

  return {
    bursts,
    toasts,
    shake,
    turnTimeLeft,
    play,
    emitBurst,
    triggerShake,
    showToast,
    startTurnTimer,
  }
}

// ─── UI Components ───────────────────────────────────────

export function BurstLayer() {
  return (
    <div className="burst-layer" aria-hidden="true">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="burst-particle" style={{ '--i': i } as React.CSSProperties} />
      ))}
    </div>
  )
}

export function ToastContainer({ toasts }: { toasts: ToastMsg[] }) {
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.variant}`}>
          {t.text}
        </div>
      ))}
    </div>
  )
}

export function ShakeWrapper({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <div className={active ? 'shake-wrapper active' : 'shake-wrapper'}>
      {children}
    </div>
  )
}

export function TurnTimer({ seconds }: { seconds: number }) {
  const pct = Math.max(0, (seconds / 60) * 100)
  const urgent = seconds <= 10
  return (
    <div className={`turn-timer ${urgent ? 'urgent' : ''}`}>
      <div className="turn-timer-bar" style={{ width: `${pct}%` }} />
      <span>{seconds}s</span>
    </div>
  )
}
