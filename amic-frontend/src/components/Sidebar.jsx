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
  BarChart3,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logoWhite from "../assets/logo.png";
import "./Sidebar.css";

export default function Sidebar() {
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

  return (
    <aside className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}>
      {/* ==================== BRAND ==================== */}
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
      </div>

      {/* ==================== SESSION ==================== */}
      {!collapsed && (
        <div className="sidebar-session">
          <span className="sidebar-session-dot" />
          <span>Session active</span>
        </div>
      )}

      {/* ==================== NAVIGATION ==================== */}
      <nav className="sidebar-nav">
        {!collapsed && <div className="sidebar-section-title">PILOTAGE</div>}

        {/* Dashboard */}
        <NavLink
          to="/dashboard"
          title={collapsed ? "Dashboard" : undefined}
          className={({ isActive }) =>
            `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
          }
        >
          <LayoutGrid size={18} />
          {!collapsed && <span>Dashboard</span>}
        </NavLink>

        {/* Activités */}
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
              setActivitiesOpen((v) => !v);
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

        {/* Sous-menu */}
        {activitiesOpen && !collapsed && (
          <div className="sidebar-submenu">
            <NavLink
              to="/activities"
              end
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <ListChecks size={16} />
              <span>Toutes</span>
            </NavLink>

            <NavLink
              to="/activities/events"
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <Calendar size={16} />
              <span>Événements</span>
            </NavLink>

            <NavLink
              to="/activities/trainings"
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <BookOpen size={16} />
              <span>Formations</span>
            </NavLink>

            <NavLink
              to="/activities/webinars"
              className={({ isActive }) =>
                `sidebar-sublink ${isActive ? "sidebar-sublink-active" : ""}`
              }
            >
              <Video size={16} />
              <span>Webinaires</span>
            </NavLink>
          </div>
        )}

        {/* Rapports */}
      </nav>
      {/* ==================== BOUTON COLLAPSE ==================== */}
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
      {/* ==================== ADMIN ==================== */}
      <div className="sidebar-user-wrapper">
        {userMenuOpen && !collapsed && (
          <div className="sidebar-user-menu">
            <button
              type="button"
              onClick={logout}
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

            setUserMenuOpen((v) => !v);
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
