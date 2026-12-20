
import { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";

import { AuthContext } from "../context/AuthContext";
import Navbar from "../components/Navbar";

import "./Profile.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

function Profile() {
  const { user, updateUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const [name, setName] = useState(() => user?.name || "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setMessage("");
      setError("");

      const token = localStorage.getItem("token");

      if (!token) {
        throw new Error("Please login again to update your profile.");
      }

      const response = await fetch(`${API_URL}/api/auth/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: name.trim() }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to update profile");
      }

      const updatedUser = data.user || data.updatedUser || {
        ...user,
        name: name.trim(),
      };

      updateUser(updatedUser);
      setMessage("Your profile has been updated successfully!");
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Unable to connect to the server. Please try again later."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <Navbar />

      <main className="profile-page">
        <div className="profile-container">
          <div className="profile-heading">
            <span className="profile-eyebrow">ACCOUNT SETTINGS</span>
            <h1>My Profile</h1>
            <p>Manage your personal information and account details.</p>
          </div>

          <section className="profile-card">
            <div className="profile-card-header">
              <div className="profile-avatar">
                {name?.charAt(0)?.toUpperCase() || "U"}
              </div>

              <div>
                <h2>{user?.name || "User"}</h2>
                <span className="profile-role-badge">
                  {user?.role || "STUDENT"}
                </span>
              </div>
            </div>

            <div className="profile-divider" />

            <form onSubmit={handleSubmit}>
              <div className="profile-info-grid">
                <div className="profile-info-item">
                  <span className="profile-field-label">Email Address</span>
                  <div className="profile-info-value">
                    {user?.email || "Not available"}
                  </div>
                </div>

                <div className="profile-info-item">
                  <span className="profile-field-label">Account Role</span>
                  <div className="profile-info-value">
                    {user?.role || "STUDENT"}
                  </div>
                </div>
              </div>

              <div className="profile-divider" />

              <div className="profile-form-group">
                <label htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                  minLength={2}
                />
              </div>

              {message && (
                <div className="profile-message profile-success">
                  {message}
                </div>
              )}

              {error && (
                <div className="profile-message profile-error">
                  {error}
                </div>
              )}

              <div className="profile-actions">
                <button
                  type="button"
                  className="profile-cancel-btn"
                  onClick={() =>
                    navigate(
                      user?.role === "MENTOR" ? "/mentor" : "/student"
                    )
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="profile-save-btn"
                  disabled={loading || !name.trim()}
                >
                  {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </section>

          <p className="profile-footer-note">
            Your account information is securely managed by MentorConnect.
          </p>
        </div>
      </main>
    </div>
  );
}

export default Profile;
