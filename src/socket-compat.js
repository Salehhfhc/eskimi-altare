import net from 'node:net';

// Minimal Cloudflare Sockets-compatible adapter backed by Node TCP sockets.
export function connect({ hostname, port }) {
  const socket = net.createConnection({ host: hostname, port: Number(port) });
  let readableController;
  let ended = false;
  const opened = new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('error', reject);
  });
  const readable = new ReadableStream({
    start(controller) {
      readableController = controller;
      socket.on('data', chunk => controller.enqueue(new Uint8Array(chunk)));
      socket.once('end', () => { ended = true; try { controller.close(); } catch {} });
      socket.once('error', error => { try { controller.error(error); } catch {} });
      socket.once('close', () => { if (!ended) { try { controller.close(); } catch {} } });
    },
    cancel() { socket.destroy(); }
  });
  const writable = new WritableStream({
    async write(chunk) {
      await opened;
      if (!socket.write(Buffer.from(chunk))) await new Promise((resolve, reject) => {
        socket.once('drain', resolve); socket.once('error', reject);
      });
    },
    close() { socket.end(); },
    abort() { socket.destroy(); }
  });
  return { opened, readable, writable, close() { socket.destroy(); } };
}
