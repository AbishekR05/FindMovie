import React, { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

function MicIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function MicOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
      <path d="M5 10v2a7 7 0 0 0 12 5" />
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function PhoneOffIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
      <line x1="22" y1="2" x2="2" y2="22" />
    </svg>
  );
}

const VoiceChat = ({ roomId, userName, socket: externalSocket }) => {
  const defaultHost = (typeof window !== "undefined" && window.location && window.location.hostname) ? window.location.hostname : "localhost";
  const socketUrl = process.env.REACT_APP_SOCKET_URL || `http://${defaultHost}:4000`;
  const socket = externalSocket || io(socketUrl);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const localStreamRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const peerConnectionRef = useRef(null);

  const joinRoom = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = "Microphone requires HTTPS or localhost.";
      console.error(msg);
      setError(msg);
      return;
    }

    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setError("Microphone access denied: " + (err && err.message));
      return;
    }

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });
    peerConnectionRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = event.streams[0];
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit("ice-candidate", { roomId, candidate: event.candidate });
      }
    };

    const onUserJoined = async () => {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit("offer", { roomId, offer });
    };

    const onOffer = async (data) => {
      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit("answer", { roomId, answer });
    };

    const onAnswer = async (data) => {
      await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
    };

    const onIce = async (candidate) => {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error("Error adding ICE candidate", err);
      }
    };

    socket.on("user-joined", onUserJoined);
    socket.on("offer", onOffer);
    socket.on("answer", onAnswer);
    socket.on("ice-candidate", onIce);

    socket.emit("join-room", roomId, userName);
    setJoined(true);
    setError(null);
    setIsMuted(false);
  };

  const leaveRoom = () => {
    try {
      try { socket.emit("leave-room", roomId, userName); } catch (e) {}

      try {
        socket.off("user-joined");
        socket.off("offer");
        socket.off("answer");
        socket.off("ice-candidate");
      } catch (e) {}

      if (peerConnectionRef.current) {
        try { peerConnectionRef.current.close(); } catch (e) {}
        peerConnectionRef.current = null;
      }

      if (localStreamRef.current) {
        try { localStreamRef.current.getTracks().forEach((t) => t.stop()); } catch (e) {}
        localStreamRef.current = null;
      }

      setJoined(false);
      setError(null);
      setIsMuted(false);
    } catch (e) {
      console.warn("leaveRoom cleanup error", e);
      setJoined(false);
    }
  };

  const toggleMute = () => {
    try {
      if (!localStreamRef.current) return;
      const tracks = localStreamRef.current.getAudioTracks();
      if (!tracks || tracks.length === 0) return;
      const newState = !isMuted;
      tracks.forEach((t) => { try { t.enabled = !newState; } catch (e) {} });
      setIsMuted(newState);
    } catch (e) {
      console.error("toggleMute error", e);
    }
  };

  useEffect(() => {
    return () => {
      try {
        socket.off("user-joined");
        socket.off("offer");
        socket.off("answer");
        socket.off("ice-candidate");
      } catch (e) {}
      if (peerConnectionRef.current) {
        try { peerConnectionRef.current.close(); } catch (e) {}
        peerConnectionRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
    };
  }, [socket]);

  return (
    <div className="voice-card">
      <div className="voice-header">
        <span className="voice-title">Voice Chat</span>
        <span className={`voice-pill ${joined ? (isMuted ? "muted" : "live") : ""}`}>
          {joined ? (isMuted ? "Muted" : "Live") : "Off"}
        </span>
      </div>

      {!joined ? (
        <button type="button" className="btn-secondary voice-join-btn" onClick={joinRoom}>
          <MicIcon />
          <span>Join Voice</span>
        </button>
      ) : (
        <div className="voice-controls">
          <button
            type="button"
            className={`btn-secondary voice-ctrl-btn ${isMuted ? "is-muted" : ""}`}
            onClick={toggleMute}
          >
            {isMuted ? <MicOffIcon /> : <MicIcon />}
            <span>{isMuted ? "Unmute" : "Mute"}</span>
          </button>
          <button
            type="button"
            className="btn-ghost voice-leave-btn"
            onClick={leaveRoom}
            aria-label="Leave voice chat"
          >
            <PhoneOffIcon />
            <span>Leave</span>
          </button>
        </div>
      )}

      {error && <div className="error-text">{error}</div>}
      <audio ref={remoteAudioRef} autoPlay />
    </div>
  );
};

export default VoiceChat;
