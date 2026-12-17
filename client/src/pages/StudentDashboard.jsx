
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Navbar from "../components/Navbar";
import BackendStatus from "../components/BackendStatus";

import "./StudentDashboard.css";

function StudentDashboard() {
  const navigate = useNavigate();

  const [mentors, setMentors] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestingId, setRequestingId] = useState(null);
  const [requestMessage, setRequestMessage] = useState("");

  const token = localStorage.getItem("token");
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");

  useEffect(() => {
    let ignore = false;

    async function fetchDashboardData() {
      try {
        const headers = {
          Authorization: `Bearer ${token}`,
        };

        const [mentorResponse, requestResponse] = await Promise.all([
          fetch("http://localhost:5000/api/mentors", { headers }),
          fetch("http://localhost:5000/api/mentorship/my-requests", {
            headers,
          }),
        ]);

        const mentorData = await mentorResponse.json();
        const requestData = await requestResponse.json();

        if (!mentorResponse.ok) {
          throw new Error(mentorData.message || "Unable to fetch mentors");
        }

        if (!requestResponse.ok) {
          throw new Error(requestData.message || "Unable to fetch requests");
        }

        if (!ignore) {
          setMentors(mentorData.mentors || []);
          setRequests(requestData.requests || []);
        }
      } catch (err) {
        if (!ignore) setError(err.message);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchDashboardData();

    return () => {
      ignore = true;
    };
  }, [token]);

  const getMentorRequest = (mentorId) =>
    requests.find((request) => request.mentorId === mentorId);

  const sendRequest = async (mentorId) => {
    try {
      setRequestingId(mentorId);
      setRequestMessage("");

      const response = await fetch("http://localhost:5000/api/mentorship", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mentorId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to send request");
      }

      setRequests((previous) => [...previous, data.request]);
      setRequestMessage("Mentorship request sent successfully!");
    } catch (err) {
      setRequestMessage(err.message);
    } finally {
      setRequestingId(null);
    }
  };

  const getButtonLabel = (mentorId) => {
    const request = getMentorRequest(mentorId);

    if (!request) return "Connect";
    if (request.status === "PENDING") return "Request Sent";
    if (request.status === "ACCEPTED") return "Connected";
    if (request.status === "REJECTED") return "Connect Again";

    return "Connect";
  };

  const isButtonDisabled = (mentorId) => {
    const request = getMentorRequest(mentorId);

    return (
      requestingId === mentorId ||
      request?.status === "PENDING" ||
      request?.status === "ACCEPTED"
    );
  };

  const acceptedRequests = requests.filter(
    (request) => request.status === "ACCEPTED"
  );

  const pendingRequests = requests.filter(
    (request) => request.status === "PENDING"
  );

  return (
    <div className="app">
      <Navbar />
      <BackendStatus />

      <main className="student-dashboard">
        {/* Welcome Section */}
        <section className="student-hero">
          <div className="student-hero-content">
            <span className="student-eyebrow">STUDENT DASHBOARD</span>

            <h1>Welcome back, {currentUser?.name || "Student"}!</h1>

            <p>
              Continue your learning journey and connect with experienced
              mentors.
            </p>

            <button
              className="student-primary-btn"
              onClick={() =>
                document.getElementById("student-mentors")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
            >
              Explore Mentors <span>→</span>
            </button>
          </div>

          <div className="student-hero-art">
            <div className="student-art-icon">🎓</div>
            <div className="student-art-caption">
              <strong>Learn. Build. Grow.</strong>
              <span>Your mentorship journey starts here.</span>
            </div>
          </div>
        </section>

        {/* Dashboard Statistics */}
        <section className="student-stats">
          <div className="student-stat-card">
            <div className="student-stat-icon purple">🎓</div>
            <div>
              <span>My Mentors</span>
              <h2>{acceptedRequests.length}</h2>
              <p>Connected mentors</p>
            </div>
          </div>

          <div className="student-stat-card">
            <div className="student-stat-icon orange">⏳</div>
            <div>
              <span>Pending Requests</span>
              <h2>{pendingRequests.length}</h2>
              <p>Awaiting response</p>
            </div>
          </div>

          <div className="student-stat-card">
            <div className="student-stat-icon green">📚</div>
            <div>
              <span>Accepted Mentorships</span>
              <h2>{acceptedRequests.length}</h2>
              <p>Ready to collaborate</p>
            </div>
          </div>
        </section>

        {/* Discover + Your Learning Side by Side */}
        <div className="student-dashboard-columns">

          {/* Discover Mentors - Left */}
          <section className="student-content-section" id="student-mentors">
            <div className="student-section-heading">
              <div>
                <span className="student-eyebrow">DISCOVER</span>
                <h2>Find Your Mentor</h2>
                <p>
                  Choose a mentor and take the next step in your learning.
                </p>
              </div>
            </div>

            {requestMessage && (
              <div className="student-success-message">
                {requestMessage}
              </div>
            )}

            {error && <p className="mentor-error">{error}</p>}

            {loading ? (
              <p className="student-loading">Loading mentors...</p>
            ) : mentors.length === 0 ? (
              <div className="student-empty-state">
                <span>🎓</span>
                <h3>No mentors available yet</h3>
                <p>Registered mentors will appear here.</p>
              </div>
            ) : (
              <div className="student-mentor-grid">
                {mentors.map((mentor) => {
                  const request = getMentorRequest(mentor.id);

                  return (
                    <article className="student-mentor-card" key={mentor.id}>
                      <div className="student-mentor-top">
                        <div className="student-mentor-avatar">🎓</div>
                        <span className="student-verified">Mentor</span>
                      </div>

                      <h3>{mentor.name}</h3>
                      <p className="student-mentor-email">{mentor.email}</p>

                      {request && (
                        <div className="student-request-status">
                          Request: <strong>{request.status}</strong>
                        </div>
                      )}

                      <button
                        className="student-connect-btn"
                        onClick={() => sendRequest(mentor.id)}
                        disabled={isButtonDisabled(mentor.id)}
                      >
                        {requestingId === mentor.id
                          ? "Sending..."
                          : getButtonLabel(mentor.id)}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Your Learning - Right */}
          <section className="student-content-section">
            <div className="student-section-heading">
              <div>
                <span className="student-eyebrow">YOUR LEARNING</span>
                <h2>My Active Mentorships</h2>
                <p>
                  Open your workspace to collaborate with your connected
                  mentors.
                </p>
              </div>
            </div>

            {acceptedRequests.length === 0 ? (
              <div className="student-empty-state">
                <span>📚</span>
                <h3>No active mentorships yet</h3>
                <p>
                  Once a mentor accepts your request, it will appear here.
                </p>
              </div>
            ) : (
              acceptedRequests.map((request) => (
                <div className="student-active-card" key={request.id}>
                  <div className="student-active-header">
                    <div className="student-mentor-avatar">🎓</div>

                    <div>
                      <h3>{request.mentor?.name || "Mentor"}</h3>
                      <p>Connected Mentor</p>
                    </div>

                    <span className="student-active-badge">Accepted</span>
                  </div>

                  <div className="student-workspace-summary">
                    <div>
                      <h4>Mentorship Workspace</h4>
                      <p>
                        Code editor, live video calling and real-time chat.
                      </p>
                    </div>

                    <button
                      className="student-primary-btn"
                      onClick={() => navigate(`/workspace/${request.id}`)}
                    >
                      Open Workspace →
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>

        </div>
      </main>
    </div>
  );
}

export default StudentDashboard;
