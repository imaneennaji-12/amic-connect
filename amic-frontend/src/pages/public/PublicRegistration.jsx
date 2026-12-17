import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Calendar, Clock, MapPin, Check, AlertCircle } from "lucide-react";
import { getPublicEvent, getFullImageUrl } from "../../api/eventsApi";
import { publicRegister } from "../../api/registrationsApi";
import amicLogo from "../../assets/amic-logo.png";
import "./PublicRegistration.css";

// Les champs "standards" correspondent à des colonnes précises attendues par
// le backend (PublicRegistrationCreate). Tout le reste part dans custom_answers.
const STANDARD_KEY_MAP = {
  first_name: "first_name",
  last_name: "last_name",
  email: "email",
  phone: "phone",
  organization: "organization",
  role: "role",
};

const FALLBACK_FIELDS = [
  { key: "first_name", label: "Prénom", type: "text", required: true },
  { key: "last_name", label: "Nom", type: "text", required: true },
  { key: "email", label: "Email", type: "email", required: true },
];

export default function PublicRegistration() {
  const { token } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [values, setValues] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    getPublicEvent(token)
      .then(setEvent)
      .catch(() =>
        setLoadError(
          "Cet événement est introuvable ou les inscriptions ne sont pas encore ouvertes.",
        ),
      )
      .finally(() => setLoading(false));
  }, [token]);

  const fields = event?.registration_fields?.length
    ? event.registration_fields
    : FALLBACK_FIELDS;

  const handleChange = (key, value) => {
    setValues((v) => ({ ...v, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    const missing = fields.find((f) => f.required && !values[f.key]?.trim());
    if (missing) {
      setSubmitError(`Le champ "${missing.label}" est obligatoire.`);
      return;
    }

    const payload = { custom_answers: {} };
    fields.forEach((f) => {
      const standardKey = STANDARD_KEY_MAP[f.key];
      if (standardKey) {
        payload[standardKey] = values[f.key] || "";
      } else {
        payload.custom_answers[f.key] = values[f.key] || "";
      }
    });

    setSubmitting(true);
    try {
      await publicRegister(token, payload);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err.response?.data?.detail ||
          "Une erreur est survenue, veuillez réessayer.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="public-reg-page public-reg-centered">Chargement...</div>
    );
  }

  if (loadError) {
    return (
      <div className="public-reg-page public-reg-centered">
        <div className="public-reg-message">
          <AlertCircle size={32} color="#b42318" />
          <p>{loadError}</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="public-reg-page public-reg-centered">
        <div className="public-reg-message">
          <div className="public-reg-success-icon">
            <Check size={24} />
          </div>
          <h1>Inscription enregistrée</h1>
          <p>
            Merci, votre inscription à « {event.title} » a bien été prise en
            compte. Vous recevrez une confirmation par e-mail.
          </p>
        </div>
      </div>
    );
  }

  const formatDate = (iso) =>
    new Date(iso).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="public-reg-page">
      <div className="public-reg-container">
        {event.image && (
          <div className="public-reg-cover-wrap">
            <img
              src={getFullImageUrl(event.image)}
              alt=""
              className="public-reg-cover"
            />
          </div>
        )}

        <div className="public-reg-left">
          <img src={amicLogo} alt="AMIC" className="public-reg-logo" />

          <h1>{event.title}</h1>

          <div className="public-reg-meta">
            <span>
              <Calendar size={15} /> {formatDate(event.start_datetime)}
            </span>
            <span>
              <Clock size={15} /> {formatTime(event.start_datetime)}
            </span>
            {event.location && (
              <span>
                <MapPin size={15} /> {event.location}
              </span>
            )}
          </div>

          {event.description && (
            <p className="public-reg-description">{event.description}</p>
          )}

          <form onSubmit={handleSubmit} className="public-reg-form">
            <h2>Formulaire d'inscription</h2>

            {fields.map((field) => (
              <div key={field.key} className="public-reg-field">
                <label>
                  {field.label}
                  {field.required && (
                    <span className="public-reg-required"> *</span>
                  )}
                </label>
                <input
                  type={field.type === "number" ? "number" : field.type}
                  value={values[field.key] || ""}
                  onChange={(e) => handleChange(field.key, e.target.value)}
                  required={field.required}
                />
              </div>
            ))}

            {submitError && (
              <div className="public-reg-error">
                <AlertCircle size={15} /> {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="public-reg-submit"
            >
              {submitting ? "Envoi..." : "S'inscrire"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
