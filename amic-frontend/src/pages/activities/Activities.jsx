import { useState, useEffect } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Plus, Search, Eye, Pencil, Trash2 } from "lucide-react";

import { listEvents, deleteEvent } from "../../api/eventsApi";
import { listTrainings, deleteTraining } from "../../api/trainingsApi";
import { listWebinars, deleteWebinar } from "../../api/webinarsApi";

import ActivityTypeModal from "../../components/ActivityTypeModal";
import "./Activities.css";
import "./ActivityPages.css";

const TABS = [
  { key: "all", label: "Toutes", path: "/activities" },
  { key: "events", label: "Événements", path: "/activities/events" },
  { key: "trainings", label: "Formations", path: "/activities/trainings" },
  { key: "webinars", label: "Webinaires", path: "/activities/webinars" },
];

const STATUS_LABELS = {
  draft: "Brouillon",
  published: "Publiée",
  completed: "Terminée",
};

const TYPE_LABELS = {
  event: "Événement",
  training: "Formation",
  webinar: "Webinaire",
};

function getActiveTabFromPath(pathname) {
  if (pathname.startsWith("/activities/events")) return "events";
  if (pathname.startsWith("/activities/trainings")) return "trainings";
  if (pathname.startsWith("/activities/webinars")) return "webinars";
  return "all";
}

