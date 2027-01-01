// Socket.IO server initialization with cookie-based JWT authentication and per-user/per-role rooms.
import { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { env } from "../config/env";
import { AUTH_COOKIE_NAME, verifySessionToken } from "../utils/jwt";

// Singleton reference shared across services that emit realtime notifications
let ioInstance: SocketIOServer | null = null;

/**
 * Socket.IO realtime helper: parse cookies.
 */
function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

/**
 * Socket.IO realtime helper: init socket server. Used in: server.ts.
 */
export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  // Handshake auth middleware: verify the HTTP-only session cookie before accepting connections
  io.use((socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies[AUTH_COOKIE_NAME];
      if (!token) {
        next(new Error("Authentication required"));
        return;
      }
      const decoded = verifySessionToken(token);
      socket.data.userId = decoded.sub;
      socket.data.role = decoded.role;
      next();
    } catch {
      next(new Error("Invalid session token"));
    }
  });

  // Subscribe each authenticated socket to targeted user and role broadcast rooms
  io.on("connection", (socket) => {
    const userId = socket.data.userId as string | undefined;
    const role = socket.data.role as string | undefined;
    if (userId) {
      void socket.join(`user:${userId}`);
    }
    if (role) {
      void socket.join(`role:${role}`);
    }
  });

  ioInstance = io;
  return io;
}

/**
 * Socket.IO realtime helper: get socket server. Used in: notification.service.ts.
 */
export function getSocketServer(): SocketIOServer | null {
  return ioInstance;
}
