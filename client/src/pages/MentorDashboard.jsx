import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Navbar from "../components/Navbar";
import BackendStatus from "../components/BackendStatus";

import "./MentorDashboard.css";

function MentorDashboard() {
  const navigate = useNavigate();

  const [requests, setRequests] = useState([]);
  const [sessions, setSessions] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [sessionLoadingId, setSessionLoadingId] = useState(null);

  const currentUser = JSON.parse(localStorage.getItem("user") || "null");

  useEffect(() => {
    let ignore = false;

    async function fetchRequests() {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          "http://localhost:5000/api/mentorship",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to fetch requests");
        }

        if (ignore) return;

        const fetchedRequests = data.requests || [];
        setRequests(fetchedRequests);
        setError("");

        const accepted = fetchedRequests.filter(
          (request) => request.status === "ACCEPTED"
        );

        const sessionResults = await Promise.all(
          accepted.map(async (request) => {
            try {
              const sessionResponse = await fetch(
                `http://localhost:5000/api/sessions/${request.id}`,
                {
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                }
              );

              const sessionData = await sessionResponse.json();

              if (!sessionResponse.ok) {
                throw new Error(
                  sessionData.message || "Unable to fetch session"
                );
              }

              return [request.id, sessionData.sessions || []];
            } catch {
              return [request.id, []];
            }
          })
        );

        if (!ignore) {
          setSessions(Object.fromEntries(sessionResults));
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Something went wrong");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchRequests();

    return () => {
      ignore = true;
    };
  }, []);

  async function handleRequest(requestId, status) {
    try {
      setUpdatingId(requestId);
      setMessage("");
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `http://localhost:5000/api/mentorship/${requestId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update request");
      }

      setRequests((previous) =>
        previous.map((request) =>
          request.id === requestId
            ? { ...request, status: data.request.status }
            : request
        )
      );

      setMessage(
        status === "ACCEPTED"
          ? "Mentorship request accepted successfully!"
          : "Mentorship request rejected."
      );
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleSession(requestId, action) {
    try {
      setSessionLoadingId(requestId);
      setMessage("");
      setError("");

      const token = localStorage.getItem("token");

      const response = await fetch(
        `http://localhost:5000/api/sessions/${action}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ requestId }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Session operation failed");
      }

      setSessions((previous) => {
        const existing = previous[requestId] || [];
        const updatedSession = data.session;

        const alreadyExists = existing.some(
          (session) => session.id === updatedSession.id
        );

        const updatedSessions = alreadyExists
          ? existing.map((session) =>
              session.id === updatedSession.id
                ? updatedSession
                : session
            )
          : [...existing, updatedSession];

        return {
          ...previous,
          [requestId]: updatedSessions,
        };
      });

      setMessage(data.message || "Session updated successfully!");
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setSessionLoadingId(null);
    }
  }

  function getLatestSession(requestId) {
    const requestSessions = sessions[requestId] || [];

    const activeSession = requestSessions.find(
      (session) => session.status === "ACTIVE"
    );

    if (activeSession) return activeSession;

    return requestSessions.length > 0 ? requestSessions[0] : null;
  }

  const pendingRequests = requests.filter(
    (request) => request.status === "PENDING"
  );

  const acceptedRequests = requests.filter(
    (request) => request.status === "ACCEPTED"
  );

  const activeSessionsCount = acceptedRequests.filter(
    (request) => getLatestSession(request.id)?.status === "ACTIVE"
  ).length;

  return (
    <div className="app">
      <Navbar />
      <BackendStatus />

      <main className="mentor-dashboard">
        {/* HERO SECTION */}
        <section className="mentor-hero">
          <div className="mentor-hero-content">
            <span className="mentor-eyebrow">MENTOR DASHBOARD</span>

            <h1>
              Welcome back, {currentUser?.name || "Mentor"}!
            </h1>

            <p>
              Manage your student requests, guide learners and continue
              your mentorship sessions.
            </p>

            <button
              className="mentor-primary-btn"
              onClick={() =>
                document.getElementById("mentor-requests")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              View Student Requests <span>→</span>
            </button>
          </div>

          <div className="mentor-hero-art">
            <div className="mentor-art-icon">🎓</div>

            <div className="mentor-art-caption">
              <strong>Guide. Inspire. Grow.</strong>
              <span>Help students build their future.</span>
            </div>
          </div>
        </section>

        {/* DASHBOARD STATISTICS */}
        <section className="mentor-stats">
          <div className="mentor-stat-card">
            <div className="mentor-stat-icon purple">👨‍🎓</div>
            <div>
              <span>Pending Requests</span>
              <h2>{pendingRequests.length}</h2>
              <p>Awaiting your response</p>
            </div>
          </div>

          <div className="mentor-stat-card">
            <div className="mentor-stat-icon orange">🤝</div>
            <div>
              <span>Accepted Mentorships</span>
              <h2>{acceptedRequests.length}</h2>
              <p>Connected students</p>
            </div>
          </div>

          <div className="mentor-stat-card">
            <div className="mentor-stat-icon green">📚</div>
            <div>
              <span>Active Sessions</span>
              <h2>{activeSessionsCount}</h2>
              <p>Currently running</p>
            </div>
          </div>
        </section>

        {/* MESSAGES */}
        {error && <div className="mentor-error">{error}</div>}
        {message && <div className="mentor-success-message">{message}</div>}

        {/* TWO COLUMN DASHBOARD */}
        <div className="mentor-dashboard-columns">
          {/* STUDENT REQUESTS */}
          <section className="mentor-content-section" id="mentor-requests">
            <div className="mentor-section-heading">
              <div>
                <span className="mentor-eyebrow">STUDENT REQUESTS</span>
                <h2>Requests to Connect</h2>
                <p>Review and respond to students who want your guidance.</p>
              </div>
            </div>

            {loading ? (
              <div className="mentor-empty-state">
                <p>Loading student requests...</p>
              </div>
            ) : pendingRequests.length === 0 ? (
              <div className="mentor-empty-state">
                <span>📩</span>
                <h3>No pending requests</h3>
                <p>New student requests will appear here.</p>
              </div>
            ) : (
              <div className="mentor-request-grid">
                {pendingRequests.map((request) => (
                  <article className="mentor-request-card" key={request.id}>
                    <div className="mentor-request-top">
                      <div className="mentor-avatar">🎓</div>
                      <span className="mentor-pending-badge">Pending</span>
                    </div>

                    <h3>{request.student?.name || "Student"}</h3>

                    <p className="mentor-student-email">
                      {request.student?.email || "No email available"}
                    </p>

                    <div className="mentor-request-date">
                      Requested on:{" "}
                      {new Date(request.createdAt).toLocaleDateString("en-IN")}
                    </div>

                    <div className="mentor-request-actions">
                      <button
                        className="mentor-accept-btn"
                        onClick={() =>
                          handleRequest(request.id, "ACCEPTED")
                        }
                        disabled={updatingId === request.id}
                      >
                        {updatingId === request.id ? "Please wait..." : "Accept"}
                      </button>

                      <button
                        className="mentor-reject-btn"
                        onClick={() =>
                          handleRequest(request.id, "REJECTED")
                        }
                        disabled={updatingId === request.id}
                      >
                        Reject
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* ACTIVE MENTORSHIPS */}
          <section className="mentor-content-section">
            <div className="mentor-section-heading">
              <div>
                <span className="mentor-eyebrow">MY MENTORSHIPS</span>
                <h2>My Active Mentorships</h2>
                <p>Manage sessions and open your student workspace.</p>
              </div>
            </div>

            {loading ? (
              <div className="mentor-empty-state">
                <p>Loading mentorships...</p>
              </div>
            ) : acceptedRequests.length === 0 ? (
              <div className="mentor-empty-state">
                <span>🤝</span>
                <h3>No active mentorships yet</h3>
                <p>Accepted student requests will appear here.</p>
              </div>
            ) : (
              acceptedRequests.map((request) => {
                const latestSession = getLatestSession(request.id);
                const isActive = latestSession?.status === "ACTIVE";
                const isCompleted = latestSession?.status === "COMPLETED";

                return (
                  <article className="mentor-active-card" key={request.id}>
                    <div className="mentor-active-header">
                      <div className="mentor-avatar">🎓</div>

                      <div className="mentor-active-student">
                        <h3>{request.student?.name || "Student"}</h3>
                        <p>Connected Student</p>
                      </div>

                      <span className="mentor-accepted-badge">Accepted</span>
                    </div>

                    <div className="mentor-session-management">
                      <div className="mentor-session-heading">
                        <h4>Mentorship Session</h4>

                        <span
                          className={
                            isActive
                              ? "mentor-session-status active"
                              : "mentor-session-status"
                          }
                        >
                          {latestSession?.status || "NOT STARTED"}
                        </span>
                      </div>

                      {latestSession?.startedAt && (
                        <p>
                          Started:{" "}
                          {new Date(latestSession.startedAt).toLocaleString(
                            "en-IN"
                          )}
                        </p>
                      )}

                      {latestSession?.endedAt && (
                        <p>
                          Ended:{" "}
                          {new Date(latestSession.endedAt).toLocaleString(
                            "en-IN"
                          )}
                        </p>
                      )}

                      <button
                        className={
                          isActive
                            ? "mentor-session-btn end"
                            : "mentor-session-btn start"
                        }
                        onClick={() =>
                          handleSession(
                            request.id,
                            isActive ? "end" : "start"
                          )
                        }
                        disabled={sessionLoadingId === request.id}
                      >
                        {sessionLoadingId === request.id
                          ? "Please wait..."
                          : isActive
                            ? "End Session"
                            : isCompleted
                              ? "Start New Session"
                              : "Start Session"}
                      </button>
                    </div>

                    <div className="mentor-workspace-summary">
                      <div>
                        <h4>Mentorship Workspace</h4>
                        <p>Code editor, live video calling and real-time chat.</p>
                      </div>

                      <button
                        className="mentor-workspace-btn"
                        onClick={() => navigate(`/workspace/${request.id}`)}
                      >
                        Open Workspace <span>→</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default MentorDashboard;