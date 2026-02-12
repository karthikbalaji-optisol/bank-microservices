declare module 'graphql-ws/use/ws' {
  import { WebSocketServer } from 'ws';
  import { ServerOptions } from 'graphql-ws';

  export function useServer(
    options: ServerOptions,
    ws: WebSocketServer,
    keepAlive?: number,
  ): { dispose: () => Promise<void> };
}
