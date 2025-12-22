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
      "appointments:created": ["appointments"],
      "appointments:updated": ["appointments"],
      "appointments:deleted": ["appointments"],
      "team:created": ["team"],
      "team:updated": ["team"],
      "team:deleted": ["team"],
      "convenios:created": ["convenios"],
      "convenios:updated": ["convenios"],
      "convenios:deleted": ["convenios"],
      "waitlist:created": ["waitlist", "waitlist/notifications"],
      "waitlist:updated": ["waitlist", "waitlist/notifications"],
      "waitlist:deleted": ["waitlist", "waitlist/notifications"],
      "notifications:updated": ["waitlist/notifications", "waitlist"],
      "clients:created": ["clients"],
      "clients:updated": ["clients"],
      "notes:created": ["clients"],
      "notes:updated": ["clients"],
      "notes:deleted": ["clients"],
      "presets:created": ["schedule-presets"],
      "presets:updated": ["schedule-presets"],
      "presets:deleted": ["schedule-presets"],
    };

    const handlers: Record<string, () => void> = {};

    Object.entries(eventMappings).forEach(([event, queryKeys]) => {
      handlers[event] = () => {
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
