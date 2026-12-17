
import { useEffect } from "react";

function BackendStatus() {
  useEffect(() => {
    fetch("http://localhost:5000/api/test")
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
