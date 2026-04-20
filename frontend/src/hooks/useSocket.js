import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || "http://localhost:4000";

let sharedSocket = null;

export function useSocket(eventHandlers = {}) {
  const handlersRef = useRef(eventHandlers);
  handlersRef.current = eventHandlers;

  useEffect(() => {
    if (!sharedSocket) {
      sharedSocket = io(SOCKET_URL, { transports: ["websocket"], reconnectionDelay: 2000 });
    }

    const socket = sharedSocket;
    const entries = Object.entries(handlersRef.current);

    const wrapped = entries.map(([event, handler]) => {
      const fn = (...args) => handler(...args);
      socket.on(event, fn);
      return [event, fn];
    });

    return () => {
      wrapped.forEach(([event, fn]) => socket.off(event, fn));
    };
  }, []);

  return sharedSocket;
}
