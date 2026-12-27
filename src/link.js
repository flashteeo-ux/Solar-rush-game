// Open during countdown. Never wait for a handshake on the simulation path.
// A missing reply returns its overlapping, idempotent batch to HTTP.
export function raceLink(onPreview) {
  let ws,
    serial = 0
  let retryAt = 0,
    delay = 600,
    active = false
  const pending = new Map()
  function close() {
    active = false
    const prior = ws
    ws = null
    if (prior && prior.readyState < 2) prior.close()
    for (const { done } of pending.values()) done(null)
    pending.clear()
  }
  function connect() {
    close()
    active = true
    if (!/^https?:$/.test(location.protocol) || !globalThis.WebSocket) return
    const url = new URL('/api/live', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    try {
      const socket = (ws = new WebSocket(url))
      socket.onclose = socket.onerror = () => {
        if (ws === socket) fail()
      }
      socket.onopen = () => {
        delay = 600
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
  function fail() {
    close()
    active = true
    retryAt = performance.now() + delay
    delay = Math.min(8000, delay * 2)
  }
  function send(body) {
    if (active && !ws && performance.now() >= retryAt) connect()
    if (ws?.readyState !== 1 || ws.bufferedAmount > 32768) return null
    return new Promise((resolve) => {
      const seq = ++serial
      const timeout = setTimeout(fail, 1300)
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
