
import { useEffect, useState } from "react";
import socket from "../socket";

function ChatPanel({ requestId, currentUserRole }) {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const [chatJoined, setChatJoined] = useState(false);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token || !requestId) return;

    socket.auth = { token };

    const handleConnect = () => {
      setConnected(true);
      socket.emit("join-chat", { requestId });
    };

    const handleDisconnect = () => {
      setConnected(false);
      setChatJoined(false);
    };

    const handleHistory = (data) => {
      if (data.requestId !== requestId) return;

      setMessages(data.messages || []);
    };

    const handleJoined = (data) => {
      if (data.requestId !== requestId) return;

      setChatJoined(true);
      setError("");
    };

    const handleReceiveMessage = (data) => {
      if (data.requestId !== requestId) return;

      setMessages((previous) => {
        if (previous.some((msg) => msg.id === data.id)) {
          return previous;
        }

        return [...previous, data];
      });
    };

    const handleChatError = (data) => {
      setError(data.message || "Chat error occurred");
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("chat-history", handleHistory);
    socket.on("chat-joined", handleJoined);
    socket.on("receive-message", handleReceiveMessage);
    socket.on("chat-error", handleChatError);

    socket.connect();

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("chat-history", handleHistory);
      socket.off("chat-joined", handleJoined);
      socket.off("receive-message", handleReceiveMessage);
      socket.off("chat-error", handleChatError);

      socket.disconnect();
    };
  }, [requestId, token]);

  const handleSend = (e) => {
    e.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || !chatJoined) return;

    socket.emit("send-message", {
      requestId,
      text: trimmedMessage,
    });

    setMessage("");
  };

  return (
    <section className="chat-panel">
      <div className="chat-header">
        <h3>💬 Chat</h3>
        <span>{connected ? "Online" : "Connecting..."}</span>
      </div>

      {error && <p className="mentor-error">{error}</p>}

      <div className="chat-messages">
        {!chatJoined && (
          <p className="empty-chat">
            Connecting to your private chat...
          </p>
        )}

        {chatJoined && messages.length === 0 && (
          <p className="empty-chat">
            No messages yet. Start a conversation!
          </p>
        )}

        {messages.map((msg) => {
          const isOwnMessage = msg.senderRole === currentUserRole;

          return (
            <div
              className={`message ${
                isOwnMessage ? "own-message" : "other-message"
              }`}
              key={msg.id}
            >
              <strong>
                {isOwnMessage
                  ? "You"
                  : msg.senderRole === "MENTOR"
                    ? "Mentor"
                    : "Student"}
              </strong>

              <p>{msg.text}</p>

              <small>
                {new Date(msg.sentAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
            </div>
          );
        })}
      </div>

      <form className="chat-input-area" onSubmit={handleSend}>
        <input
          type="text"
          placeholder={
            chatJoined ? "Type a message..." : "Connecting to chat..."
          }
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          disabled={!chatJoined}
          maxLength={2000}
        />

        <button
          type="submit"
          disabled={!chatJoined || !message.trim()}
        >
          ➤
        </button>
      </form>
    </section>
  );
}

export default ChatPanel;
