import { io } from "socket.io-client";
import { SERVER_URL as SOCKET_URL } from "./config";

let socket = null;
let socketToken = null;

export const getSocket = () => socket;

export const connectSocket = (token) => {
  if (socket?.connected && token === socketToken) return socket;
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  socketToken = token || null;

  socket = io(SOCKET_URL, {
    withCredentials: true,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    auth: {
      token: token || undefined,
    },
  });

  socket.on("connect", () => {
    console.log("[Socket] Connected:", socket.id);
  });

  socket.on("connect_error", (err) => {
    console.error("[Socket] Connection error:", err.message);
  });

  socket.on("disconnect", (reason) => {
    console.log("[Socket] Disconnected:", reason);
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
