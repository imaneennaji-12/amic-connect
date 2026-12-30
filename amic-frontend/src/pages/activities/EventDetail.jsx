import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  MapPin,
  Languages,
  Users,
  Download,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import {
  getEvent,
  updateEventStatus,
  downloadEventFiche,
  downloadEventParticipantsExcel,
} from "../../api/eventsApi";
import {
  listEventRegistrations,
  updateRegistration,
} from "../../api/registrationsApi";
import "./EventDetail.css";
import "./ActivityPages.css";

const STATUS_LABELS = {
  draft: "Brouillon",
  published: "Publiée",
  completed: "Terminée",
};

const TABS = [
  { key: "informations", label: "Informations" },
  { key: "programme", label: "Programme" },
  { key: "intervenants", label: "Intervenants" },
  { key: "inscription", label: "Inscription" },
  { key: "participants", label: "Participants" },
  { key: "statistiques", label: "Statistiques" },
  { key: "fiche", label: "Fiche" },
  { key: "rapport", label: "Rapport" },
];

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("informations");
  const [registrations, setRegistrations] = useState([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  useEffect(() => {
    setLoading(true);
    getEvent(id)
      .then(setEvent)
      .catch((err) => console.error("Erreur chargement événement :", err))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (activeTab !== "participants" || !event) return;
    setRegistrationsLoading(true);
    listEventRegistrations(event.id)
      .then(setRegistrations)
      .catch((err) => console.error("Erreur chargement inscriptions :", err))
      .finally(() => setRegistrationsLoading(false));
  }, [activeTab, event]);

  const handleStatusChange = async (newStatus) => {
    setStatusUpdating(true);
    try {
      const updated = await updateEventStatus(event.id, newStatus);
      setEvent(updated);
    } catch (err) {
      console.error("Erreur changement de statut :", err);
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDownloadFiche = async () => {
    try {
      await downloadEventFiche(event.id, event.title);
    } catch (err) {
      console.error("Erreur téléchargement fiche :", err);
    }
  };
  const handleDownloadParticipantsExcel = async () => {
    try {
      await downloadEventParticipantsExcel(event.id, event.title);
    } catch (err) {
      console.error("Erreur téléchargement Excel des participants :", err);
    }
  };
  const handleRegistrationStatusChange = async (regId, newStatus) => {
    try {
      const updated = await updateRegistration(event.id, regId, {
        status: newStatus,
      });
      setRegistrations((regs) =>
        regs.map((r) => (r.id === regId ? updated : r)),
      );
    } catch (err) {
      console.error("Erreur mise à jour inscription :", err);
    }
  };
  const handlePaymentStatusChange = async (regId, newPaymentStatus) => {
    try {
      const updated = await updateRegistration(event.id, regId, {
        payment_status: newPaymentStatus,
      });

      setRegistrations((regs) =>
        regs.map((r) => (r.id === regId ? updated : r)),
      );
    } catch (err) {
      console.error("Erreur mise à jour paiement :", err.response?.data || err);
    }
  };

  if (loading) {
    return <div className="event-detail-loading">Chargement...</div>;
  }

  if (!event) {
    return <div className="event-detail-loading">Événement introuvable.</div>;
  }

  const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const formatTimeRange = () => {
    const start = new Date(event.start_datetime);
    const startStr = start.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    if (!event.end_datetime) return startStr;
    const end = new Date(event.end_datetime);
    const endStr = end.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${startStr} – ${endStr}`;
  };

  return (
    <div className="event-detail">
      <div className="event-detail-breadcrumb">
        <button onClick={() => navigate("/activities/events")}>
          Activités
        </button>
        <span>&gt;</span>
        <strong>{event.title}</strong>
      </div>

      <div className="event-detail-header">
        <div className="event-detail-header-top">
          <div className="event-detail-badges">
            <span className="badge badge-event">Événement</span>
            <span className={`badge badge-status-${event.status}`}>
              {STATUS_LABELS[event.status] ?? event.status}
            </span>
          </div>

          <div className="event-detail-actions">
            {event.status === "draft" && (
              <button
                className="btn-validate"
                disabled={statusUpdating}
                onClick={() => handleStatusChange("published")}
              >
                <CheckCircle2 size={15} /> Publier
              </button>
            )}

            {event.status === "published" && (
              <button
                className="btn-validate"
                disabled={statusUpdating}
                onClick={() => handleStatusChange("completed")}
              >
                <CheckCircle2 size={15} /> Terminer
              </button>
            )}
          </div>
        </div>

        <h1>{event.title}</h1>

        <div className="event-detail-meta">
          <span>
            <Calendar size={14} /> {formatDate(event.start_datetime)}
          </span>
          <span>
            <Clock size={14} /> {formatTimeRange()}
          </span>
          {event.location && (
            <span>
              <MapPin size={14} /> {event.location}
            </span>
          )}
          {event.language && (
            <span>
              <Languages size={14} />{" "}
              {event.language === "fr"
                ? "Français"
                : event.language === "en"
                  ? "Anglais"
                  : "Arabe"}
            </span>
          )}
          <span>
            <Users size={14} /> {event.registrations_count} inscrits
          </span>
        </div>
      </div>

      <div className="event-detail-tabs">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`event-detail-tab ${activeTab === tab.key ? "event-detail-tab-active" : ""}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
            {tab.key === "participants" && ` (${event.registrations_count})`}
          </button>
        ))}
      </div>

      <div className="event-detail-content">
        {activeTab === "informations" && (
          <>
            <div className="event-detail-ai-buttons">
              <button className="btn-ai">
                <Sparkles size={13} /> Améliorer la description
              </button>
              <button className="btn-ai">
                <Sparkles size={13} /> Générer un email
              </button>
            </div>

            <div className="event-detail-info-grid">
              <div>
                <span className="event-detail-info-label">Description</span>
                <p>{event.description || "—"}</p>
              </div>
              <div>
                <span className="event-detail-info-label">Lieu</span>
                <p>{event.location || "—"}</p>
              </div>
              <div>
                <span className="event-detail-info-label">Public cible</span>
                <p>{event.target_audience || "—"}</p>
              </div>
              <div>
                <span className="event-detail-info-label">Organisateur</span>
                <p>{event.organizer || "—"}</p>
              </div>
              <div>
                <span className="event-detail-info-label">Capacité</span>
                <p>{event.capacity_max || "—"} places</p>
              </div>
              <div>
                <span className="event-detail-info-label">Contact</span>
                <p>{event.contact || "—"}</p>
              </div>
            </div>
          </>
        )}

        {activeTab === "programme" && (
          <>
            {event.program_items?.length === 0 ? (
              <p className="event-detail-empty">Aucune session programmée.</p>
            ) : (
              <div className="event-detail-program-list">
                {event.program_items.map((item) => (
                  <div key={item.id} className="event-detail-program-row">
                    <span className="event-detail-program-time">
                      {item.start_time}
                    </span>
                    <span className="event-detail-program-duration">
                      {item.duration}
                    </span>
                    <span className="event-detail-program-title">
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "intervenants" && (
          <>
            {event.speakers?.length === 0 ? (
              <p className="event-detail-empty">Aucun intervenant ajouté.</p>
            ) : (
              <div className="event-detail-speakers-grid">
                {event.speakers.map((sp) => (
                  <div key={sp.id} className="event-detail-speaker-card">
                    <div className="event-detail-speaker-avatar">
                      {sp.full_name?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <strong>{sp.full_name}</strong>
                      <p>
                        {[sp.title, sp.organization]
                          .filter(Boolean)
                          .join(" — ")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "inscription" && (
          <>
            <p className="event-detail-empty-hint">
              Page d'inscription publique :{" "}
              <code>/inscription/evenement/{event.public_token}</code>
            </p>
            <div className="registration-fields-table">
              {(event.registration_fields || []).map((field) => (
                <div key={field.key} className="registration-field-row">
                  <span className="registration-field-label">
                    {field.label}
                  </span>
                  <span className="registration-field-type">{field.type}</span>
                  <span
                    className={
                      field.required ? "badge-required" : "badge-optional"
                    }
                  >
                    {field.required ? "Obligatoire" : "Facultatif"}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === "participants" && (
          <>
            <div
              className="event-detail-participants-header"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
                gap: "15px",
              }}
            >
              <div>
                <strong>Participants</strong>
                <span style={{ marginLeft: "8px", color: "#666" }}>
                  ({registrations.length})
                </span>
              </div>

              <button
                type="button"
                className="btn-submit"
                onClick={handleDownloadParticipantsExcel}
                disabled={registrationsLoading || registrations.length === 0}
              >
                <Download size={16} />
                Télécharger Excel
              </button>
            </div>

            {registrationsLoading ? (
              <p className="event-detail-empty">Chargement...</p>
            ) : registrations.length === 0 ? (
              <p className="event-detail-empty">
                Aucune inscription pour l'instant.
              </p>
            ) : (
              <table className="event-detail-registrations-table">
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>Email</th>
                    <th>Téléphone</th>
                    <th>Organisation</th>
                    <th>Inscription</th>

                    {event.is_paid && <th>Paiement</th>}
                  </tr>
                </thead>

                <tbody>
                  {registrations.map((reg) => (
                    <tr key={reg.id}>
                      <td>
                        {reg.participant_first_name} {reg.participant_last_name}
                      </td>

                      <td>{reg.participant_email}</td>

                      <td>{reg.participant_phone || "—"}</td>

                      <td>{reg.participant_organization || "—"}</td>

                      {/* Statut de l'inscription */}
                      <td>
                        <select
                          value={reg.status}
                          onChange={(e) =>
                            handleRegistrationStatusChange(
                              reg.id,
                              e.target.value,
                            )
                          }
                          className={`registration-status-select registration-status-${reg.status}`}
                        >
                          <option value="pending">🟠 En attente</option>
                          <option value="confirmed">🟢 Confirmé</option>
                        </select>
                      </td>

                      {/* Statut du paiement */}
                      {event.is_paid && (
                        <td>
                          <select
                            value={reg.payment_status || "pending"}
                            onChange={(e) =>
                              handlePaymentStatusChange(reg.id, e.target.value)
                            }
                            className={`registration-payment-select registration-payment-${reg.payment_status || "pending"}`}
                          >
                            <option value="pending">🟠 En attente</option>
                            <option value="paid">🟢 Payé</option>
                          </select>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {activeTab === "statistiques" && (
          <p className="event-detail-empty">
            Statistiques détaillées — bientôt disponible.
          </p>
        )}

        {activeTab === "fiche" && (
          <div className="event-detail-fiche">
            <p>
              Télécharge la fiche PDF de cet événement : image de couverture,
              informations clés, intervenants, QR code d'inscription et zone de
              signature.
            </p>
            <button className="btn-submit" onClick={handleDownloadFiche}>
              <Download size={16} /> Télécharger la fiche PDF
            </button>
          </div>
        )}

        {activeTab === "rapport" && (
          <p className="event-detail-empty">
            Rapport post-événement — bientôt disponible.
          </p>
        )}
      </div>
    </div>
  );
}
