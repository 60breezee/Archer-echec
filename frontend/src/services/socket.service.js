import { io } from "socket.io-client";
import { SOCKET_URL } from "../utils/constants";
import { getToken } from "./api";

let socketInstance = null;
let socketToken = null;

export function getSocket(token = getToken()) {
  if (!token) {
    return null;
  }

  // Nouveau compte = nouvelle connexion (jamais l’identité du compte précédent).
  if (socketInstance && socketToken !== token) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  if (!socketInstance) {
    socketToken = token;
    socketInstance = io(SOCKET_URL, {
      autoConnect: false,
      auth: { token },
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000
    });
  }

  if (!socketInstance.connected && !socketInstance.active) {
    socketInstance.connect();
  }

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    socketToken = null;
  }
}
