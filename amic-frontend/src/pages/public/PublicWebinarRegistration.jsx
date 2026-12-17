import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Calendar, Clock, Check, AlertCircle, Video } from "lucide-react";

import { getPublicWebinar, publicRegisterWebinar } from "../../api/webinarsApi";

import amicLogo from "../../assets/amic-logo.png";

import "./PublicRegistration.css";

const STANDARD_KEY_MAP = {
  first_name: "first_name",
  last_name: "last_name",
  email: "email",
  phone: "phone",
  organization: "organization",
  role: "role",
};

const FALLBACK_FIELDS = [
  {
    key: "first_name",
    label: "Prénom",
    type: "text",
    required: true,
  },
  {
    key: "last_name",
    label: "Nom",
    type: "text",
    required: true,
  },
  {
    key: "email",
    label: "Email",
    type: "email",
    required: true,
  },
];

export default function PublicWebinarRegistration() {
  const { token } = useParams();

  const [webinar, setWebinar] = useState(null);

  const [loading, setLoading] = useState(true);

  const [loadError, setLoadError] = useState(null);

  const [values, setValues] = useState({});

  const [submitting, setSubmitting] = useState(false);

  const [submitError, setSubmitError] = useState(null);

  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    getPublicWebinar(token)
      .then(setWebinar)
      .catch(() =>
        setLoadError(
          "Ce webinaire est introuvable ou les inscriptions ne sont pas encore ouvertes.",
        ),
      )
      .finally(() => setLoading(false));
  }, [token]);

  const fields = webinar?.registration_fields?.length
    ? webinar.registration_fields
    : FALLBACK_FIELDS;

  const handleChange = (key, value) => {
    setValues((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setSubmitError(null);

    const missing = fields.find(
      (field) => field.required && !String(values[field.key] || "").trim(),
    );

    if (missing) {
      setSubmitError(`Le champ "${missing.label}" est obligatoire.`);

      return;
    }

    const payload = {
      custom_answers: {},
    };

    fields.forEach((field) => {
      const standardKey = STANDARD_KEY_MAP[field.key];

      if (standardKey) {
        payload[standardKey] = values[field.key] || "";
      } else {
        payload.custom_answers[field.key] = values[field.key] || "";
      }
    });

    setSubmitting(true);

    try {
      await publicRegisterWebinar(token, payload);

      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error?.response?.data?.detail ||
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
            Merci, votre inscription au webinaire « {webinar.title} » a bien été
            prise en compte.
          </p>

          <p>
            Vous recevrez un e-mail lorsque votre inscription sera confirmée.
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
        <div className="public-reg-left">
          <img src={amicLogo} alt="AMIC" className="public-reg-logo" />

          <h1>{webinar.title}</h1>

          {webinar.subtitle && (
            <p className="public-reg-description">{webinar.subtitle}</p>
          )}

          <div className="public-reg-meta">
            <span>
              <Calendar size={15} />

              {formatDate(webinar.start_datetime)}
            </span>

            <span>
              <Clock size={15} />

              {formatTime(webinar.start_datetime)}
            </span>

            <span>
              <Video size={15} />

              {webinar.platform || "En ligne"}
            </span>
          </div>

          {webinar.description && (
            <p className="public-reg-description">{webinar.description}</p>
          )}

          <div className="public-reg-webinar-info">
            <strong>Participation gratuite</strong>

            <span>
              Après confirmation, vous recevrez les informations nécessaires
              pour participer au webinaire.
            </span>
          </div>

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
                  onChange={(event) =>
                    handleChange(field.key, event.target.value)
                  }
                  required={field.required}
                />
              </div>
            ))}

            {submitError && (
              <div className="public-reg-error">
                <AlertCircle size={15} />

                {submitError}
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