export default function Activities() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = getActiveTabFromPath(location.pathname);

  // L'URL est la seule source de vérité pour la recherche — le header
  // et le champ de cette page écrivent/lisent tous les deux ici, donc
  // ils restent toujours synchronisés, peu importe qui déclenche le
  // changement.
  const search = searchParams.get("search") || "";

  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState("");

  const [typeModalOpen, setTypeModalOpen] = useState(false);

  /* =========================================================
     CHARGEMENT DES ACTIVITÉS
  ========================================================= */

  useEffect(() => {
    loadActivities();
  }, [activeTab, search, statusFilter]);

  const loadActivities = async () => {
    try {
      setLoading(true);

      const params = {
        search: search || undefined,
        status: statusFilter || undefined,
      };

      let result = [];

      if (activeTab === "all") {
        const [eventsData, trainingsData, webinarsData] = await Promise.all([
          listEvents(params),
          listTrainings(params),
          listWebinars(params),
        ]);

        const events = (eventsData || []).map((event) => ({
          ...event,
          type: "event",
        }));

        const trainings = (trainingsData || []).map((training) => ({
          ...training,
          type: "training",
        }));

        const webinars = (webinarsData || []).map((webinar) => ({
          ...webinar,
          type: "webinar",
        }));

        result = [...events, ...trainings, ...webinars];

        result.sort(
          (a, b) => new Date(b.start_datetime) - new Date(a.start_datetime),
        );
      } else if (activeTab === "events") {
        const data = await listEvents(params);
        result = (data || []).map((event) => ({ ...event, type: "event" }));
      } else if (activeTab === "trainings") {
        const data = await listTrainings(params);
        result = (data || []).map((training) => ({
          ...training,
          type: "training",
        }));
      } else if (activeTab === "webinars") {
        const data = await listWebinars(params);
        result = (data || []).map((webinar) => ({
          ...webinar,
          type: "webinar",
        }));
      }

      setActivities(result);
    } catch (err) {
      console.error("Erreur chargement activités :", err);
      setActivities([]);
    } finally {
      setLoading(false);
    }
  };

  /* =========================================================
     DATES
  ========================================================= */

  const formatDate = (isoString) => {
    if (!isoString) return "-";

    return new Date(isoString).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  /* =========================================================
     RECHERCHE (champ propre à la page) — met à jour l'URL,
     ce qui met aussi à jour automatiquement le champ du header.
  ========================================================= */

  const handleSearchInputChange = (event) => {
    const value = event.target.value;

    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        if (value) {
          next.set("search", value);
        } else {
          next.delete("search");
        }
        return next;
      },
      { replace: true },
    );
  };

  /* =========================================================
     SUPPRESSION
  ========================================================= */

  const handleDelete = async (activityId, activityTitle, activityType) => {
    const confirmed = window.confirm(
      `Supprimer définitivement « ${activityTitle} » ? Cette action est irréversible.`,
    );

    if (!confirmed) return;

    try {
      if (activityType === "event") {
        await deleteEvent(activityId);
      } else if (activityType === "training") {
        await deleteTraining(activityId);
      } else if (activityType === "webinar") {
        await deleteWebinar(activityId);
      } else {
        return;
      }

      setActivities((prev) =>
        prev.filter(
          (activity) =>
            !(activity.id === activityId && activity.type === activityType),
        ),
      );

      alert("Activité supprimée avec succès.");
    } catch (err) {
      console.error("Erreur lors de la suppression :", err);
      alert(err?.response?.data?.detail || "La suppression a échoué.");
    }
  };

  /* =========================================================
     MODAL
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
     TABS — navigation vers un autre onglet préserve la recherche
  ========================================================= */

  const goToTab = (path) => {
    if (search) {
      navigate(`${path}?search=${encodeURIComponent(search)}`);
    } else {
      navigate(path);
    }
  };

  /* =========================================================
     COMPTEURS
  ========================================================= */

  const getCount = (key) => {
    if (key === "all") return activities.length;
    if (key === "events")
      return activities.filter((a) => a.type === "event").length;
    if (key === "trainings")
      return activities.filter((a) => a.type === "training").length;
    if (key === "webinars")
      return activities.filter((a) => a.type === "webinar").length;
    return 0;
  };

  return (
    <div className="activities-page">
      {/* HEADER */}

      <div className="activities-header">
        <div>
          <h1>Activités</h1>
          <p>Gestion des événements, formations et webinaires</p>
        </div>

        <button
          type="button"
          className="btn-create-activity"
          onClick={() => setTypeModalOpen(true)}
        >
          <Plus size={16} />
          <span>Créer une activité</span>
        </button>
      </div>

      {/* TABS */}

      <div className="activities-tabs">
        {TABS.map((tab) => {
          const count = getCount(tab.key);

          return (
            <button
              type="button"
              key={tab.key}
              className={`activities-tab ${
                activeTab === tab.key ? "activities-tab-active" : ""
              }`}
              onClick={() => goToTab(tab.path)}
            >
              <span>{tab.label}</span>
              <span className="activities-tab-count">{count}</span>
            </button>
          );
        })}
      </div>

      {/* FILTRES */}

      <div className="activities-filters">
        <div className="activities-search">
          <Search size={16} />
          <input
            type="text"
            placeholder="Rechercher par titre..."
            value={search}
            onChange={handleSearchInputChange}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">Tous statuts</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {/* TABLEAU */}

      <div className="activities-table-wrapper">
        {loading ? (
          <p className="activities-empty">Chargement...</p>
        ) : activities.length === 0 ? (
          <div className="activities-empty">
            Aucune{" "}
            {activeTab === "trainings"
              ? "formation"
              : activeTab === "events"
                ? "événement"
                : activeTab === "webinars"
                  ? "webinaire"
                  : "activité"}{" "}
            trouvée.
          </div>
        ) : (
          <table className="activities-table">
            <thead>
              <tr>
                <th>Titre</th>
                <th>Type</th>
                <th>Date</th>
                <th>Statut</th>
                <th>Inscrits</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {activities.map((activity) => {
                const type = activity.type || "event";
                const typeLabel = TYPE_LABELS[type] || "Activité";

                const detailRoute =
                  type === "event"
                    ? `/activities/events/${activity.id}`
                    : type === "training"
                      ? `/activities/trainings/${activity.id}`
                      : type === "webinar"
                        ? `/activities/webinars/${activity.id}`
                        : "/activities";

                const editRoute =
                  type === "event"
                    ? `/activities/events/${activity.id}/edit`
                    : type === "training"
                      ? `/activities/trainings/${activity.id}/edit`
                      : type === "webinar"
                        ? `/activities/webinars/${activity.id}/edit`
                        : "/activities";

                return (
                  <tr key={`${type}-${activity.id}`}>
                    <td>
                      <div className="activities-title">{activity.title}</div>
                      {activity.location && (
                        <div className="activities-subtitle">
                          {activity.location}
                        </div>
                      )}
                    </td>

                    <td>
                      <span className={`badge badge-${type}`}>{typeLabel}</span>
                    </td>

                    <td>{formatDate(activity.start_datetime)}</td>

                    <td>
                      <span className={`badge badge-status-${activity.status}`}>
                        {STATUS_LABELS[activity.status] ?? activity.status}
                      </span>
                    </td>

                    <td>
                      <strong>{activity.registrations_count ?? 0}</strong>
                      {activity.capacity_max ? `/${activity.capacity_max}` : ""}
                    </td>

                    <td>
                      <div className="activities-actions">
                        <button
                          type="button"
                          title="Voir"
                          onClick={() => navigate(detailRoute)}
                        >
                          <Eye size={16} />
                        </button>

                        <button
                          type="button"
                          title="Modifier"
                          onClick={() => navigate(editRoute)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          title="Supprimer"
                          onClick={() =>
                            handleDelete(
                              activity.id,
                              activity.title,
                              activity.type,
                            )
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <ActivityTypeModal
        isOpen={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        onSelect={handleSelectType}
      />
    </div>
  );
}
