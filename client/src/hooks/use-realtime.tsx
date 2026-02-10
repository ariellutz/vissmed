import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";

let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    socket = io({
      transports: ["websocket", "polling"],
    });
  }
  return socket;
}

export function useRealtime() {
  const queryClient = useQueryClient();
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    const eventMappings: Record<string, string[]> = {
      "appointments:created": ["/api/appointments", "appointments"],
      "appointments:updated": ["/api/appointments", "appointments"],
      "appointments:deleted": ["/api/appointments", "appointments"],
      "team:created": ["/api/team", "team", "availability"],
      "team:updated": ["/api/team", "team", "availability"],
      "team:deleted": ["/api/team", "team", "availability"],
      "convenios:created": ["/api/convenios"],
      "convenios:updated": ["/api/convenios"],
      "convenios:deleted": ["/api/convenios"],
      "waitlist:created": ["/api/waitlist", "/api/waitlist/notifications", "waitlist"],
      "waitlist:updated": ["/api/waitlist", "/api/waitlist/notifications", "waitlist"],
      "waitlist:deleted": ["/api/waitlist", "/api/waitlist/notifications", "waitlist"],
      "notifications:updated": ["/api/waitlist/notifications", "/api/waitlist", "waitlist"],
      "clients:created": ["/api/clients"],
      "clients:updated": ["/api/clients"],
      "notes:created": ["/api/clients"],
      "notes:updated": ["/api/clients"],
      "notes:deleted": ["/api/clients"],
      "presets:created": ["/api/schedule-presets"],
      "presets:updated": ["/api/schedule-presets"],
      "presets:deleted": ["/api/schedule-presets"],
      "doctor-breaks:created": ["availability", "doctor-breaks"],
      "doctor-breaks:updated": ["availability", "doctor-breaks"],
      "doctor-breaks:deleted": ["availability", "doctor-breaks"],
    };

    const handlers: Record<string, () => void> = {};

    Object.entries(eventMappings).forEach(([event, queryKeys]) => {
      handlers[event] = () => {
        console.log(`[Realtime] Event received: ${event}, invalidating:`, queryKeys);
        queryKeys.forEach((key) => {
          queryClient.invalidateQueries({ queryKey: [key], exact: false });
        });
      };
      socket.on(event, handlers[event]);
    });

    socket.on("connect", () => {
      console.log("Socket connected:", socket.id);
    });

    socket.on("disconnect", () => {
      console.log("Socket disconnected");
    });

    return () => {
      Object.entries(handlers).forEach(([event, handler]) => {
        socket.off(event, handler);
      });
    };
  }, [queryClient]);

  return socketRef.current;
}
