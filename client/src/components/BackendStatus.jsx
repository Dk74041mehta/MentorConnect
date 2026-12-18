
import { useEffect } from "react";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function BackendStatus() {
  useEffect(() => {
    fetch(`${API_URL}/api/test`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Backend request failed");
        }
        return response.json();
      })
      .catch((error) => {
        console.error("Backend connection error:", error);
      });
  }, []);

  return null;
}

export default BackendStatus;
