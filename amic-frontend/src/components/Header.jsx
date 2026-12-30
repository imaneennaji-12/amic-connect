import { useState, useEffect, useRef } from "react";
import { Search, Bell, ChevronDown, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getDashboard } from "../api/dashboardApi";
import "./Header.css";

// Même logique que dans Activities.jsx : dérive le préfixe d'onglet
// à partir du chemin courant, pour que la recherche reste dans l'onglet
// où l'utilisateur se trouve au lieu de toujours repartir sur "Toutes".
function getActivitiesBasePath(pathname) {
  if (pathname.startsWith("/activities/events")) return "/activities/events";
  if (pathname.startsWith("/activities/trainings"))
    return "/activities/trainings";
  if (pathname.startsWith("/activities/webinars"))
    return "/activities/webinars";
  return "/activities";
}

export default function Header() {
  const { admin, logout } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [realtimeNotifications, setRealtimeNotifications] = useState([]);
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const searchValue = searchParams.get("search") || "";

  const profileRef = useRef(null);
  const notificationsRef = useRef(null);

  const initials = admin
    ? `${admin.first_name?.[0] ?? ""}${admin.last_name?.[0] ?? ""}`.toUpperCase()
    : "AM";

  const adminName = admin
    ? `${admin.first_name ?? ""} ${admin.last_name ?? ""}`.trim()
    : "Admin AMIC";

  /* =========================================================
     RESYNCHRONISATION DE LA RECHERCHE AVEC L'URL
     Si la query ?search= change ailleurs (navigation sidebar,
     retour arrière, recherche déclenchée depuis une autre page),
     le champ du header doit refléter l'état réel.
  ========================================================= */

  /* =========================================================
     NOTIFICATIONS — inscriptions en attente, réellement chargées
  ========================================================= */

  useEffect(() => {
    let isMounted = true;

    const loadNotifications = async () => {
      try {
        const data = await getDashboard();
        if (isMounted) {
          setNotificationCount(data?.stats?.pending_registrations ?? 0);
        }
      } catch (error) {
        console.error("Erreur chargement notifications :", error);
      } finally {
        if (isMounted) setNotificationsLoading(false);
      }
    };

    loadNotifications();
    const interval = setInterval(loadNotifications, 60000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);
  /* =========================================================
   NOTIFICATIONS EN TEMPS RÉEL — WEBSOCKET
========================================================= */

  useEffect(() => {
    const apiUrl = new URL(
      import.meta.env.VITE_API_URL ||
        (import.meta.env.PROD
          ? window.location.origin
          : `${window.location.protocol}//${window.location.hostname}:8000`),
    );
    const wsProtocol = apiUrl.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${wsProtocol}//${apiUrl.host}/ws/notifications`;
    let socket;
    let reconnectTimer;
    let reconnectDelay = 1000;
    let stopped = false;
    const seenRegistrationIds = new Set();

    const connect = () => {
      if (stopped) return;
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        if (stopped) {
          socket.close();
          return;
        }
        reconnectDelay = 1000;
      };

      socket.onmessage = (event) => {
        if (stopped) return;
        try {
          const notification = JSON.parse(event.data);
          if (notification.type !== "new_registration") return;

          const registrationId = notification.registration_id;
          if (registrationId != null) {
            if (seenRegistrationIds.has(registrationId)) return;
            seenRegistrationIds.add(registrationId);
            if (seenRegistrationIds.size > 500) {
              seenRegistrationIds.delete(seenRegistrationIds.values().next().value);
            }
          }

          setRealtimeNotifications((previous) => [notification, ...previous].slice(0, 50));
          setNotificationCount((previous) => previous + 1);
        } catch (error) {
          console.error("Erreur réception notification :", error);
        }
      };

      socket.onerror = () => {
        if (socket.readyState === WebSocket.OPEN) socket.close();
      };
      socket.onclose = () => {
        if (stopped) return;
        reconnectTimer = setTimeout(connect, reconnectDelay);
        reconnectDelay = Math.min(reconnectDelay * 2, 30000);
      };
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      if (socket?.readyState === WebSocket.OPEN) socket.close();
    };
  }, []);
  /* =========================================================
     FERMETURE DES MENUS AU CLIC EXTÉRIEUR
  ========================================================= */

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setMenuOpen(false);
      }

      if (
        notificationsRef.current &&
        !notificationsRef.current.contains(event.target)
      ) {
        setNotificationsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /* =========================================================
     TITRE DE PAGE
  ========================================================= */

  const getPageTitle = () => {
    const pathname = location.pathname;

    if (pathname === "/dashboard") return "Tableau de bord";
    if (pathname === "/activities") return "Toutes les activités";
    if (pathname === "/activities/events") return "Événements";
    if (pathname === "/activities/trainings") return "Formations";
    if (pathname === "/activities/webinars") return "Webinaires";
    if (pathname === "/reports") return "Rapports";
    if (pathname === "/activities/events/new") return "Créer une activité";

    if (/^\/activities\/events\/\d+\/edit$/.test(pathname)) {
      return "Modifier l'activité";
    }
    if (/^\/activities\/events\/\d+$/.test(pathname)) {
      return "Détail de l'événement";
    }
    if (/^\/activities\/trainings\/\d+\/edit$/.test(pathname)) {
      return "Modifier la formation";
    }
    if (/^\/activities\/trainings\/\d+$/.test(pathname)) {
      return "Détail de la formation";
    }
    if (/^\/activities\/webinars\/\d+\/edit$/.test(pathname)) {
      return "Modifier le webinaire";
    }
    if (/^\/activities\/webinars\/\d+$/.test(pathname)) {
      return "Détail du webinaire";
    }

    return "Tableau de bord";
  };

  const pageTitle = getPageTitle();

  /* =========================================================
     RECHERCHE — reste dans l'onglet d'activités courant
  ========================================================= */

  const handleSearch = (event) => {
    event.preventDefault();

    const value = searchValue.trim();
    const basePath = getActivitiesBasePath(location.pathname);

    if (!value) {
      navigate(basePath);
      return;
    }

    navigate(`${basePath}?search=${encodeURIComponent(value)}`);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Enter") {
      handleSearch(event);
    }
  };

  return (
    <header className="header">
      {/* TITRE */}
      <div className="header-page-title">
        <span className="header-page-title-bar"></span>
        <span>{pageTitle}</span>
      </div>

      {/* RECHERCHE */}
      <div className="header-search">
        <Search size={17} className="header-search-icon" />

        <input
          type="text"
          placeholder="Rechercher une activité..."
          aria-label="Rechercher une activité"
          value={searchValue}
          onChange={(e) => {
            const value = e.target.value;
            const basePath = getActivitiesBasePath(location.pathname);

            navigate(
              value
                ? `${basePath}?search=${encodeURIComponent(value)}`
                : basePath,
              { replace: true },
            );
          }}
          onKeyDown={handleSearchKeyDown}
        />

        {searchValue && (
          <button
            type="button"
            className="header-search-submit"
            onClick={handleSearch}
            aria-label="Lancer la recherche"
          >
            <Search size={15} />
          </button>
        )}
      </div>

      {/* ACTIONS */}
      <div className="header-actions">
        {/* NOTIFICATIONS */}
        <div className="header-notification-wrapper" ref={notificationsRef}>
          <button
            type="button"
            className="header-icon-btn"
            aria-label="Notifications"
            onClick={() => setNotificationsOpen((value) => !value)}
          >
            <Bell size={18} />

            {notificationCount > 0 && (
              <span className="header-badge">
                {notificationCount > 9 ? "9+" : notificationCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="header-notification-dropdown">
              <div className="header-notification-header">
                <strong>Notifications</strong>

                {notificationCount > 0 && (
                  <span>{notificationCount} en attente</span>
                )}
              </div>

              <div className="header-notification-divider" />

              {notificationsLoading ? (
                <div className="header-notification-empty">
                  <span>Chargement...</span>
                </div>
              ) : realtimeNotifications.length > 0 ? (
                <div className="header-notification-list">
                  {realtimeNotifications.map((notification, index) => (
                    <button
                      type="button"
                      className="header-notification-item"
                      key={notification.registration_id ?? index}
                      onClick={() => {
                        setNotificationsOpen(false);
                        navigate("/activities");
                      }}
                    >
                      <div className="header-notification-icon">
                        <Bell size={15} />
                      </div>

                      <div>
                        <strong>{notification.title}</strong>
                        <span>{notification.message}</span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : notificationCount === 0 ? (
                <div className="header-notification-empty">
                  <Bell size={20} />
                  <span>Aucune nouvelle notification</span>
                </div>
              ) : (
                <button
                  type="button"
                  className="header-notification-item"
                  onClick={() => {
                    setNotificationsOpen(false);
                    navigate("/activities");
                  }}
                >
                  <div className="header-notification-icon">
                    <Bell size={15} />
                  </div>

                  <div>
                    <strong>Inscriptions en attente</strong>
                    <span>
                      {notificationCount} inscription
                      {notificationCount > 1 ? "s" : ""} à confirmer.
                    </span>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>

        {/* PROFIL */}
        <div className="header-profile-wrapper" ref={profileRef}>
          <button
            type="button"
            className={`header-profile ${
              menuOpen ? "header-profile-open" : ""
            }`}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <span className="header-avatar">{initials}</span>

            <span className="header-profile-details">
              <strong className="header-profile-name">{adminName}</strong>

              <small>Administrateur</small>
            </span>

            <ChevronDown
              size={15}
              className={`header-profile-chevron ${
                menuOpen ? "header-profile-chevron-open" : ""
              }`}
            />
          </button>

          {menuOpen && (
            <div className="header-dropdown">
              <div className="header-dropdown-user">
                <span className="header-dropdown-avatar">{initials}</span>

                <div>
                  <strong>{adminName}</strong>
                  <span>Administrateur</span>
                </div>
              </div>

              <div className="header-dropdown-divider" />

              <button
                type="button"
                onClick={logout}
                className="header-logout-button"
              >
                <LogOut size={16} />
                <span>Se déconnecter</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
