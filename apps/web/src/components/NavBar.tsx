import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { MusicToggle } from "./MusicToggle";
import { SfxToggle } from "./SfxToggle";
import { InstallAppButton } from "./InstallAppButton";

export function NavBar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const showBack = location.pathname !== "/";
  return (
    <header className="nav">
      <div className="nav-inner">
        {showBack && <button className="mobile-back" aria-label="Go back" onClick={() => navigate(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5" /><path d="m11 6-6 6 6 6" /></svg></button>}
        <Link to="/" className="brand">BOJU BOJU: Hunt &amp; Seek</Link>
        <nav className="nav-links">
          <MusicToggle />
          <SfxToggle />
          <InstallAppButton />
          <NavLink to="/">Home</NavLink>
          <NavLink to="/play">Practice</NavLink>
          {user ? (
            <>
              <NavLink to="/lobby">Lobby</NavLink>
              <NavLink to="/profile">Profile</NavLink>
              {(user.role === "admin" || user.role === "moderator") && <NavLink to="/admin">Admin</NavLink>}
              <button className="link-btn" onClick={() => void logout()}>Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/signin">Sign In</NavLink>
              <NavLink to="/signup">Sign Up</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
