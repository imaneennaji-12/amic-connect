import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Calendar,
  Clock,
  Users,
  Video,
  ExternalLink,
  Pencil,
  Trash2,
  FileText,
  Download,
  CheckCircle2,
  Languages,
} from "lucide-react";

import {
  getWebinar,
  deleteWebinar,
  updateWebinarStatus,
  downloadWebinarParticipantsExcel,
  downloadWebinarFiche,
} from "../../api/webinarsApi";

import {
  listWebinarRegistrations,
  updateWebinarRegistration,
} from "../../api/registrationsApi";

import "./WebinarDetail.css";
import "./ActivityPages.css";

const STATUS_LABELS = {
  draft: "Brouillon",
  published: "Publiée",
  completed: "Terminée",
};

const TABS = [
  { key: "informations", label: "Informations" },
  { key: "agenda", label: "Agenda" },
  { key: "intervenants", label: "Intervenants" },
  { key: "inscription", label: "Inscription" },
  { key: "participants", label: "Participants" },
  { key: "statistiques", label: "Statistiques" },
  { key: "fiche", label: "Fiche" },
];

export default function WebinarDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [webinar, setWebinar] = useState(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("informations");

  const [statusUpdating, setStatusUpdating] = useState(false);

  const [registrations, setRegistrations] = useState([]);

  const [registrationsLoading, setRegistrationsLoading] = useState(false);

  /*
   * =========================================================
   * CHARGEMENT DU WEBINAIRE
   * =========================================================
   */

  useEffect(() => {
    loadWebinar();
  }, [id]);

  const loadWebinar = async () => {
    try {
      setLoading(true);

      const data = await getWebinar(id);

      setWebinar(data);
    } catch (error) {
      console.error("Erreur chargement webinaire :", error);

      setWebinar(null);
    } finally {
      setLoading(false);
    }
  };

  /*
   * =========================================================
   * CHARGEMENT PARTICIPANTS
   * =========================================================
   */

  useEffect(() => {
    if (activeTab !== "participants" || !webinar) {
      return;
    }

    const loadRegistrations = async () => {
      try {
        setRegistrationsLoading(true);

        const data = await listWebinarRegistrations(webinar.id);

        setRegistrations(data || []);
      } catch (error) {
        console.error("Erreur chargement inscriptions :", error);

        setRegistrations([]);
      } finally {
        setRegistrationsLoading(false);
      }
    };

    loadRegistrations();
  }, [activeTab, webinar]);

  /*
   * =========================================================
   * STATUT
   * =========================================================
   */
  const handleDownloadWebinarFiche = async () => {
    if (!webinar) return;

    try {
      await downloadWebinarFiche(webinar.id, webinar.title);
    } catch (error) {
      console.error("Erreur téléchargement fiche webinaire :", error);

      alert(
        error?.response?.data?.detail ||
          "Impossible de télécharger la fiche du webinaire.",
      );
    }
  };
  const handleStatusChange = async (newStatus) => {
    if (!webinar) return;

    try {
      setStatusUpdating(true);

      const updatedWebinar = await updateWebinarStatus(webinar.id, newStatus);

      setWebinar(updatedWebinar);
    } catch (error) {
      console.error("Erreur changement statut webinaire :", error);

      alert(
        error?.response?.data?.detail ||
          "Impossible de modifier le statut du webinaire.",
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  /*
   * =========================================================
   * SUPPRESSION
   * =========================================================
   */

  const handleDelete = async () => {
    if (!webinar) return;

    const confirmed = window.confirm(
      `Supprimer définitivement « ${webinar.title} » ? Cette action est irréversible.`,
    );

    if (!confirmed) {
      return;
    }

    try {
      await deleteWebinar(webinar.id);

      alert("Le webinaire a été supprimé avec succès.");

      navigate("/activities/webinars");
    } catch (error) {
      console.error("Erreur suppression webinaire :", error);

      alert(
        error?.response?.data?.detail ||
          "La suppression du webinaire a échoué.",
      );
    }
  };

  /*
   * =========================================================
   * TELECHARGEMENT PARTICIPANTS
   * =========================================================
   */

  const handleDownloadParticipantsExcel = async () => {
    if (!webinar) return;

    try {
      await downloadWebinarParticipantsExcel(webinar.id, webinar.title);
    } catch (error) {
      console.error("Erreur téléchargement Excel des participants :", error);

      alert(
        error?.response?.data?.detail ||
          "Impossible de télécharger le fichier Excel.",
      );
    }
  };

  /*
   * =========================================================
   * STATUT INSCRIPTION
   * =========================================================
   */

  const handleRegistrationStatusChange = async (registrationId, newStatus) => {
    if (!webinar) return;

    try {
      const updated = await updateWebinarRegistration(
        webinar.id,
        registrationId,
        {
          status: newStatus,
        },
      );

      setRegistrations((current) =>
        current.map((registration) =>
          registration.id === registrationId ? updated : registration,
        ),
      );
    } catch (error) {
      console.error("Erreur mise à jour inscription :", error);

      alert(
        error?.response?.data?.detail ||
          "Impossible de modifier le statut de l'inscription.",
      );
    }
  };

  /*
   * =========================================================
   * FORMATAGE
   * =========================================================
   */

  const formatDate = (value) => {
    if (!value) {
      return "—";
    }

    return new Date(value).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  const formatTime = (value) => {
    if (!value) {
      return "—";
    }

    return new Date(value).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatLanguage = (language) => {
    if (language === "fr") {
      return "Français";
    }

    if (language === "en") {
      return "Anglais";
    }

    if (language === "ar") {
      return "Arabe";
    }

    return language || "—";
  };

  /*
   * =========================================================
   * CHARGEMENT
   * =========================================================
   */

  if (loading) {
    return (
      <div className="webinar-detail">
        <div className="webinar-detail-loading">Chargement...</div>
      </div>
    );
  }

  /*
   * =========================================================
   * INTRouvable
   * =========================================================
   */

  if (!webinar) {
    return (
      <div className="webinar-detail">
        <div className="webinar-detail-loading">Webinaire introuvable.</div>
      </div>
    );
  }

  return (
    <div className="webinar-detail">
      {/* =====================================================
          FIL D'ARIANE
      ====================================================== */}

      <div className="webinar-detail-breadcrumb">
        <button type="button" onClick={() => navigate("/activities/webinars")}>
          Activités
        </button>

        <span>&gt;</span>

        <strong>{webinar.title}</strong>
      </div>

      {/* =====================================================
          HEADER
      ====================================================== */}

      <div className="webinar-detail-header">
        <div className="webinar-detail-header-top">
          <div className="webinar-detail-badges">
            <span className="badge badge-webinar">Webinaire</span>

            <span className={`badge badge-status-${webinar.status}`}>
              {STATUS_LABELS[webinar.status] ?? webinar.status}
            </span>

            <span className="badge badge-free">Gratuit</span>
          </div>

          <div className="webinar-detail-actions">
            {webinar.status === "draft" && (
              <button
                type="button"
                className="btn-validate"
                disabled={statusUpdating}
                onClick={() => handleStatusChange("published")}
              >
                <CheckCircle2 size={15} />
                Publier
              </button>
            )}

            {webinar.status === "published" && (
              <button
                type="button"
                className="btn-validate"
                disabled={statusUpdating}
                onClick={() => handleStatusChange("completed")}
              >
                <CheckCircle2 size={15} />
                Terminer
              </button>
            )}

            <button
              type="button"
              className="webinar-detail-edit-button"
              onClick={() =>
                navigate(`/activities/webinars/${webinar.id}/edit`)
              }
            >
              <Pencil size={15} />
              Modifier
            </button>

            <button
              type="button"
              className="webinar-detail-delete-button"
              onClick={handleDelete}
            >
              <Trash2 size={15} />
              Supprimer
            </button>
          </div>
        </div>

        <h1>{webinar.title}</h1>

        {webinar.subtitle && (
          <p className="webinar-detail-subtitle">{webinar.subtitle}</p>
        )}

        <div className="webinar-detail-meta">
          <span>
            <Calendar size={14} />
            {formatDate(webinar.start_datetime)}
          </span>

          <span>
            <Clock size={14} />
            {formatTime(webinar.start_datetime)}

            {webinar.end_datetime
              ? ` → ${formatTime(webinar.end_datetime)}`
              : ""}
          </span>

          <span>
            <Video size={14} />
            {webinar.platform || "En ligne"}
          </span>

          {webinar.language && (
            <span>
              <Languages size={14} />
              {formatLanguage(webinar.language)}
            </span>
          )}

          <span>
            <Users size={14} />
            {webinar.registrations_count ?? 0}
            {webinar.capacity_max ? ` / ${webinar.capacity_max}` : ""} inscrits
          </span>
        </div>
      </div>

      {/* =====================================================
          ONGLETS
      ====================================================== */}

      <div className="webinar-detail-tabs">
        {TABS.map((tab) => (
          <button
            type="button"
            key={tab.key}
            className={`webinar-detail-tab ${
              activeTab === tab.key ? "webinar-detail-tab-active" : ""
            }`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}

            {tab.key === "participants" &&
              ` (${webinar.registrations_count ?? 0})`}
          </button>
        ))}
      </div>

      {/* =====================================================
          CONTENU
      ====================================================== */}

      <div className="webinar-detail-content">
        {/* ===================================================
            INFORMATIONS
        ================================================== */}

        {activeTab === "informations" && (
          <div className="webinar-detail-info-wrapper">
            <div className="webinar-detail-info-grid">
              <div>
                <span className="webinar-detail-info-label">Description</span>

                <p>{webinar.description || "—"}</p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Date</span>

                <p>{formatDate(webinar.start_datetime)}</p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Horaire</span>

                <p>
                  {formatTime(webinar.start_datetime)}

                  {webinar.end_datetime
                    ? ` → ${formatTime(webinar.end_datetime)}`
                    : ""}
                </p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Langue</span>

                <p>{formatLanguage(webinar.language)}</p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Catégorie</span>

                <p>{webinar.category || "—"}</p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Public cible</span>

                <p>{webinar.target_audience || "—"}</p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Capacité</span>

                <p>
                  {webinar.capacity_max || "Illimitée"}{" "}
                  {webinar.capacity_max ? "places" : ""}
                </p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Organisateur</span>

                <p>{webinar.organizer || "—"}</p>
              </div>

              <div>
                <span className="webinar-detail-info-label">Contact</span>

                <p>{webinar.contact || "—"}</p>
              </div>
            </div>

            {/* ACCÈS */}

            <div className="webinar-detail-access-section">
              <h3>
                <Video size={17} />
                Accès au webinaire
              </h3>

              <div className="webinar-detail-access-grid">
                <div>
                  <span>Plateforme</span>

                  <strong>{webinar.platform || "—"}</strong>
                </div>

                <div>
                  <span>Lien de participation</span>

                  {webinar.meeting_url ? (
                    <a
                      href={webinar.meeting_url}
                      target="_blank"
                      rel="noreferrer"
                      className="webinar-meeting-link"
                    >
                      {webinar.meeting_url}

                      <ExternalLink size={14} />
                    </a>
                  ) : (
                    <strong>—</strong>
                  )}
                </div>

                <div>
                  <span>Mot de passe</span>

                  <strong>{webinar.meeting_password || "Aucun"}</strong>
                </div>

                <div className="webinar-detail-access-full">
                  <span>Instructions d'accès</span>

                  <strong>{webinar.access_instructions || "—"}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================
            AGENDA
        ================================================== */}

        {activeTab === "agenda" && (
          <>
            <div className="webinar-detail-section-title">Agenda</div>

            {webinar.agenda?.length ? (
              <div className="webinar-detail-program-list">
                {webinar.agenda.map((item, index) => (
                  <div key={index} className="webinar-detail-program-row">
                    <span className="webinar-detail-program-time">
                      {index + 1}
                    </span>

                    <strong className="webinar-detail-program-title">
                      {item}
                    </strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="webinar-detail-empty">
                Aucune session programmée.
              </div>
            )}

            {webinar.key_topics?.length ? (
              <div className="webinar-detail-subsection">
                <h3>Thématiques clés</h3>

                <div className="webinar-detail-tags">
                  {webinar.key_topics.map((topic, index) => (
                    <span key={index}>{topic}</span>
                  ))}
                </div>
              </div>
            ) : null}

            {webinar.objectives?.length ? (
              <div className="webinar-detail-subsection">
                <h3>Objectifs</h3>

                <div className="webinar-detail-program-list">
                  {webinar.objectives.map((item, index) => (
                    <div key={index} className="webinar-detail-program-row">
                      <span className="webinar-detail-program-time">
                        {index + 1}
                      </span>

                      <strong className="webinar-detail-program-title">
                        {item}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}

        {/* ===================================================
            INTERVENANTS
        ================================================== */}

        {activeTab === "intervenants" && (
          <>
            {webinar.speakers?.length ? (
              <div className="webinar-detail-speakers-grid">
                {webinar.speakers.map((speaker) => (
                  <div key={speaker.id} className="webinar-detail-speaker-card">
                    <div className="webinar-detail-speaker-avatar">
                      {(speaker.full_name || "?").charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <strong>{speaker.full_name}</strong>

                      <p>
                        {[speaker.title, speaker.organization]
                          .filter(Boolean)
                          .join(" — ") || "—"}
                      </p>

                      {speaker.bio && (
                        <div className="webinar-detail-speaker-bio">
                          {speaker.bio}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="webinar-detail-empty">
                Aucun intervenant ajouté.
              </div>
            )}
          </>
        )}

        {/* ===================================================
            INSCRIPTION
        ================================================== */}

        {activeTab === "inscription" && (
          <>
            <p className="webinar-detail-empty-hint">
              Page d'inscription publique :{" "}
              <code>
                /inscription/webinaire/
                {webinar.public_token}
              </code>
            </p>

            {webinar.registration_fields?.length ? (
              <div className="webinar-registration-fields-table">
                <div className="webinar-registration-field-row webinar-registration-field-header">
                  <span>Champ</span>

                  <span>Type</span>

                  <span>Obligation</span>
                </div>

                {webinar.registration_fields.map((field, index) => (
                  <div
                    key={field.key || index}
                    className="webinar-registration-field-row"
                  >
                    <span className="webinar-registration-field-label">
                      {field.label}
                    </span>

                    <span className="webinar-registration-field-type">
                      {field.type}
                    </span>

                    <span
                      className={
                        field.required
                          ? "webinar-badge-required"
                          : "webinar-badge-optional"
                      }
                    >
                      {field.required ? "Obligatoire" : "Facultatif"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="webinar-detail-empty">
                Aucun champ d'inscription.
              </div>
            )}

            <div className="webinar-registration-free-note">
              <strong>Participation gratuite</strong>

              <p>
                Aucun paiement n'est demandé pour l'inscription à ce webinaire.
              </p>
            </div>
          </>
        )}

        {/* ===================================================
            PARTICIPANTS
        ================================================== */}

        {activeTab === "participants" && (
          <>
            <div
              className="webinar-detail-participants-header"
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

                <span
                  style={{
                    marginLeft: "8px",
                    color: "#666",
                  }}
                >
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
              <p className="webinar-detail-empty">Chargement...</p>
            ) : registrations.length === 0 ? (
              <p className="webinar-detail-empty">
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
                  </tr>
                </thead>

                <tbody>
                  {registrations.map((registration) => (
                    <tr key={registration.id}>
                      <td>
                        {registration.participant_first_name}{" "}
                        {registration.participant_last_name}
                      </td>

                      <td>{registration.participant_email}</td>

                      <td>{registration.participant_phone || "—"}</td>

                      <td>{registration.participant_organization || "—"}</td>

                      <td>
                        <select
                          value={registration.status}
                          onChange={(event) =>
                            handleRegistrationStatusChange(
                              registration.id,
                              event.target.value,
                            )
                          }
                          className={`registration-status-select registration-status-${registration.status}`}
                        >
                          <option value="pending">🟠 En attente</option>

                          <option value="confirmed">🟢 Confirmé</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {/* ===================================================
            STATISTIQUES
        ================================================== */}

        {activeTab === "statistiques" && (
          <div className="webinar-detail-placeholder">
            <FileText size={28} />

            <strong>Statistiques du webinaire</strong>

            <p>Les statistiques détaillées seront disponibles prochainement.</p>
          </div>
        )}

        {/* ===================================================
            FICHE
        ================================================== */}

        {activeTab === "fiche" && (
          <div className="webinar-detail-fiche">
            <FileText size={28} />

            <h3>Fiche du webinaire</h3>

            <p>
              Téléchargez la fiche PDF du webinaire avec les informations, les
              intervenants, l'agenda, le lien de participation et le QR code
              d'inscription.
            </p>

            <button
              type="button"
              className="btn-submit"
              onClick={handleDownloadWebinarFiche}
            >
              <Download size={16} />
              Télécharger la fiche PDF
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
