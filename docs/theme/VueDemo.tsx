/** @jsxImportSource react */
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Component } from 'vue'

export interface VueDemoProps {
  loader: () => Promise<{ default?: Component } | Component>
  rawCode: string
  fileName: string
  children?: ReactNode
}

export function VueDemo({ loader, rawCode, fileName, children }: VueDemoProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  const copyTimerRef = useRef<number | null>(null)
  const [shouldMount, setShouldMount] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [codeVisible, setCodeVisible] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (shouldMount) return
    const root = rootRef.current
    if (!root || typeof IntersectionObserver === 'undefined') {
      setShouldMount(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMount(true)
          observer.disconnect()
        }
      },
      { rootMargin: '250px 0px' },
    )
    observer.observe(root)

    return () => observer.disconnect()
  }, [shouldMount])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!shouldMount) return
    const container = hostRef.current
    if (!container) return

    let disposed = false
    let unmount: (() => void) | null = null

    setStatus('loading')
    setErrorMessage('')

    Promise.all([import('./mountVueDemo'), loader()])
      .then(([{ mountVueDemo }, mod]) => {
        if (disposed || !hostRef.current) return
        const component =
          mod && typeof mod === 'object' && 'default' in mod && mod.default
            ? mod.default
            : (mod as Component)
        unmount = mountVueDemo(hostRef.current, component)
        setStatus('ready')
      })
      .catch((error: unknown) => {
        if (disposed) return
        setStatus('error')
        setErrorMessage(error instanceof Error ? error.message : String(error))
      })

    return () => {
      disposed = true
      unmount?.()
      unmount = null
    }
  }, [loader, shouldMount])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode)
      setCopied(true)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false)
        copyTimerRef.current = null
      }, 1800)
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  return (
    <div ref={rootRef} className="w-docs-demo">
      <div className="w-docs-demo__stage rp-not-doc">
        {(!shouldMount || status === 'loading') && (
          <div className="w-docs-demo__placeholder" role="status" aria-live="polite">
            <span className="w-docs-demo__spinner" aria-hidden="true" />
            <span>正在加载示例…</span>
          </div>
        )}
        {status === 'error' && (
          <div className="w-docs-demo__error" role="alert">
            <strong>示例加载失败</strong>
            <p>{errorMessage}</p>
          </div>
        )}
        <div ref={hostRef} className="w-docs-demo__mount" />
      </div>

      <div className="w-docs-demo__bar">
        <span className="w-docs-demo__meta">
          <span className="w-docs-demo__dot" aria-hidden="true" />
          <span className="w-docs-demo__filename">{fileName}</span>
        </span>
        <div className="w-docs-demo__actions">
          <button
            type="button"
            className={`w-docs-demo__action${copied ? ' is-copied' : ''}`}
            onClick={handleCopy}
            aria-label={copied ? '已复制源码' : '复制示例源码'}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              {copied ? (
                <path
                  d="M3.5 8.5 6.5 11.5 12.5 4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                <>
                  <rect
                    x="5.5"
                    y="5.5"
                    width="8"
                    height="8"
                    rx="1.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.35"
                  />
                  <path
                    d="M10.5 5.5V3.5A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5h2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.35"
                  />
                </>
              )}
            </svg>
            <span>{copied ? '已复制' : '复制代码'}</span>
          </button>

          <button
            type="button"
            className={`w-docs-demo__action${codeVisible ? ' is-active' : ''}`}
            aria-expanded={codeVisible}
            onClick={() => setCodeVisible((prev) => !prev)}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path
                d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{codeVisible ? '收起源码' : '查看源码'}</span>
          </button>
        </div>
      </div>

      {codeVisible && <div className="w-docs-demo__code">{children}</div>}
    </div>
  )
}
