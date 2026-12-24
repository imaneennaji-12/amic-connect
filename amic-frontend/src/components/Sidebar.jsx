import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutGrid,
  Activity,
  ChevronDown,
  Calendar,
  BookOpen,
  Video,
  ListChecks,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logoWhite from "../assets/logo.png";
import "./Sidebar.css";

export default function Sidebar({
  mobileOpen = false,
  onMobileClose = () => {},
}) {
  const [activitiesOpen, setActivitiesOpen] = useState(true);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const { admin, logout } = useAuth();

  const initials = admin
    ? `${admin.first_name?.[0] ?? ""}${admin.last_name?.[0] ?? ""}`.toUpperCase()
    : "AM";

  const adminName = admin
    ? `${admin.first_name ?? ""} ${admin.last_name ?? ""}`.trim()
    : "Admin AMIC";

  const closeMobileMenu = () => {
    onMobileClose();
    setUserMenuOpen(false);
  };

  const handleLogout = () => {
    closeMobileMenu();
    logout();
  };

  const sidebarClass = [
    "sidebar",
    collapsed ? "sidebar-collapsed" : "",
    mobileOpen ? "sidebar-mobile-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <aside className={sidebarClass}>
      <div className="sidebar-brand">
        <div className="sidebar-brand-logo">
          <img src={logoWhite} alt="AMIC" />
        </div>

        {!collapsed && (
          <div className="sidebar-brand-text">
            <strong>AMIC</strong>
            <span>Back-Office</span>
          </div>
        )}

        <button
          type="button"
          className="sidebar-mobile-close"
          onClick={closeMobileMenu}
          aria-label="Fermer le menu"
        >
          <X size={21} />
        </button>
      </div>

      {!collapsed && (
        <div className="sidebar-session">
          <span className="sidebar-session-dot" />
          <span>Session active</span>
        </div>
      )}

      <nav className="sidebar-nav">
        {!collapsed && <div className="sidebar-section-title">PILOTAGE</div>}

        <NavLink
          to="/dashboard"
          title={collapsed ? "Dashboard" : undefined}
          onClick={closeMobileMenu}
          className={({ isActive }) =>
            `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
          }
        >
          <LayoutGrid size={18} />
          {!collapsed && <span>Dashboard</span>}
        </NavLink>

        <button
          type="button"
          title={collapsed ? "Activités" : undefined}
          className={`sidebar-link sidebar-link-toggle ${
            activitiesOpen ? "sidebar-link-parent-open" : ""
          }`}
          onClick={() => {
            if (collapsed) {
              setCollapsed(false);
              setActivitiesOpen(true);
            } else {
              setActivitiesOpen((value) => !value);
            }
          }}
        >
          <Activity size={18} />

          {!collapsed && (
            <>
              <span>Activités</span>
              <ChevronDown
                size={16}
                className={`sidebar-chevron ${
                  activitiesOpen ? "sidebar-chevron-open" : ""
                }`}
              />
            </>
          )}
        </button>

        {activitiesOpen && !collapsed && (
          <div className="sidebar-submenu">
            <NavLink
              to="/activities"
              end
              onClick={closeMobileMenu}
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <ListChecks size={16} />
              <span>Toutes</span>
            </NavLink>

            <NavLink
              to="/activities/events"
              onClick={closeMobileMenu}
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <Calendar size={16} />
              <span>Événements</span>
            </NavLink>

            <NavLink
              to="/activities/trainings"
              onClick={closeMobileMenu}
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <BookOpen size={16} />
              <span>Formations</span>
            </NavLink>

            <NavLink
              to="/activities/webinars"
              onClick={closeMobileMenu}
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <Video size={16} />
              <span>Webinaires</span>
            </NavLink>
          </div>
        )}
      </nav>

      <button
        type="button"
        className="sidebar-collapse-btn"
        onClick={() => {
          setCollapsed((value) => !value);
          setUserMenuOpen(false);
        }}
        title={collapsed ? "Ouvrir le menu" : "Réduire le menu"}
      >
        {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
      </button>

      <div className="sidebar-user-wrapper">
        {userMenuOpen && !collapsed && (
          <div className="sidebar-user-menu">
            <button
              type="button"
              onClick={handleLogout}
              className="sidebar-logout-button"
            >
              <LogOut size={16} />
              <span>Se déconnecter</span>
            </button>
          </div>
        )}

        <button
          type="button"
          title={collapsed ? adminName : undefined}
          className={`sidebar-user ${userMenuOpen ? "sidebar-user-open" : ""}`}
          onClick={() => {
            if (collapsed) {
              setCollapsed(false);
              return;
            }

            setUserMenuOpen((value) => !value);
          }}
        >
          <div className="sidebar-user-avatar">{initials}</div>

          {!collapsed && (
            <>
              <div className="sidebar-user-info">
                <strong>{adminName}</strong>
                <span>Administrateur</span>
              </div>

              <ChevronDown
                size={15}
                className={`sidebar-user-chevron ${
                  userMenuOpen ? "sidebar-user-chevron-open" : ""
                }`}
              />
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
