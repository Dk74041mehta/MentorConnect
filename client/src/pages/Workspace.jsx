
import { useState } from "react";
import { useParams } from "react-router-dom";

import Navbar from "../components/Navbar";
import BackendStatus from "../components/BackendStatus";
import CodeEditor from "../components/CodeEditor";
import VideoPanel from "../components/VideoPanel";
import ChatPanel from "../components/ChatPanel";

import "./Workspace.css";

function Workspace() {
  const { requestId } = useParams();
  const [chatOpen, setChatOpen] = useState(false);

  const currentUser = JSON.parse(localStorage.getItem("user") || "null");
  const currentUserRole = currentUser?.role?.toUpperCase();

  const toggleChat = () => {
    setChatOpen((previous) => !previous);
  };

  return (
    <div className="app workspace-app">
      <Navbar />
      <BackendStatus />

      <main className="workspace-page">
        <div className="workspace-main-container">

          {/* LEFT: CODE EDITOR + OUTPUT */}
          <section className="workspace-editor-section">
            <div className="workspace-section-heading">
              <div>
                <h2>Code Editor</h2>
                <span>Live Collaboration</span>
              </div>
            </div>

            <div className="workspace-editor-content">
              <CodeEditor requestId={requestId} />
            </div>
          </section>

          {/* RIGHT: MENTOR + STUDENT VIDEO */}
          <section className="workspace-video-section">
            <div className="workspace-section-heading">
              <div>
                <h2>Live Mentorship</h2>
                <span>Video Session</span>
              </div>
            </div>

            <div className="workspace-video-content">
              <VideoPanel
                requestId={requestId}
                currentUserRole={currentUserRole}
                chatOpen={chatOpen}
                onToggleChat={toggleChat}
              />
            </div>
          </section>

        </div>

        {/* EXISTING CHAT POPUP */}
        {chatOpen && (
          <div className="workspace-chat-popup">
            <div className="workspace-chat-popup-header">
              <div>
                <h3>Messages</h3>
                <span>Mentorship Chat</span>
              </div>

              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Close chat"
              >
                ✕
              </button>
            </div>

            <div className="workspace-chat-popup-body">
              <ChatPanel
                requestId={requestId}
                currentUserRole={currentUserRole}
              />
            </div>
          </div>
        )}

      </main>
    </div>
  );
}

export default Workspace;
