
import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function SessionHistory() {
  const [requests, setRequests] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    async function fetchSessionHistory() {
      try {
        const token = localStorage.getItem("token");
        const user = JSON.parse(localStorage.getItem("user") || "null");

        if (!token || !user) {
          throw new Error("Please login again.");
        }

        const headers = {
          Authorization: `Bearer ${token}`,
        };

        const requestsUrl =
          user.role === "STUDENT"
            ? `${API_URL}/api/mentorship/my-requests`
            : `${API_URL}/api/mentorship`;

        const requestResponse = await fetch(requestsUrl, { headers });

        const requestData = await requestResponse.json().catch(() => ({}));

        if (!requestResponse.ok) {
          throw new Error(
            requestData.message || "Unable to fetch mentorships"
          );
        }

        const acceptedRequests = (requestData.requests || []).filter(
          (request) => request.status === "ACCEPTED"
        );

        if (ignore) return;

        setRequests(acceptedRequests);

        const historyResults = await Promise.all(
          acceptedRequests.map(async (request) => {
            const response = await fetch(
              `${API_URL}/api/sessions/${request.id}`,
              { headers }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
              throw new Error(
                data.message || "Unable to fetch session history"
              );
            }

            return {
              request,
              sessions: data.sessions || [],
            };
          })
        );

        if (!ignore) {
          setHistory(historyResults);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.message === "Failed to fetch"
              ? "Unable to connect to the server. Please try again later."
              : err.message || "Something went wrong"
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchSessionHistory();

    return () => {
      ignore = true;
    };
  }, []);

  const getOtherPerson = (request) => {
    const user = JSON.parse(localStorage.getItem("user") || "null");

    if (user?.role === "STUDENT") {
      return request.mentor?.name || "Mentor";
    }

    return request.student?.name || "Student";
  };

  const totalSessions = history.reduce(
    (total, item) => total + item.sessions.length,
    0
  );

  const completedSessions = history.reduce(
    (total, item) =>
      total +
      item.sessions.filter((session) => session.status === "COMPLETED")
        .length,
    0
  );

  const activeSessions = history.reduce(
    (total, item) =>
      total +
      item.sessions.filter((session) => session.status === "ACTIVE").length,
    0
  );

  return (
    <div className="app">
      <Navbar />

      <main className="dashboard-container">
        <section className="mentor-requests-section">
          <div className="mentor-requests-header">
            <div>
              <h1>Session History</h1>
              <p>View your previous and ongoing mentorship sessions.</p>
            </div>
          </div>

          {loading && <p>Loading session history...</p>}

          {error && <p className="mentor-error">{error}</p>}

          {!loading && !error && (
            <>
              <div className="student-stats">
                <div className="dashboard-card">
                  <span>Total Sessions</span>
                  <h2>{totalSessions}</h2>
                </div>

                <div className="dashboard-card">
                  <span>Completed Sessions</span>
                  <h2>{completedSessions}</h2>
                </div>

                <div className="dashboard-card">
                  <span>Active Sessions</span>
                  <h2>{activeSessions}</h2>
                </div>
              </div>

              {requests.length === 0 ? (
                <p>No accepted mentorships found yet.</p>
              ) : totalSessions === 0 ? (
                <p>No sessions have been started yet.</p>
              ) : (
                <div className="active-chats-list">
                  {history.map(({ request, sessions }) => (
                    <div className="active-chat-card" key={request.id}>
                      <h3>{getOtherPerson(request)}</h3>

                      {sessions.length === 0 ? (
                        <p>No sessions started for this mentorship.</p>
                      ) : (
                        sessions.map((session) => (
                          <div
                            className="session-management"
                            key={session.id}
                          >
                            <h3>Mentorship Session</h3>

                            <p>
                              Status: <strong>{session.status}</strong>
                            </p>

                            <p>
                              Started:{" "}
                              {session.startedAt
                                ? new Date(
                                    session.startedAt
                                  ).toLocaleString("en-IN")
                                : "Not started"}
                            </p>

                            <p>
                              Ended:{" "}
                              {session.endedAt
                                ? new Date(
                                    session.endedAt
                                  ).toLocaleString("en-IN")
                                : "Not ended"}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default SessionHistory;
