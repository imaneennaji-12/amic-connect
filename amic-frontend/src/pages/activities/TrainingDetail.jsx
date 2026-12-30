import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  MapPin,
  Languages,
  Users,
  CreditCard,
  FileText,
  Pencil,
  Trash2,
} from "lucide-react";
import { Download } from "lucide-react";
import {
  listTrainingRegistrations,
  updateTrainingRegistration,
} from "../../api/registrationsApi";
import {
  downloadTrainingParticipantsExcel,
  downloadTrainingFiche,
} from "../../api/trainingsApi";
import {
  getTraining,
  deleteTraining,
  updateTrainingStatus,
} from "../../api/trainingsApi";

import "./TrainingDetail.css";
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

export default function TrainingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [training, setTraining] = useState(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("informations");
  const [registrations, setRegistrations] = useState([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);

  useEffect(() => {
    if (activeTab !== "participants" || !training) return;
    setRegistrationsLoading(true);
    listTrainingRegistrations(training.id)
      .then(setRegistrations)
      .catch((err) => console.error("Erreur chargement inscriptions :", err))
      .finally(() => setRegistrationsLoading(false));
  }, [activeTab, training]);

  /* =========================================================
     CHARGEMENT DE LA FORMATION
  ========================================================= */

  useEffect(() => {
    setLoading(true);

    getTraining(id)
      .then((data) => {
        setTraining(data);
      })
      .catch((err) => {
        console.error("Erreur chargement formation :", err);

        setTraining(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  /* =========================================================
     SUPPRESSION
  ========================================================= */
  const handleDownloadParticipantsExcel = async () => {
    try {
      await downloadTrainingParticipantsExcel(training.id, training.title);
    } catch (err) {
      console.error("Erreur téléchargement Excel des participants :", err);
    }
  };

  const handleRegistrationStatusChange = async (regId, newStatus) => {
    try {
      const updated = await updateTrainingRegistration(training.id, regId, {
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
      const updated = await updateTrainingRegistration(training.id, regId, {
        payment_status: newPaymentStatus,
      });
      setRegistrations((regs) =>
        regs.map((r) => (r.id === regId ? updated : r)),
      );
    } catch (err) {
      console.error("Erreur mise à jour paiement :", err.response?.data || err);
    }
  };
  const handleStatusChange = async (newStatus) => {
    setStatusUpdating(true);

    try {
      const updated = await updateTrainingStatus(training.id, newStatus);

      setTraining(updated);
    } catch (err) {
      console.error("Erreur changement de statut :", err);
    } finally {
      setStatusUpdating(false);
    }
  };
  const handleDelete = async () => {
    if (!training) return;

    const confirmed = window.confirm(
      `Supprimer définitivement « ${training.title} » ? Cette action est irréversible.`,
    );

    if (!confirmed) return;

    try {
      await deleteTraining(training.id);

      alert("La formation a été supprimée avec succès.");

      navigate("/activities/trainings");
    } catch (err) {
      console.error("Erreur suppression formation :", err);

      alert(
        err?.response?.data?.detail ||
          "La suppression de la formation a échoué.",
      );
    }
  };

  /* =========================================================
     FORMAT DATE
  ========================================================= */

  const formatDate = (iso) => {
    if (!iso) return "—";

    return new Date(iso).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  /* =========================================================
     FORMAT HEURE
  ========================================================= */

  const formatTimeRange = () => {
    if (!training?.start_datetime) return "—";

    const start = new Date(training.start_datetime);

    const startStr = start.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (!training.end_datetime) {
      return startStr;
    }

    const end = new Date(training.end_datetime);

    const endStr = end.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    return `${startStr} – ${endStr}`;
  };

  /* =========================================================
     LANGUE
  ========================================================= */

  const formatLanguage = (language) => {
    if (language === "fr") return "Français";
    if (language === "en") return "Anglais";
    if (language === "ar") return "Arabe";

    return language || "—";
  };

  /* =========================================================
     CHARGEMENT
  ========================================================= */

  if (loading) {
    return <div className="training-detail-loading">Chargement...</div>;
  }

  if (!training) {
    return (
      <div className="training-detail-loading">Formation introuvable.</div>
    );
  }

  return (
    <div className="training-detail">
      {/* =====================================================
          FIL D'ARIANE
      ====================================================== */}

      <div className="training-detail-breadcrumb">
        <button type="button" onClick={() => navigate("/activities/trainings")}>
          Activités
        </button>

        <span>&gt;</span>

        <strong>{training.title}</strong>
      </div>

      {/* =====================================================
          HEADER
      ====================================================== */}

      <div className="training-detail-header">
        <div className="training-detail-header-top">
          <div className="training-detail-badges">
            <span className="badge badge-training">Formation</span>

            <span className={`badge badge-status-${training.status}`}>
              {STATUS_LABELS[training.status] ?? training.status}
            </span>
          </div>

          <div className="training-detail-actions">
            {training.status === "draft" && (
              <button
                className="btn-validate"
                disabled={statusUpdating}
                onClick={() => handleStatusChange("published")}
              >
                Publier
              </button>
            )}

            {training.status === "published" && (
              <button
                className="btn-validate"
                disabled={statusUpdating}
                onClick={() => handleStatusChange("completed")}
              >
                Terminer
              </button>
            )}

            <button
              type="button"
              className="training-detail-edit-button"
              onClick={() =>
                navigate(`/activities/trainings/${training.id}/edit`)
              }
            >
              <Pencil size={15} />
              Modifier
            </button>

            <button
              type="button"
              className="training-detail-delete-button"
              onClick={handleDelete}
            >
              <Trash2 size={15} />
              Supprimer
            </button>
          </div>
        </div>

        <h1>{training.title}</h1>

        <div className="training-detail-meta">
          <span>
            <Calendar size={14} />
            {formatDate(training.start_datetime)}
          </span>

          <span>
            <Clock size={14} />
            {formatTimeRange()}
          </span>

          {training.location && (
            <span>
              <MapPin size={14} />
              {training.location}
            </span>
          )}

          {training.language && (
            <span>
              <Languages size={14} />
              {formatLanguage(training.language)}
            </span>
          )}

          <span>
            <Users size={14} />
            {training.registrations_count ?? 0} inscrits
          </span>

          <span>
            <CreditCard size={14} />
            {training.price ?? 0} MAD
          </span>
        </div>
      </div>

      {/* =====================================================
          ONGLETS
      ====================================================== */}

      <div className="training-detail-tabs">
        {TABS.map((tab) => (
          <button
            type="button"
            key={tab.key}
            className={`training-detail-tab ${
              activeTab === tab.key ? "training-detail-tab-active" : ""
            }`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}

            {tab.key === "participants" &&
              ` (${training.registrations_count ?? 0})`}
          </button>
        ))}
      </div>

      {/* =====================================================
          CONTENU
      ====================================================== */}

      <div className="training-detail-content">
        {/* ===================================================
            INFORMATIONS
        ==================================================== */}

        {activeTab === "informations" && (
          <div className="training-detail-info-wrapper">
            <div className="training-detail-info-grid">
              <div>
                <span className="training-detail-info-label">Description</span>

                <p>{training.description || "—"}</p>
              </div>

              <div>
                <span className="training-detail-info-label">
                  Type de formation
                </span>

                <p>{training.category || "—"}</p>
              </div>

              <div>
                <span className="training-detail-info-label">Public cible</span>

                <p>{training.target_audience || "—"}</p>
              </div>

              <div>
                <span className="training-detail-info-label">Lieu</span>

                <p>{training.location || "—"}</p>
              </div>

              <div>
                <span className="training-detail-info-label">Ville</span>

                <p>{training.city || "—"}</p>
              </div>

              <div>
                <span className="training-detail-info-label">Organisateur</span>

                <p>{training.organizer || "—"}</p>
              </div>

              <div>
                <span className="training-detail-info-label">Capacité</span>

                <p>
                  {training.capacity_max
                    ? `${training.capacity_max} places`
                    : "—"}
                </p>
              </div>

              <div>
                <span className="training-detail-info-label">Contact</span>

                <p>{training.contact || "—"}</p>
              </div>

              <div>
                <span className="training-detail-info-label">
                  Date de début
                </span>

                <p>{formatDate(training.start_datetime)}</p>
              </div>

              <div>
                <span className="training-detail-info-label">Date de fin</span>

                <p>{formatDate(training.end_datetime)}</p>
              </div>
            </div>

            {/* ================================
                PAIEMENT
            ================================= */}

            <div className="training-detail-payment-section">
              <h3>
                <CreditCard size={17} />
                Informations de paiement
              </h3>

              <div className="training-detail-payment-grid">
                <div>
                  <span>Prix</span>
                  <strong>{training.price ?? "—"} MAD</strong>
                </div>

                <div>
                  <span>Mode de paiement</span>
                  <strong>Virement bancaire</strong>
                </div>

                <div>
                  <span>Bénéficiaire</span>
                  <strong>{training.payment_beneficiary || "—"}</strong>
                </div>

                <div>
                  <span>Banque</span>
                  <strong>{training.payment_bank || "—"}</strong>
                </div>

                <div>
                  <span>RIB</span>
                  <strong>{training.payment_rib || "—"}</strong>
                </div>

                <div>
                  <span>SWIFT</span>
                  <strong>{training.payment_swift || "—"}</strong>
                </div>

                <div>
                  <span>Date limite de paiement</span>
                  <strong>{formatDate(training.payment_due_date)}</strong>
                </div>

                <div className="training-detail-payment-full">
                  <span>Instructions de paiement</span>

                  <p>{training.payment_instructions || "—"}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================
            PROGRAMME
        ==================================================== */}

        {activeTab === "programme" && (
          <>
            {training.program_description && (
              <div className="training-detail-program-intro">
                <span>Présentation du programme</span>

                <p>{training.program_description}</p>
              </div>
            )}

            {training.program_items?.length === 0 ? (
              <p className="training-detail-empty">
                Aucune session programmée.
              </p>
            ) : (
              <div className="training-detail-program-list">
                {training.program_items.map((item) => (
                  <div key={item.id} className="training-detail-program-row">
                    <span className="training-detail-program-time">
                      {item.start_time || "—"}
                    </span>

                    <span className="training-detail-program-duration">
                      {item.duration || "—"}
                    </span>

                    <span className="training-detail-program-title">
                      {item.title || "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ===================================================
            INTERVENANTS
        ==================================================== */}

        {activeTab === "intervenants" && (
          <>
            {training.speakers?.length === 0 ? (
              <p className="training-detail-empty">Aucun intervenant ajouté.</p>
            ) : (
              <div className="training-detail-speakers-grid">
                {training.speakers.map((speaker) => (
                  <div
                    key={speaker.id}
                    className="training-detail-speaker-card"
                  >
                    <div className="training-detail-speaker-avatar">
                      {speaker.full_name?.charAt(0)?.toUpperCase() || "?"}
                    </div>

                    <div>
                      <strong>{speaker.full_name}</strong>

                      <p>
                        {[speaker.title, speaker.organization]
                          .filter(Boolean)
                          .join(" — ") || "—"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ===================================================
            INSCRIPTION
        ==================================================== */}

        {activeTab === "inscription" && (
          <>
            <p className="training-detail-empty-hint">
              Page d'inscription publique :{" "}
              <code>
                /inscription/formation/
                {training.public_token}
              </code>
            </p>

            <div className="training-registration-fields-table">
              <div className="training-registration-field-row training-registration-field-header">
                <span>Champ</span>
                <span>Type</span>
                <span>Obligation</span>
              </div>

              {(training.registration_fields || []).map((field) => (
                <div
                  key={field.key}
                  className="training-registration-field-row"
                >
                  <span className="training-registration-field-label">
                    {field.label}
                  </span>

                  <span className="training-registration-field-type">
                    {field.type}
                  </span>

                  <span
                    className={
                      field.required
                        ? "training-badge-required"
                        : "training-badge-optional"
                    }
                  >
                    {field.required ? "Obligatoire" : "Facultatif"}
                  </span>
                </div>
              ))}
            </div>

            <div className="training-registration-payment-note">
              <strong>Paiement de la formation</strong>

              <p>
                La formation est payante. Le règlement s'effectue exclusivement
                par virement bancaire.
              </p>
            </div>
          </>
        )}

        {/* ===================================================
            PARTICIPANTS
        ==================================================== */}

        {activeTab === "participants" && (
          <>
            <div
              className="training-detail-participants-header"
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
              <p className="training-detail-empty">Chargement...</p>
            ) : registrations.length === 0 ? (
              <p className="training-detail-empty">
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
                    <th>Paiement</th>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
        {/* ===================================================
            STATISTIQUES
        ==================================================== */}

        {activeTab === "statistiques" && (
          <div className="training-detail-placeholder">
            <FileText size={28} />

            <strong>Statistiques de la formation</strong>

            <p>Les statistiques détaillées seront disponibles prochainement.</p>
          </div>
        )}

        {/* ===================================================
            FICHE
        ==================================================== */}

        {activeTab === "fiche" && (
          <div className="training-detail-fiche">
            <p>
              Télécharge la fiche PDF de cette formation : image de couverture,
              informations clés, intervenants et QR code d'inscription.
            </p>
            <button
              className="btn-submit"
              onClick={() => downloadTrainingFiche(training.id, training.title)}
            >
              <Download size={16} /> Télécharger la fiche PDF
            </button>
          </div>
        )}

        {/* ===================================================
            RAPPORT
        ==================================================== */}

        {activeTab === "rapport" && (
          <div className="training-detail-placeholder">
            <FileText size={28} />

            <strong>Rapport de la formation</strong>

            <p>Le rapport post-formation sera disponible prochainement.</p>
          </div>
        )}
      </div>
    </div>
  );
}
