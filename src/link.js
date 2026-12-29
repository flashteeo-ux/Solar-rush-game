import { backend } from './hosting.js'
// Every drive batch starts at the last acknowledged tick. On a broken socket
// only the newest overlapping batch needs HTTP. Explicit exits need no replay.
export const superseded = Symbol('superseded')
export function raceLink(onPreview) {
  let ws,
    handshake,
    serial = 0,
    lastReply = 0
  let retryAt = 0,
    delay = 600,
    active = false
  const pending = new Map()
  function disconnect(retry) {
    active = retry
    clearTimeout(handshake)
    const prior = ws
    ws = null
    if (prior && prior.readyState < 2) prior.close()
    for (const [seq, item] of pending) item.done(retry && seq === serial ? null : superseded)
    pending.clear()
  }
  function close() {
    disconnect(false)
    delay = 600
  }
  function fail() {
    disconnect(true)
    retryAt = performance.now() + delay
    delay = Math.min(8000, delay * 2)
  }
  function open() {
    if (!/^https?:$/.test(location.protocol) || !globalThis.WebSocket) {
      active = false
      return
    }
    const url = new URL('/api/live', backend || location.href)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    try {
      const socket = (ws = new WebSocket(url))
      const lost = () => {
        if (ws === socket) fail()
      }
      handshake = setTimeout(lost, 4200)
      socket.onclose = socket.onerror = lost
      socket.onopen = () => {
        if (ws === socket) clearTimeout(handshake)
      }
      socket.onmessage = (e) => {
        if (ws !== socket) return
        try {
          const frame = JSON.parse(e.data)
          const item = pending.get(frame.seq)
          if (item && frame.preview) {
            onPreview?.(frame.preview)
            return
          }
          if (item) {
            clearTimeout(handshake)
            delay = 600
            lastReply = Math.max(lastReply, frame.seq)
            pending.delete(frame.seq)
            item.done(frame)
          }
        } catch {
          fail()
        }
      }
    } catch {
      fail()
    }
  }
  function connect() {
    close()
    active = true
    open()
  }
  function send(body, deadline = 1300) {
    if (active && !ws && performance.now() >= retryAt) open()
    if (ws?.readyState !== 1 || ws.bufferedAmount > 32768) return null
    return new Promise((resolve) => {
      const seq = ++serial
      const timeout = setTimeout(() => {
        // A lost old reply should not take down a healthy connection.
        if (seq < lastReply) {
          pending.delete(seq)
          resolve(superseded)
        } else fail()
      }, deadline)
      pending.set(seq, {
        done: (frame) => {
          clearTimeout(timeout)
          resolve(frame)
        }
      })
      try {
        ws.send(JSON.stringify({ seq, body }))
      } catch {
        fail()
      }
    })
  }
  return {
    connect,
    close,
    send,
    get ready() {
      return ws?.readyState === 1
    }
  }
}
