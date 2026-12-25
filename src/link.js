export const clean = (s) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10)
export const format = (s) => s.slice(0, 5) + ' ' + s.slice(5)
const socket = __HOSTED__
  ? null
  : require('socket.io-client').io({
      autoConnect: false,
      timeout: 3500,
      reconnectionDelayMax: 8000,
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
    })
export function connect(push, lost, online) {
  if (!socket) return () => {}
  socket.on('update', push)
  socket.on('closed', lost)
  socket.on('connect', online)
  socket.connect()
  return () => {
    socket.off('update', push)
    socket.off('closed', lost)
    socket.off('connect', online)
    socket.close()
  }
}
export const streaming = () => !!socket?.connected
export async function call(payload, keep = false) {
  if (streaming() && !keep) return await socket.timeout(3900).emitWithAck('room', payload)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5500)
  try {
    const result = await fetch('/api/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
      keepalive: keep,
      cache: 'no-store',
    })
    if (!result.ok) throw Error('network')
    return await result.json()
  } finally {
    clearTimeout(timer)
  }
}
