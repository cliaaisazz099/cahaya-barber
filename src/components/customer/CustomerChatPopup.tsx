import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../supabase'
import {
  supabaseDb,
  type DbBranch,
  type DbChatMessage,
} from '../../services/supabaseDb'

export type CustomerChatUser = {
  id: string
  name: string
  phone: string
}

type CustomerChatPopupProps = {
  currentCustomer: CustomerChatUser | null
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  lockedBranchId?: string | null
  onRequireAuth?: () => void
}

export default function CustomerChatPopup({
  currentCustomer,
  isOpen,
  onOpenChange,
  lockedBranchId,
  onRequireAuth,
}: CustomerChatPopupProps) {
  const [branches, setBranches] = useState<DbBranch[]>([])
  const [pickedBranchId, setPickedBranchId] = useState<string>('')
  const [messages, setMessages] = useState<DbChatMessage[]>([])
  const [messageInput, setMessageInput] = useState('')
  const [sending, setSending] = useState(false)

  const activeBranchId = lockedBranchId || pickedBranchId

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const list = await supabaseDb.getBranches()
        if (active) setBranches(list)
      } catch (err) {
        console.error('Failed to load branches for chat:', err)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const loadMessages = useCallback(async () => {
    if (!currentCustomer || !activeBranchId) {
      setMessages([])
      return
    }
    try {
      const list = await supabaseDb.getCustomerPrivateMessages(
        activeBranchId,
        currentCustomer.id
      )
      setMessages(list)
      if (isOpen) {
        await supabaseDb.markCustomerBranchChatRead(
          activeBranchId,
          currentCustomer.id,
          'customer'
        )
      }
    } catch (err) {
      console.error('Failed to load customer chat messages:', err)
    }
  }, [currentCustomer, activeBranchId, isOpen])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMessages()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadMessages])

  useEffect(() => {
    if (!currentCustomer || !activeBranchId) return

    const channel = supabase
      .channel(`customer-chat-${activeBranchId}-${currentCustomer.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages',
          filter: `customer_id=eq.${currentCustomer.id}`,
        },
        () => {
          void loadMessages()
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [currentCustomer, activeBranchId, loadMessages])

  const activeBranchObj = branches.find((b) => b.id === activeBranchId)

  const handleOpenClick = () => {
    if (!currentCustomer) {
      onRequireAuth?.()
      return
    }
    onOpenChange(true)
  }

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault()
    if (!currentCustomer || !activeBranchId || !messageInput.trim() || sending) {
      return
    }

    setSending(true)
    try {
      await supabaseDb.sendChatMessage({
        channel_type: 'customer_branch',
        branch_id: activeBranchId,
        customer_id: currentCustomer.id,
        sender_type: 'customer',
        sender_id: currentCustomer.id,
        sender_name: currentCustomer.name,
        sender_phone: currentCustomer.phone,
        message: messageInput.trim(),
      })
      setMessageInput('')
      await loadMessages()
    } catch (err) {
      console.error('Failed to send chat message:', err)
    } finally {
      setSending(false)
    }
  }

  const formatChatTime = (iso: string) => {
    try {
      const d = new Date(iso)
      const hours = String(d.getHours()).padStart(2, '0')
      const mins = String(d.getMinutes()).padStart(2, '0')
      return `${hours}:${mins}`
    } catch {
      return ''
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpenClick}
        className="customer-chat-fab"
        title={
          activeBranchObj
            ? `Chat Admin Cabang ${activeBranchObj.name}`
            : 'Chat Admin Cabang'
        }
        aria-label="Buka Chat Admin Cabang"
      >
        💬
      </button>

      {isOpen && currentCustomer && (
        <div className="customer-chat-window">
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid #443527',
              background: '#241a13',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
              {!lockedBranchId && activeBranchId && (
                <button
                  type="button"
                  onClick={() => setPickedBranchId('')}
                  title="Pilih cabang lain"
                  style={{
                    background: 'rgba(201, 166, 107, 0.14)',
                    border: '1px solid #57402b',
                    borderRadius: '6px',
                    color: '#c9a66b',
                    padding: '4px 8px',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  ←
                </button>
              )}
              <div>
                <span
                  style={{
                    display: 'block',
                    color: '#c9a66b',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '1.2px',
                  }}
                >
                  LIVE CHAT PRIVAT
                </span>
                <h4
                  style={{
                    margin: '2px 0 0',
                    color: '#f5eee5',
                    fontSize: '14px',
                    fontWeight: 700,
                  }}
                >
                  {activeBranchObj
                    ? `Cabang ${activeBranchObj.name} (${currentCustomer.name})`
                    : 'Pilih Cabang Tujuan'}
                </h4>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              style={{
                background: 'none',
                border: 'none',
                color: '#aaa',
                fontSize: '18px',
                cursor: 'pointer',
                padding: '4px',
              }}
              aria-label="Tutup chat"
            >
              ✕
            </button>
          </div>

          {!activeBranchId ? (
            <div
              style={{
                flex: 1,
                padding: '22px 18px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: '12px',
                background: '#120d0a',
              }}
            >
              <div style={{ textAlign: 'center', marginBottom: '6px' }}>
                <p style={{ color: '#f5eee5', fontSize: '14px', margin: '0 0 4px', fontWeight: 600 }}>
                  Ingin menghubungi cabang mana?
                </p>
                <small style={{ color: '#998a7b', fontSize: '12px' }}>
                  Pesan Anda hanya akan masuk ke admin cabang yang dipilih secara privat.
                </small>
              </div>

              {branches.map((branch) => (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => setPickedBranchId(branch.id)}
                  style={{
                    padding: '14px 16px',
                    background: '#1c1510',
                    border: '1px solid #57402b',
                    borderRadius: '8px',
                    color: '#f5eee5',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <strong style={{ display: 'block', color: '#c9a66b', fontSize: '14px' }}>
                      Cabang {branch.name}
                    </strong>
                    <small style={{ color: '#998a7b', fontSize: '11px' }}>
                      {branch.location}
                    </small>
                  </div>
                  <span style={{ color: '#c9a66b', fontWeight: 700 }}>→</span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  background: '#120d0a',
                }}
              >
                <div
                  style={{
                    padding: '8px 12px',
                    background: 'rgba(201, 166, 107, 0.08)',
                    border: '1px dashed #57402b',
                    borderRadius: '6px',
                    fontSize: '11px',
                    color: '#b7a797',
                    textAlign: 'center',
                    marginBottom: '4px',
                  }}
                >
                  Chat khusus <strong>Cabang {activeBranchObj?.name}</strong>. Hanya Anda & Admin Cabang {activeBranchObj?.name} yang dapat melihat percakapan ini.
                </div>

                {messages.length === 0 ? (
                  <div
                    style={{
                      margin: 'auto',
                      textAlign: 'center',
                      color: '#777',
                      fontSize: '12px',
                      lineHeight: 1.6,
                    }}
                  >
                    Belum ada pesan dengan Admin Cabang {activeBranchObj?.name}.
                    <br />
                    Kirim pesan untuk memulai percakapan.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isCustomerMsg = msg.sender_type === 'customer'
                    return (
                      <div
                        key={msg.id}
                        style={{
                          alignSelf: isCustomerMsg ? 'flex-end' : 'flex-start',
                          maxWidth: '82%',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isCustomerMsg ? 'flex-end' : 'flex-start',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '10px',
                            color: '#888',
                            marginBottom: '2px',
                          }}
                        >
                          {isCustomerMsg ? 'Anda' : msg.sender_name} · {formatChatTime(msg.created_at)}
                        </span>
                        <div
                          style={{
                            padding: '9px 13px',
                            borderRadius: isCustomerMsg
                              ? '12px 12px 2px 12px'
                              : '12px 12px 12px 2px',
                            background: isCustomerMsg ? '#c9a66b' : '#221912',
                            color: isCustomerMsg ? '#111' : '#f5eee5',
                            border: isCustomerMsg ? 'none' : '1px solid #443527',
                            fontSize: '13px',
                            lineHeight: 1.45,
                            whiteSpace: 'pre-wrap',
                          }}
                        >
                          {msg.message}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <form
                onSubmit={(e) => void handleSendMessage(e)}
                style={{
                  display: 'flex',
                  padding: '12px',
                  borderTop: '1px solid #443527',
                  background: '#1c1510',
                  gap: '8px',
                }}
              >
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={`Ketik pesan ke Cabang ${activeBranchObj?.name || ''}...`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '10px 12px',
                    background: '#100d0b',
                    border: '1px solid #57402b',
                    borderRadius: '6px',
                    color: '#f5eee5',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  className="button"
                  disabled={!messageInput.trim() || sending}
                  style={{ padding: '0 16px', fontSize: '12px', flexShrink: 0 }}
                >
                  {sending ? '...' : 'Kirim'}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  )
}
