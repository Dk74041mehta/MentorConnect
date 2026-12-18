
import { io } from "socket.io-client";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

const videoSocket = io(API_URL, {
  autoConnect: false,
});

export default videoSocket;
