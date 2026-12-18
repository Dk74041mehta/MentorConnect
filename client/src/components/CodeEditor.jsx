import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import Editor from "@monaco-editor/react";

// Backend URL: Production or Local
const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function CodeEditor({ requestId }) {
  const [language, setLanguage] = useState("javascript");

  const [code, setCode] = useState(
    'function greet() {\n  console.log("Hello MentorConnect!");\n}\n\ngreet();'
  );

  const [output, setOutput] = useState("");
  const [executionError, setExecutionError] = useState("");
  const [loading, setLoading] = useState(false);

  const socketRef = useRef(null);

  const languages = [
    { label: "JavaScript", value: "javascript" },
    { label: "Python", value: "python" },
    { label: "Java", value: "java" },
    { label: "C++", value: "cpp" },
    { label: "C", value: "c" },
  ];

  // Collaborative code socket connection
  useEffect(() => {
    if (!requestId) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    const socket = io(API_URL, {
      autoConnect: false,
      auth: { token },
    });

    socketRef.current = socket;

    const handleConnect = () => {
      socket.emit("code:join", { requestId });
    };

    const handleJoined = (data) => {
      if (data.requestId !== requestId) return;

      if (typeof data.code === "string") {
        setCode(data.code);
      }

      if (data.language) {
        setLanguage(data.language);
      }
    };

    const handleCodeUpdated = (data) => {
      if (data.requestId !== requestId) return;

      if (typeof data.code === "string") {
        setCode(data.code);
      }

      if (data.language) {
        setLanguage(data.language);
      }
    };

    const handleCodeError = (data) => {
      console.error(
        "Code Collaboration Error:",
        data.message || "Collaboration error"
      );
    };

    const handleConnectError = (error) => {
      console.error("Code Socket Error:", error);
    };

    socket.on("connect", handleConnect);
    socket.on("code:joined", handleJoined);
    socket.on("code:updated", handleCodeUpdated);
    socket.on("code:error", handleCodeError);
    socket.on("connect_error", handleConnectError);

    socket.connect();

    return () => {
      socket.emit("code:leave", { requestId });

      socket.off("connect", handleConnect);
      socket.off("code:joined", handleJoined);
      socket.off("code:updated", handleCodeUpdated);
      socket.off("code:error", handleCodeError);
      socket.off("connect_error", handleConnectError);

      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [requestId]);

  // Send code changes
  function handleCodeChange(value) {
    const updatedCode = value || "";

    setCode(updatedCode);

    if (socketRef.current?.connected) {
      socketRef.current.emit("code:change", {
        requestId,
        code: updatedCode,
      });
    }
  }

  // Synchronize selected language
  function handleLanguageChange(value) {
    setLanguage(value);

    if (socketRef.current?.connected) {
      socketRef.current.emit("code:change", {
        requestId,
        code,
        language: value,
      });
    }
  }

  // Run code using backend execution API
  async function handleRun() {
    const token = localStorage.getItem("token");

    if (!token) {
      setExecutionError("Please login again to run your code.");
      return;
    }

    setLoading(true);
    setOutput("");
    setExecutionError("");

    try {
      const response = await fetch(`${API_URL}/api/code/run`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code,
          language,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Code execution failed.");
      }

      setOutput(
        data.output || "Code executed successfully. No output."
      );

      if (data.error) {
        setExecutionError(data.error);
      }
    } catch (error) {
      console.error("Code Execution Error:", error);

      setExecutionError(
        error.message || "Unable to execute code."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="editor-panel">
      <div className="editor-header">
        <select
          className="code-language-select"
          value={language}
          onChange={(e) => handleLanguageChange(e.target.value)}
          disabled={loading}
        >
          {languages.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <button
          className="run-btn"
          onClick={handleRun}
          disabled={loading}
        >
          {loading ? "Running..." : "▶ Run"}
        </button>
      </div>

      <div className="editor-body">
        <Editor
          height="100%"
          language={language}
          value={code}
          onChange={handleCodeChange}
          theme="vs-dark"
          options={{
            fontSize: 14,
            minimap: { enabled: false },
            automaticLayout: true,
            scrollBeyondLastLine: false,
          }}
        />
      </div>

      <div className="output-panel">
        <h3>Output</h3>

        {loading && <p>Executing your code...</p>}

        {output && <pre>{output}</pre>}

        {executionError && (
          <pre className="execution-error">
            {executionError}
          </pre>
        )}

        {!loading && !output && !executionError && (
          <pre>Output will appear here...</pre>
        )}
      </div>
    </section>
  );
}

export default CodeEditor;
