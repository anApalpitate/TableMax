import { createServer, type Socket } from 'node:net';
import type { Server } from 'node:http';
import { once } from 'node:events';

// Darwin permits a wildcard listener and an address-specific listener to
// share a port. The desktop always navigates to 127.0.0.1. Own that exact
// endpoint before opening any data, and keep it until the service shuts down.
export async function reserveManagementPort(port: number) {
  const clients = new Set<Socket>();
  let destination: Server | undefined;
  let closing: Promise<void> | undefined;
  const local = createServer((socket) => {
    // Do not accept HTTP or WebSocket requests until Fastify is ready.
    if (closing || !destination?.listening) {
      socket.destroy();
      return;
    }
    clients.add(socket);
    socket.once('close', () => clients.delete(socket));
    // Use the same HTTP parser, Socket.IO upgrade handler, session checks,
    // origin and port as the LAN service. Never proxy credentials separately.
    destination.emit('connection', socket);
  });
  local.listen({ host: '127.0.0.1', port, exclusive: true });
  await once(local, 'listening');
  function close() {
    closing ??= new Promise<void>((resolve, reject) => {
      local.close((error) => (error ? reject(error) : resolve()));
      for (const socket of clients) socket.destroy();
    });
    return closing;
  }
  return {
    attach(server: Server) {
      const address = server.address();
      if (
        destination ||
        closing ||
        !address ||
        typeof address === 'string' ||
        address.port !== port ||
        address.address !== '0.0.0.0'
      )
        throw Error('Mismatched management listener');
      destination = server;
      server.once('close', () => void close());
    },
    close,
  };
}
