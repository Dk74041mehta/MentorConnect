
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth.jsx";

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const goToDashboard = () => {
    if (user?.role === "MENTOR") {
      navigate("/mentor");
    } else {
      navigate("/student");
    }
  };

  return (
    <header className="navbar">
      <div className="brand" onClick={goToDashboard}>
        <span className="logo">🎓</span>
        <h2>MentorConnect</h2>
      </div>

      <div className="navbar-user">
        <button
          className="profile-btn"
          onClick={() => navigate("/session-history")}
        >
          Session History
        </button>

        <button
          className="profile-btn"
          onClick={() => navigate("/profile")}
        >
          My Profile
        </button>

        <span>{user?.name}</span>

        <button className="leave-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </header>
  );
}

export default Navbar;
