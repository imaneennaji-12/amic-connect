import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  TrendingUp,
  CalendarDays,
  BookOpen,
  Video,
  FileText,
  Users,
  AlertTriangle,
  CircleCheck,
  Clock3,
  ArrowRight,
  RefreshCw,
  Plus,
  Activity,
  CheckCircle2,
  Wallet,
} from "lucide-react";

import ActivityTypeModal from "../components/ActivityTypeModal";
import { getDashboard } from "../api/dashboardApi";

import "./Dashboard.css";

export default function Dashboard() {
  const navigate = useNavigate();

  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  /* =========================================================
     CHARGEMENT
  ========================================================= */

  const loadDashboard = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const data = await getDashboard();

      setDashboard(data);
    } catch (err) {
      console.error("Erreur chargement dashboard :", err);

      setError("Impossible de charger les données du tableau de bord.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const initializeDashboard = async () => {
      await loadDashboard();
    };

    initializeDashboard();
  }, [loadDashboard]);

  /* =========================================================
     CRÉATION ACTIVITÉ
  ========================================================= */

  const handleSelectType = (type) => {
    setTypeModalOpen(false);

    if (type === "event") {
      navigate("/activities/events/new");
      return;
    }

    if (type === "training") {
      navigate("/activities/trainings/new");
      return;
    }

    if (type === "webinar") {
      navigate("/activities/webinars/new");
      return;
    }
  };

  /* =========================================================
     ROUTES ACTIVITÉS
  ========================================================= */

  const getActivityDetailRoute = (activity) => {
    switch (activity.type) {
      case "event":
        return `/activities/events/${activity.id}`;

      case "training":
        return `/activities/trainings/${activity.id}`;

      case "webinar":
        return `/activities/webinars/${activity.id}`;

      default:
        return "/activities";
    }
  };

  const getActivityEditRoute = (activity) => {
    switch (activity.type) {
      case "event":
        return `/activities/events/${activity.id}/edit`;

      case "training":
        return `/activities/trainings/${activity.id}/edit`;

      case "webinar":
        return `/activities/webinars/${activity.id}/edit`;

      default:
        return "/activities";
    }
  };

  /* =========================================================
     LABELS
  ========================================================= */

  const getTypeLabel = (type) => {
    switch (type) {
      case "event":
        return "Événement";

      case "training":
        return "Formation";

      case "webinar":
        return "Webinaire";

      default:
        return "Activité";
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case "event":
        return CalendarDays;

      case "training":
        return BookOpen;

      case "webinar":
        return Video;

      default:
        return Activity;
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case "draft":
        return "Brouillon";

      case "published":
        return "Publiée";

      case "completed":
        return "Terminée";

      default:
        return status || "—";
    }
  };

  /* =========================================================
     FORMATS
  ========================================================= */

  const formatDate = (dateString) => {
    if (!dateString) return "";

    return new Date(dateString).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (dateString) => {
    if (!dateString) return "";

    return new Date(dateString).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  /* =========================================================
     LOADING
  ========================================================= */

  if (loading) {
    return (
      <div className="dashboard-page dashboard-state-page">
        <div className="dashboard-state-card">
          <div className="dashboard-loader"></div>

          <strong>Chargement du tableau de bord...</strong>

          <span>Récupération des données AMIC</span>
        </div>
      </div>
    );
  }

  /* =========================================================
     ERROR
  ========================================================= */

  if (error || !dashboard) {
    return (
      <div className="dashboard-page dashboard-state-page">
        <div className="dashboard-state-card dashboard-state-error">
          <AlertTriangle size={32} />

          <strong>{error || "Aucune donnée disponible."}</strong>

          <button
            type="button"
            className="dashboard-retry-btn"
            onClick={() => loadDashboard(true)}
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
     DONNÉES DU DASHBOARD
  ========================================================= */

  const stats = dashboard.stats || {};
  const upcomingActivities = dashboard.upcoming_activities || [];
  const actions = dashboard.actions || [];

  const safeStats = {
    total_activities: stats.total_activities ?? 0,
    published_activities: stats.published_activities ?? 0,
    completed_activities: stats.completed_activities ?? 0,
    events: stats.events ?? 0,
    trainings: stats.trainings ?? 0,
    webinars: stats.webinars ?? 0,
    total_registrations: stats.total_registrations ?? 0,
    confirmed_registrations: stats.confirmed_registrations ?? 0,
    pending_registrations: stats.pending_registrations ?? 0,
    paid_registrations: stats.paid_registrations ?? 0,
    pending_payment_registrations: stats.pending_payment_registrations ?? 0,
    required_actions: stats.required_actions ?? 0,
    confirmation_rate: stats.confirmation_rate ?? 0,
  };

  /* =========================================================
     CALCULS DES STATISTIQUES
  ========================================================= */

  const activityMixTotal =
    safeStats.events + safeStats.trainings + safeStats.webinars;

  const eventPercent =
    activityMixTotal > 0
      ? Math.round((safeStats.events / activityMixTotal) * 100)
      : 0;

  const trainingPercent =
    activityMixTotal > 0
      ? Math.round((safeStats.trainings / activityMixTotal) * 100)
      : 0;

  const webinarPercent =
    activityMixTotal > 0
      ? Math.round((safeStats.webinars / activityMixTotal) * 100)
      : 0;

  const paidTotal =
    safeStats.paid_registrations + safeStats.pending_payment_registrations;

  const paidPercent =
    paidTotal > 0
      ? Math.round((safeStats.paid_registrations / paidTotal) * 100)
      : 0;

  return (
    <div className="dashboard-page">
      {/* =====================================================
          HERO
      ====================================================== */}

      <section className="dashboard-hero">
        <div className="dashboard-hero-pattern"></div>

        <div className="dashboard-hero-top">
          <div className="dashboard-hero-content">
            <div className="dashboard-hero-kicker">
              <span className="dashboard-live-dot"></span>
              Plateforme AMIC
            </div>

            <span className="dashboard-hero-label">
              ASSOCIATION MAROCAINE DES INVESTISSEURS EN CAPITAL
            </span>

            <h1>Tableau de bord</h1>

            <p>
              Pilotez vos événements, formations et webinaires depuis une seule
              interface.
            </p>
          </div>

          <div className="dashboard-hero-actions">
            <button
              type="button"
              className="dashboard-refresh-btn"
              onClick={() => loadDashboard(true)}
              disabled={refreshing}
              title="Actualiser"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "dashboard-spin" : ""}
              />
              Actualiser
            </button>

            <button
              type="button"
              className="dashboard-create-btn"
              onClick={() => setTypeModalOpen(true)}
            >
              <Plus size={17} />
              Créer une activité
            </button>
          </div>
        </div>

        {/* ===================================================
            HERO STATS
        ================================================== */}

        <div className="dashboard-hero-stats">
          <button
            type="button"
            onClick={() => navigate("/activities")}
            className="dashboard-hero-stat"
          >
            <strong>{safeStats.total_activities}</strong>

            <span>ACTIVITÉS</span>

            <ArrowRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => navigate("/activities")}
            className="dashboard-hero-stat"
          >
            <strong>{safeStats.total_registrations}</strong>

            <span>INSCRIPTIONS</span>

            <ArrowRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => navigate("/activities")}
            className="dashboard-hero-stat"
          >
            <strong>{safeStats.confirmed_registrations}</strong>

            <span>CONFIRMÉS</span>

            <ArrowRight size={15} />
          </button>

          <button
            type="button"
            onClick={() => navigate("/activities")}
            className="dashboard-hero-stat"
          >
            <strong>{safeStats.paid_registrations}</strong>

            <span>PAIEMENTS REÇUS</span>

            <ArrowRight size={15} />
          </button>
        </div>
      </section>

      {/* =====================================================
          STATISTIQUES
      ====================================================== */}

      <section className="dashboard-section-heading">
        <div>
          <span>VUE D'ENSEMBLE</span>

          <h2>Activité de la plateforme</h2>
        </div>

        <div className="dashboard-heading-status">
          <CheckCircle2 size={14} />
          Données actualisées
        </div>
      </section>

      <section className="dashboard-stats-grid">
        {/* TOTAL */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => navigate("/activities")}
        >
          <div className="dashboard-stat-content">
            <span>TOTAL ACTIVITÉS</span>

            <strong>{safeStats.total_activities}</strong>

            <small>
              {safeStats.published_activities} publiées
              {" · "}
              {safeStats.completed_activities} terminées
            </small>
          </div>

          <div className="dashboard-stat-icon stat-icon-red">
            <TrendingUp size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>

        {/* ÉVÉNEMENTS */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => navigate("/activities/events")}
        >
          <div className="dashboard-stat-content">
            <span>ÉVÉNEMENTS</span>

            <strong>{safeStats.events}</strong>

            <small>Événements enregistrés</small>
          </div>

          <div className="dashboard-stat-icon stat-icon-blue">
            <CalendarDays size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>

        {/* FORMATIONS */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => navigate("/activities/trainings")}
        >
          <div className="dashboard-stat-content">
            <span>FORMATIONS</span>

            <strong>{safeStats.trainings}</strong>

            <small>Formations enregistrées</small>
          </div>

          <div className="dashboard-stat-icon stat-icon-green">
            <BookOpen size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>

        {/* WEBINAIRES */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => navigate("/activities/webinars")}
        >
          <div className="dashboard-stat-content">
            <span>WEBINAIRES</span>

            <strong>{safeStats.webinars}</strong>

            <small>Webinaires enregistrés</small>
          </div>

          <div className="dashboard-stat-icon stat-icon-purple">
            <Video size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>

        {/* INSCRIPTIONS */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => navigate("/activities")}
        >
          <div className="dashboard-stat-content">
            <span>TOTAL INSCRIPTIONS</span>

            <strong>{safeStats.total_registrations}</strong>

            <small>Toutes activités</small>
          </div>

          <div className="dashboard-stat-icon stat-icon-cyan">
            <FileText size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>

        {/* CONFIRMÉS */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => navigate("/activities")}
        >
          <div className="dashboard-stat-content">
            <span>PARTICIPANTS CONFIRMÉS</span>

            <strong>{safeStats.confirmed_registrations}</strong>

            <small>
              {safeStats.confirmation_rate}% de taux de confirmation
            </small>
          </div>

          <div className="dashboard-stat-icon stat-icon-teal">
            <Users size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>

        {/* PAIEMENTS */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => navigate("/activities")}
        >
          <div className="dashboard-stat-content">
            <span>PAIEMENTS EN ATTENTE</span>

            <strong>{safeStats.pending_payment_registrations}</strong>

            <small>{safeStats.paid_registrations} paiements reçus</small>
          </div>

          <div className="dashboard-stat-icon stat-icon-orange">
            <Wallet size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>

        {/* ACTIONS */}

        <button
          type="button"
          className="dashboard-stat-card dashboard-stat-card-clickable"
          onClick={() => {
            if (actions.length > 0) {
              navigate(getActivityEditRoute(actions[0]));
            }
          }}
        >
          <div className="dashboard-stat-content">
            <span>ACTIONS REQUISES</span>

            <strong>{safeStats.required_actions}</strong>

            <small>Brouillons à traiter</small>
          </div>

          <div className="dashboard-stat-icon stat-icon-pink">
            <CircleCheck size={20} />
          </div>

          <ArrowRight className="dashboard-card-arrow" size={16} />
        </button>
      </section>

      {/* =====================================================
          ANALYSE RAPIDE
      ====================================================== */}

      <section className="dashboard-insights-grid">
        {/* MIX ACTIVITÉS */}

        <div className="dashboard-panel dashboard-insight-panel">
          <div className="dashboard-panel-header">
            <div className="dashboard-panel-title">
              <Activity size={18} />

              <h3>Répartition des activités</h3>
            </div>

            <button
              type="button"
              className="dashboard-see-all"
              onClick={() => navigate("/activities")}
            >
              Voir tout
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="dashboard-mix">
            <div className="dashboard-mix-item">
              <div className="dashboard-mix-top">
                <span>Événements</span>

                <strong>{safeStats.events}</strong>
              </div>

              <div className="dashboard-progress">
                <div
                  className="dashboard-progress-bar dashboard-progress-red"
                  style={{
                    width: `${eventPercent}%`,
                  }}
                />
              </div>

              <small>{eventPercent}%</small>
            </div>

            <div className="dashboard-mix-item">
              <div className="dashboard-mix-top">
                <span>Formations</span>

                <strong>{safeStats.trainings}</strong>
              </div>

              <div className="dashboard-progress">
                <div
                  className="dashboard-progress-bar dashboard-progress-green"
                  style={{
                    width: `${trainingPercent}%`,
                  }}
                />
              </div>

              <small>{trainingPercent}%</small>
            </div>

            <div className="dashboard-mix-item">
              <div className="dashboard-mix-top">
                <span>Webinaires</span>

                <strong>{safeStats.webinars}</strong>
              </div>

              <div className="dashboard-progress">
                <div
                  className="dashboard-progress-bar dashboard-progress-purple"
                  style={{
                    width: `${webinarPercent}%`,
                  }}
                />
              </div>

              <small>{webinarPercent}%</small>
            </div>
          </div>
        </div>

        {/* CONFIRMATION */}

        <div className="dashboard-panel dashboard-insight-panel">
          <div className="dashboard-panel-header">
            <div className="dashboard-panel-title">
              <Users size={18} />

              <h3>Suivi des inscriptions</h3>
            </div>

            <span className="dashboard-mini-badge">
              {safeStats.confirmation_rate}%
            </span>
          </div>

          <div className="dashboard-confirmation">
            <div className="dashboard-confirmation-circle">
              <strong>{safeStats.confirmation_rate}%</strong>

              <span>confirmé</span>
            </div>

            <div className="dashboard-confirmation-details">
              <div>
                <span>En attente</span>

                <strong>{safeStats.pending_registrations}</strong>
              </div>

              <div>
                <span>Confirmés</span>

                <strong>{safeStats.confirmed_registrations}</strong>
              </div>

              <div>
                <span>Paiements reçus</span>

                <strong>
                  {safeStats.paid_registrations}
                  {paidTotal > 0 ? ` (${paidPercent}%)` : ""}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================
          BOTTOM
      ====================================================== */}

      <section className="dashboard-bottom-grid">
        {/* ===================================================
            PROCHAINES ACTIVITÉS
        =================================================== */}

        <div className="dashboard-panel">
          <div className="dashboard-panel-header">
            <div className="dashboard-panel-title">
              <Clock3 size={18} />

              <h3>Prochaines activités</h3>
            </div>

            <button
              type="button"
              onClick={() => navigate("/activities")}
              className="dashboard-see-all"
            >
              Voir tout
              <ArrowRight size={14} />
            </button>
          </div>

          {upcomingActivities.length === 0 ? (
            <div className="dashboard-empty">
              <Clock3 size={24} />

              <span>Aucune prochaine activité.</span>
            </div>
          ) : (
            <div className="dashboard-upcoming-list">
              {upcomingActivities.map((activity) => {
                const TypeIcon = getTypeIcon(activity.type);

                return (
                  <button
                    type="button"
                    key={`${activity.type}-${activity.id}`}
                    className="dashboard-upcoming-item"
                    onClick={() => navigate(getActivityDetailRoute(activity))}
                  >
                    <div className="dashboard-upcoming-date">
                      <strong>{formatDate(activity.start_datetime)}</strong>

                      <span>{formatTime(activity.start_datetime)}</span>
                    </div>

                    <div className="dashboard-upcoming-info">
                      <div className="dashboard-upcoming-tags">
                        <span
                          className={`dashboard-type-badge dashboard-type-${activity.type}`}
                        >
                          <TypeIcon size={11} />

                          {getTypeLabel(activity.type)}
                        </span>

                        <span className="dashboard-status-badge">
                          {getStatusLabel(activity.status)}
                        </span>
                      </div>

                      <strong>{activity.title}</strong>

                      <small>
                        {activity.location ||
                          activity.platform ||
                          "Informations non renseignées"}
                      </small>
                    </div>

                    <div className="dashboard-upcoming-count">
                      <strong>{activity.registrations_count ?? 0}</strong>

                      <span>inscrits</span>

                      <ArrowRight size={15} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ===================================================
            ACTIONS REQUISES
        =================================================== */}

        <div className="dashboard-panel">
          <div className="dashboard-panel-header">
            <div className="dashboard-panel-title">
              <AlertTriangle size={18} />

              <h3>Actions requises</h3>
            </div>

            <span className="dashboard-actions-count">
              {safeStats.required_actions}
            </span>
          </div>

          {actions.length === 0 ? (
            <div className="dashboard-empty">
              <CheckCircle2 size={24} />

              <span>Aucune action à afficher.</span>
            </div>
          ) : (
            <div className="dashboard-actions-list">
              {actions.map((action) => {
                const TypeIcon = getTypeIcon(action.type);

                return (
                  <button
                    type="button"
                    key={`${action.type}-${action.id}`}
                    className="dashboard-action-item"
                    onClick={() => navigate(getActivityEditRoute(action))}
                  >
                    <span className="dashboard-action-icon">
                      <TypeIcon size={15} />
                    </span>

                    <span className="dashboard-action-content">
                      <strong>{action.title}</strong>

                      <small>
                        {getTypeLabel(action.type)} · Brouillon à traiter
                      </small>
                    </span>

                    <ArrowRight size={14} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================
          MODAL
      ====================================================== */}

      <ActivityTypeModal
        isOpen={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        onSelect={handleSelectType}
      />
    </div>
  );
}
