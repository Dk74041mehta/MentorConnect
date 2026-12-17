
import { useEffect, useRef, useState } from "react";
import videoSocket from "../videoSocket";
import "./VideoPanel.css";

function VideoPanel({
  requestId,
  currentUserRole,
  chatOpen,
  onToggleChat,
}) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const localStreamRef = useRef(null);
  const peerConnections = useRef(new Map());
  const pendingCandidates = useRef(new Map());
  const cameraEnabledRef = useRef(false);

  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [cameraAvailable, setCameraAvailable] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [micAvailable, setMicAvailable] = useState(false);

  const [remoteCameraEnabled, setRemoteCameraEnabled] = useState(false);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");
  const currentUser = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const localLabel =
    currentUserRole === "MENTOR" ? "Mentor" : "Student";

  const remoteLabel =
    currentUserRole === "MENTOR" ? "Student" : "Mentor";

  const localInitial =
    currentUser?.name?.trim()?.charAt(0)?.toUpperCase() ||
    localLabel.charAt(0);

  const remoteInitial = remoteLabel.charAt(0).toUpperCase();

  // CAMERA AND MICROPHONE PERMISSIONS
  useEffect(() => {
    let active = true;

    async function startMedia() {
      const stream = new MediaStream();

      // CAMERA
      try {
        const cameraStream =
          await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });

        cameraStream.getVideoTracks().forEach((track) => {
          stream.addTrack(track);
        });

        if (active) {
          setCameraAvailable(true);
          setCameraEnabled(true);
          cameraEnabledRef.current = true;
        }
      } catch (err) {
        console.warn("Camera unavailable:", err);

        if (active) {
          setCameraAvailable(false);
          setCameraEnabled(false);
          cameraEnabledRef.current = false;
        }
      }

      // MICROPHONE
      try {
        const micStream =
          await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: true,
          });

        micStream.getAudioTracks().forEach((track) => {
          stream.addTrack(track);
        });

        if (active) {
          setMicAvailable(true);
          setMicEnabled(true);
        }
      } catch (err) {
        console.warn("Microphone unavailable:", err);

        if (active) {
          setMicAvailable(false);
          setMicEnabled(false);
        }
      }

      if (!active) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
    }

    startMedia();

    return () => {
      active = false;

      localStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;
    };
  }, []);

  // LOCAL VIDEO
  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  // REMOTE VIDEO
  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream || null;
    }
  }, [remoteStream]);

  // WEBRTC CONNECTION
  useEffect(() => {
    if (!requestId || !localStream || !token) return;

    const connections = peerConnections.current;
    const candidateQueue = pendingCandidates.current;

    const sendSignal = (targetSocketId, signal) => {
      videoSocket.emit("video:signal", {
        requestId,
        targetSocketId,
        signal,
      });
    };

    const sendCameraState = (peerId) => {
      sendSignal(peerId, {
        type: "camera-state",
        enabled: cameraEnabledRef.current,
      });
    };

    const createPeerConnection = (peerId) => {
      if (connections.has(peerId)) {
        return connections.get(peerId);
      }

      const peer = new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
        ],
      });

      ["video", "audio"].forEach((kind) => {
        const track = localStream
          .getTracks()
          .find((item) => item.kind === kind);

        if (track) {
          peer.addTrack(track, localStream);
        } else {
          peer.addTransceiver(kind, {
            direction: "recvonly",
          });
        }
      });

      peer.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(peerId, {
            type: "ice",
            candidate: event.candidate,
          });
        }
      };

      peer.ontrack = (event) => {
        if (event.streams[0]) {
          setRemoteStream(event.streams[0]);
        }
      };

      connections.set(peerId, peer);

      return peer;
    };

    const createOffer = async (peerId) => {
      try {
        const peer = createPeerConnection(peerId);
        const offer = await peer.createOffer();

        await peer.setLocalDescription(offer);

        sendSignal(peerId, {
          type: "offer",
          sdp: peer.localDescription,
        });

        sendCameraState(peerId);
      } catch (err) {
        console.error("Offer Error:", err);
        setError("Unable to start video connection.");
      }
    };

    const addPendingCandidates = async (peer, peerId) => {
      const candidates = candidateQueue.get(peerId) || [];

      for (const candidate of candidates) {
        await peer.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
      }

      candidateQueue.delete(peerId);
    };

    const handleSignal = async (data) => {
      if (data.requestId !== requestId) return;

      try {
        const { fromSocketId, signal } = data;

        if (signal.type === "camera-state") {
          setRemoteCameraEnabled(signal.enabled);
          return;
        }

        if (signal.type === "offer") {
          const peer = createPeerConnection(fromSocketId);

          await peer.setRemoteDescription(
            new RTCSessionDescription(signal.sdp)
          );

          await addPendingCandidates(peer, fromSocketId);

          const answer = await peer.createAnswer();

          await peer.setLocalDescription(answer);

          sendSignal(fromSocketId, {
            type: "answer",
            sdp: peer.localDescription,
          });

          sendCameraState(fromSocketId);
        }

        if (signal.type === "answer") {
          const peer = connections.get(fromSocketId);

          if (!peer) return;

          await peer.setRemoteDescription(
            new RTCSessionDescription(signal.sdp)
          );

          await addPendingCandidates(peer, fromSocketId);
        }

        if (signal.type === "ice") {
          const peer = connections.get(fromSocketId);

          if (peer?.remoteDescription) {
            await peer.addIceCandidate(
              new RTCIceCandidate(signal.candidate)
            );
          } else {
            const candidates =
              candidateQueue.get(fromSocketId) || [];

            candidates.push(signal.candidate);

            candidateQueue.set(fromSocketId, candidates);
          }
        }
      } catch (err) {
        console.error("Signal Handling Error:", err);
        setError("Video connection error occurred.");
      }
    };

    const handleExistingPeers = (data) => {
      if (data.requestId !== requestId) return;

      (data.peers || []).forEach((peerId) => {
        createOffer(peerId);
      });
    };

    const handlePeerJoined = (data) => {
      if (data.requestId !== requestId) return;
    };

    const handlePeerLeft = (data) => {
      if (data.requestId !== requestId) return;

      const peer = connections.get(data.peerId);

      if (peer) {
        peer.close();
        connections.delete(data.peerId);
      }

      candidateQueue.delete(data.peerId);

      setRemoteStream(null);
      setRemoteCameraEnabled(false);
    };

    const handleVideoError = (data) => {
      setError(data.message || "Video call error");
    };

    const handleConnect = () => {
      videoSocket.emit("video:join", { requestId });
    };

    videoSocket.auth = { token };

    videoSocket.on("connect", handleConnect);
    videoSocket.on(
      "video:existing-peers",
      handleExistingPeers
    );
    videoSocket.on(
      "video:peer-joined",
      handlePeerJoined
    );
    videoSocket.on("video:signal", handleSignal);
    videoSocket.on("video:peer-left", handlePeerLeft);
    videoSocket.on("video:error", handleVideoError);

    videoSocket.connect();

    return () => {
      videoSocket.off("connect", handleConnect);
      videoSocket.off(
        "video:existing-peers",
        handleExistingPeers
      );
      videoSocket.off(
        "video:peer-joined",
        handlePeerJoined
      );
      videoSocket.off("video:signal", handleSignal);
      videoSocket.off("video:peer-left", handlePeerLeft);
      videoSocket.off("video:error", handleVideoError);

      videoSocket.emit("video:leave", { requestId });
      videoSocket.disconnect();

      connections.forEach((peer) => peer.close());

      connections.clear();
      candidateQueue.clear();
    };
  }, [requestId, localStream, token]);

  // TOGGLE CAMERA
  const toggleCamera = () => {
    const track =
      localStreamRef.current?.getVideoTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;

    cameraEnabledRef.current = track.enabled;
    setCameraEnabled(track.enabled);

    peerConnections.current.forEach((peer, peerId) => {
      videoSocket.emit("video:signal", {
        requestId,
        targetSocketId: peerId,
        signal: {
          type: "camera-state",
          enabled: track.enabled,
        },
      });
    });
  };

  // TOGGLE MICROPHONE
  const toggleMic = () => {
    const track =
      localStreamRef.current?.getAudioTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;
    setMicEnabled(track.enabled);
  };

  // LEAVE CALL
  const leaveCall = () => {
    videoSocket.emit("video:leave", { requestId });

    peerConnections.current.forEach((peer) => {
      peer.close();
    });

    peerConnections.current.clear();
    pendingCandidates.current.clear();

    setRemoteStream(null);
    setRemoteCameraEnabled(false);
  };

  // LOCAL PARTICIPANT CONTROLS
  const renderControls = () => (
    <div className="video-controls">

      {/* MICROPHONE */}
      <button
        type="button"
        className={`video-control-btn ${
          !micEnabled ? "video-control-disabled" : ""
        }`}
        onClick={toggleMic}
        disabled={!micAvailable}
      >
        {micEnabled ? "Mic On" : "Mic Off"}
      </button>

      {/* CAMERA */}
      <button
        type="button"
        className={`video-control-btn ${
          !cameraEnabled ? "video-control-disabled" : ""
        }`}
        onClick={toggleCamera}
        disabled={!cameraAvailable}
      >
        {cameraEnabled ? "Camera On" : "Camera Off"}
      </button>

      {/* EXISTING MESSAGES BUTTON */}
      <button
        type="button"
        className={`video-control-btn video-messages-btn ${
          chatOpen ? "video-messages-active" : ""
        }`}
        onClick={onToggleChat}
        aria-expanded={chatOpen}
        aria-label={chatOpen ? "Close messages" : "Open messages"}
      >
        💬 Messages
      </button>

      {/* LEAVE CALL */}
      <button
        type="button"
        className="video-control-btn video-leave-btn"
        onClick={leaveCall}
        disabled={!localStream}
      >
        Leave Call
      </button>

    </div>
  );

  return (
    <section className="video-panel">
      <div className="video-participants">

        {/* REMOTE PARTICIPANT */}
        <div className="video-card">
          <div className="video-screen">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{
                display:
                  remoteStream && remoteCameraEnabled
                    ? "block"
                    : "none",
              }}
            />

            {(!remoteStream || !remoteCameraEnabled) && (
              <div className="video-camera-off">
                <span className="video-camera-initial">
                  {remoteInitial}
                </span>
              </div>
            )}

            <div className="video-name-overlay">
              {remoteLabel}
            </div>
          </div>
        </div>

        {/* LOCAL PARTICIPANT */}
        <div className="video-card">
          <div className="video-screen">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              style={{
                display:
                  cameraAvailable && cameraEnabled
                    ? "block"
                    : "none",
              }}
            />

            {(!cameraAvailable || !cameraEnabled) && (
              <div className="video-camera-off">
                <span className="video-camera-initial">
                  {localInitial}
                </span>
              </div>
            )}

            <div className="video-name-overlay">
              {localLabel}
            </div>
          </div>

          {renderControls()}
        </div>

      </div>

      {error && (
        <div className="video-error">
          {error}
        </div>
      )}
    </section>
  );
}

export default VideoPanel;
