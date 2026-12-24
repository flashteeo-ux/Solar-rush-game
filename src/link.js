// Open during countdown. Never wait for a handshake on the simulation path.
// A missing reply returns its overlapping, idempotent batch to HTTP.
export function raceLink() {
  let ws,
    serial = 0
  const pending = new Map()
  function close() {
    const prior = ws
    ws = null
    if (prior && prior.readyState < 2) prior.close()
    for (const { done } of pending.values()) done(null)
    pending.clear()
  }
  function connect() {
    close()
    if (!/^https?:$/.test(location.protocol) || !globalThis.WebSocket) return
    const url = new URL('/api/live', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    try {
      const socket = (ws = new WebSocket(url))
      socket.onclose = socket.onerror = () => {
        if (ws === socket) close()
      }
      socket.onmessage = (e) => {
        if (ws !== socket) return
        try {
          const frame = JSON.parse(e.data)
          const item = pending.get(frame.seq)
          if (item) {
            pending.delete(frame.seq)
            item.done(frame)
          }
        } catch {
          close()
        }
      }
    } catch {
      close()
    }
  }
  function send(body) {
    if (ws?.readyState !== 1 || ws.bufferedAmount > 32768) return null
    return new Promise((resolve) => {
      const seq = ++serial
      const timeout = setTimeout(close, 1400)
      pending.set(seq, {
        done: (frame) => {
          clearTimeout(timeout)
          resolve(frame)
        }
      })
      try {
        ws.send(JSON.stringify({ seq, body }))
      } catch {
        close()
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
