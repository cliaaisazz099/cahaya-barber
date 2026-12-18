import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'

type ToastType = 'success' | 'error' | 'warning' | 'info' | 'chat'

type ToastItem = {
  id: string
  title: string
  message: string
  type: ToastType
}

type DialogState =
  | {
      kind: 'alert'
      title: string
      message: string
      type: 'success' | 'error' | 'warning' | 'info'
      resolve: () => void
    }
  | {
      kind: 'confirm'
      title: string
      message: string
      confirmLabel: string
      cancelLabel: string
      danger: boolean
      resolve: (confirmed: boolean) => void
    }

type NotificationContextValue = {
  showToast: (payload: {
    title: string
    message: string
    type?: ToastType
  }) => void
  showAlert: (payload: {
    title: string
    message: string
    type?: 'success' | 'error' | 'warning' | 'info'
  }) => Promise<void>
  showConfirm: (payload: {
    title: string
    message: string
    confirmLabel?: string
    cancelLabel?: string
    danger?: boolean
  }) => Promise<boolean>
}

const NotificationContext = createContext<NotificationContextValue | undefined>(
  undefined
)

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [dialog, setDialog] = useState<DialogState | null>(null)

  const isLightPortalTheme =
    (pathname.startsWith('/admin') && pathname !== '/admin/login') ||
    (pathname.startsWith('/kapster') && pathname !== '/kapster/login')

  const theme = isLightPortalTheme
    ? {
        toastBg: '#ffffff',
        toastText: '#4f483f',
        toastShadow: '0 14px 32px rgba(28, 21, 16, 0.14)',
        closeColor: '#8d8275',
        overlayBg: 'rgba(23, 19, 15, 0.48)',
        modalBg: '#ffffff',
        modalBorder: '#e2d9cb',
        modalShadow: '0 24px 52px rgba(24, 18, 12, 0.22)',
        eyebrow: '#a18351',
        titleColor: '#1f1a16',
        bodyColor: '#564e44',
        cancelBorder: '#d5ccc0',
        cancelBg: '#faf8f4',
        cancelText: '#4a4238',
        primaryBg: '#c9a66b',
        primaryText: '#171717',
        successColor: '#2e7d32',
        errorColor: '#c62828',
        warningColor: '#b45309',
        infoColor: '#a18351',
      }
    : {
        toastBg: '#1c1510',
        toastText: '#d6c9bc',
        toastShadow: '0 14px 30px rgba(0, 0, 0, 0.55)',
        closeColor: '#8f7d6b',
        overlayBg: 'rgba(10, 7, 5, 0.78)',
        modalBg: '#1c1510',
        modalBorder: '#57402b',
        modalShadow: '0 24px 50px rgba(0, 0, 0, 0.78)',
        eyebrow: '#c9a66b',
        titleColor: '#f5eee5',
        bodyColor: '#d1c4b7',
        cancelBorder: '#57402b',
        cancelBg: 'transparent',
        cancelText: '#d1c4b7',
        primaryBg: '#c9a66b',
        primaryText: '#1a120b',
        successColor: '#4ade80',
        errorColor: '#f87171',
        warningColor: '#fbbf24',
        infoColor: '#e1bd88',
      }

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const showToast = useCallback(
    ({
      title,
      message,
      type = 'info',
    }: {
      title: string
      message: string
      type?: ToastType
    }) => {
      const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      setToasts((prev) => [...prev.slice(-3), { id, title, message, type }])
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 5000)
    },
    []
  )

  const showAlert = useCallback(
    ({
      title,
      message,
      type = 'info',
    }: {
      title: string
      message: string
      type?: 'success' | 'error' | 'warning' | 'info'
    }) => {
      return new Promise<void>((resolve) => {
        setDialog({
          kind: 'alert',
          title,
          message,
          type,
          resolve: () => {
            setDialog(null)
            resolve()
          },
        })
      })
    },
    []
  )

  const showConfirm = useCallback(
    ({
      title,
      message,
      confirmLabel = 'Ya, Lanjutkan',
      cancelLabel = 'Batal',
      danger = false,
    }: {
      title: string
      message: string
      confirmLabel?: string
      cancelLabel?: string
      danger?: boolean
    }) => {
      return new Promise<boolean>((resolve) => {
        setDialog({
          kind: 'confirm',
          title,
          message,
          confirmLabel,
          cancelLabel,
          danger,
          resolve: (confirmed: boolean) => {
            setDialog(null)
            resolve(confirmed)
          },
        })
      })
    },
    []
  )

  const getToastAccent = (type: ToastType) => {
    switch (type) {
      case 'success':
        return {
          border: isLightPortalTheme ? '#2e7d32' : '#22c55e',
          badgeBg: isLightPortalTheme ? '#e8f4eb' : 'rgba(34, 197, 94, 0.16)',
          icon: '✓',
          color: theme.successColor,
        }
      case 'error':
        return {
          border: isLightPortalTheme ? '#c62828' : '#ef4444',
          badgeBg: isLightPortalTheme ? '#fdeaea' : 'rgba(239, 68, 68, 0.16)',
          icon: '✕',
          color: theme.errorColor,
        }
      case 'warning':
        return {
          border: isLightPortalTheme ? '#d97706' : '#f59e0b',
          badgeBg: isLightPortalTheme ? '#fef3c7' : 'rgba(245, 158, 11, 0.16)',
          icon: '⚠',
          color: theme.warningColor,
        }
      case 'chat':
        return {
          border: '#c9a66b',
          badgeBg: isLightPortalTheme ? '#faf6ee' : 'rgba(201, 166, 107, 0.2)',
          icon: '💬',
          color: theme.infoColor,
        }
      default:
        return {
          border: '#c9a66b',
          badgeBg: isLightPortalTheme ? '#faf6ee' : 'rgba(201, 166, 107, 0.16)',
          icon: 'ℹ',
          color: theme.infoColor,
        }
    }
  }

  return (
    <NotificationContext.Provider value={{ showToast, showAlert, showConfirm }}>
      {children}

      {/* TOAST CONTAINER POJOK KANAN ATAS */}
      {toasts.length > 0 && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: 9998,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            width: 'min(360px, calc(100vw - 32px))',
            pointerEvents: 'none',
          }}
        >
          {toasts.map((t) => {
            const accent = getToastAccent(t.type)
            return (
              <div
                key={t.id}
                style={{
                  pointerEvents: 'auto',
                  background: theme.toastBg,
                  border: `1px solid ${accent.border}`,
                  borderLeft: `4px solid ${accent.border}`,
                  borderRadius: '10px',
                  padding: '12px 14px',
                  boxShadow: theme.toastShadow,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px',
                  color: theme.toastText,
                }}
              >
                <div
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '50%',
                    background: accent.badgeBg,
                    color: accent.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {accent.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong
                    style={{
                      display: 'block',
                      fontSize: '13px',
                      color: accent.color,
                      marginBottom: '2px',
                    }}
                  >
                    {t.title}
                  </strong>
                  <p
                    style={{
                      margin: 0,
                      fontSize: '12px',
                      color: theme.toastText,
                      lineHeight: 1.45,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {t.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: theme.closeColor,
                    fontSize: '16px',
                    cursor: 'pointer',
                    padding: '0 2px',
                    lineHeight: 1,
                  }}
                  aria-label="Tutup notifikasi"
                >
                  ×
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* MODAL DIALOG TERSTRUKTUR (PENGGANTI ALERT / CONFIRM BROWSER) */}
      {dialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: theme.overlayBg,
            backdropFilter: 'blur(6px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => {
            if (dialog.kind === 'alert') dialog.resolve()
            else dialog.resolve(false)
          }}
        >
          <div
            style={{
              background: theme.modalBg,
              border: `1px solid ${theme.modalBorder}`,
              borderRadius: '14px',
              maxWidth: '430px',
              width: '100%',
              padding: '24px',
              boxShadow: theme.modalShadow,
              color: theme.titleColor,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ marginBottom: '12px' }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '1.4px',
                  color:
                    (dialog.kind === 'confirm' && dialog.danger) ||
                    (dialog.kind === 'alert' && dialog.type === 'error')
                      ? theme.errorColor
                      : dialog.kind === 'alert' && dialog.type === 'success'
                      ? theme.successColor
                      : dialog.kind === 'alert' && dialog.type === 'warning'
                      ? theme.warningColor
                      : theme.eyebrow,
                  textTransform: 'uppercase',
                  marginBottom: '4px',
                }}
              >
                CAHAYA BARBER SHOP
              </span>
              <h3
                style={{
                  margin: 0,
                  fontSize: '18px',
                  color: theme.titleColor,
                  lineHeight: 1.35,
                }}
              >
                {dialog.title}
              </h3>
            </div>

            <p
              style={{
                margin: '0 0 22px',
                fontSize: '13.5px',
                color: theme.bodyColor,
                lineHeight: 1.65,
                whiteSpace: 'pre-line',
              }}
            >
              {dialog.message}
            </p>

            {dialog.kind === 'alert' ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={dialog.resolve}
                  style={{
                    padding: '10px 22px',
                    borderRadius: '8px',
                    border: 'none',
                    background: theme.primaryBg,
                    color: theme.primaryText,
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Mengerti
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                }}
              >
                <button
                  type="button"
                  onClick={() => dialog.resolve(false)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '8px',
                    border: `1px solid ${theme.cancelBorder}`,
                    background: theme.cancelBg,
                    color: theme.cancelText,
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {dialog.cancelLabel}
                </button>
                <button
                  type="button"
                  onClick={() => dialog.resolve(true)}
                  style={{
                    padding: '10px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: dialog.danger ? '#dc2626' : theme.primaryBg,
                    color: dialog.danger ? '#fff' : theme.primaryText,
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {dialog.confirmLabel}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) {
    throw new Error('useNotifications must be used inside NotificationProvider')
  }
  return ctx
}
