import { Link } from "react-router-dom";
import { LayoutDashboard, Lock } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Navbar() {
  const { isAuthenticated } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          theblog<span>.</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          <Link to="/">Journal</Link>
          <a href="/#articles">Articles</a>
          <a href="/#about">About</a>
        </nav>

        {isAuthenticated ? (
          <Link to="/admin/dashboard" className="admin-link">
            <LayoutDashboard size={15} />
            Dashboard
          </Link>
        ) : (
          <Link to="/admin/login" className="admin-link">
            <Lock size={14} />
            Admin
          </Link>
        )}
      </div>
    </header>
  );
}

export default Navbar;
