// Response marker used by the HTTP/WebSocket bridge.
export function upgradeResponse(webSocket) {
  return { status: 101, webSocket };
}
