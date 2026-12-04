import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Home, Sprout, CloudSun, History, Bell, ChevronDown, User } from "lucide-react";
import SillonLogo from "./SillonLogo";
import { CURRENT_USER } from "../data/mockData";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Tableau de bord", icon: Home },
  { to: "/parcelles", label: "Parcelles", icon: Sprout },
  { to: "/meteo", label: "Météo", icon: CloudSun },
  { to: "/historique", label: "Historique", icon: History },
];

export default function AppLayout() {
  const navigate = useNavigate();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <NavLink to="/">
            <SillonLogo variant="dark" size={34} />
          </NavLink>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button type="button" className="exploitation-select">
            <span>{CURRENT_USER.exploitation}</span>
            <ChevronDown size={16} />
          </button>

          <div className="topbar-right">
            <button
              type="button"
              className="user-pill"
              onClick={() => navigate("/profil")}
            >
              <span className="user-avatar">
                <User size={15} />
              </span>
              <span>{CURRENT_USER.shortName}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              aria-label="Notifications"
              onClick={() => navigate("/historique")}
            >
              <Bell size={19} />
              <span className="notif-dot" />
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}