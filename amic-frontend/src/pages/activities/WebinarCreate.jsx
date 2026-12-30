import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Video, ChevronRight, ImagePlus, Trash2, Plus } from "lucide-react";
import { useForm, useFieldArray } from "react-hook-form";

import "./WebinarCreate.css";
import "./ActivityPages.css";
import {
  createWebinar,
  updateWebinar,
  getWebinar,
  uploadSpeakerPhoto,
  uploadWebinarImage,
} from "../../api/webinarsApi";
import { validateCoverImage } from "../../utils/coverImage";
const STEPS = [
  { key: "general", label: "Informations générales" },
  { key: "access", label: "Accès au webinaire" },
  { key: "agenda", label: "Agenda" },
  { key: "topics", label: "Thématiques clés" },
  { key: "objectives", label: "Objectifs" },
  { key: "speakers", label: "Intervenants" },
  { key: "registration", label: "Inscription" },
  { key: "review", label: "Récapitulatif" },
];

export default function WebinarCreate() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [currentStep, setCurrentStep] = useState(0);
  const [imageError, setImageError] = useState("");

  const { register, watch, getValues, control, handleSubmit, reset } = useForm({
    defaultValues: {
      image: undefined,

      title: "",
      subtitle: "",
      description: "",

      start_date: "",
      end_date: "",
      start_time: "",
      end_time: "",

      language: "fr",
      category: "webinaire",
      target_audience: "",
      organizer: "Association AMIC",
      contact: "info@amic.org.ma",
      capacity_max: "",

      platform: "",
      meeting_url: "",
      meeting_password: "",
      access_instructions: "",

      agenda: [],
      key_topics: [],
      objectives: [],

      speakers: [],

      registration_fields: [
        {
          key: "last_name",
          label: "Nom",
          type: "text",
          required: true,
        },
        {
          key: "first_name",
          label: "Prénom",
          type: "text",
          required: true,
        },
        {
          key: "email",
          label: "Email",
          type: "email",
          required: true,
        },
        {
          key: "phone",
          label: "Téléphone",
          type: "tel",
          required: false,
        },
        {
          key: "organization",
          label: "Organisation",
          type: "text",
          required: true,
        },
        {
          key: "role",
          label: "Fonction",
          type: "text",
          required: false,
        },
      ],
    },
  });

  const agendaArray = useFieldArray({
    control,
    name: "agenda",
  });

  const topicsArray = useFieldArray({
    control,
    name: "key_topics",
  });

  const objectivesArray = useFieldArray({
    control,
    name: "objectives",
  });

  const speakerArray = useFieldArray({
    control,
    name: "speakers",
  });

  const registrationArray = useFieldArray({
    control,
    name: "registration_fields",
  });
  useEffect(() => {
    if (!isEditMode) return;

    const loadWebinar = async () => {
      try {
        const data = await getWebinar(id);

        console.log("Webinaire chargé pour modification :", data);

        // =====================================================
        // Conversion des dates pour les champs HTML
        // =====================================================

        const startDate = data.start_datetime
          ? new Date(data.start_datetime).toISOString().slice(0, 10)
          : "";

        const startTime = data.start_datetime
          ? new Date(data.start_datetime).toISOString().slice(11, 16)
          : "";

        const endDate = data.end_datetime
          ? new Date(data.end_datetime).toISOString().slice(0, 10)
          : "";

        const endTime = data.end_datetime
          ? new Date(data.end_datetime).toISOString().slice(11, 16)
          : "";

        // =====================================================
        // Conversion agenda
        // Backend : ["Sujet 1", "Sujet 2"]
        // Formulaire : [{ text: "Sujet 1" }, ...]
        // =====================================================

        const agenda = (data.agenda || []).map((item) => ({
          text: item,
        }));

        // =====================================================
        // Conversion thématiques
        // =====================================================

        const keyTopics = (data.key_topics || []).map((item) => ({
          text: item,
        }));

        // =====================================================
        // Conversion objectifs
        // =====================================================

        const objectives = (data.objectives || []).map((item) => ({
          text: item,
        }));

        // =====================================================
        // Champs inscription
        // =====================================================

        const registrationFields = data.registration_fields || [];

        // =====================================================
        // Intervenants
        // =====================================================

        const speakers = (data.speakers || []).map((speaker) => ({
          full_name: speaker.full_name || "",
          title: speaker.title || "",
          organization: speaker.organization || "",
          bio: speaker.bio || "",
          photo: undefined,
          existing_photo: speaker.photo || null,
        }));

        // =====================================================
        // PRÉREMPLISSAGE DU FORMULAIRE
        // =====================================================

        reset({
          image: undefined,

          title: data.title || "",
          subtitle: data.subtitle || "",
          description: data.description || "",

          start_date: startDate,
          end_date: endDate,
          start_time: startTime,
          end_time: endTime,

          language: data.language || "fr",
          category: data.category || "webinaire",
          target_audience: data.target_audience || "",
          organizer: data.organizer || "Association AMIC",
          contact: data.contact || "info@amic.org.ma",
          capacity_max: data.capacity_max ?? "",

          platform: data.platform || "",
          meeting_url: data.meeting_url || "",
          meeting_password: data.meeting_password || "",
          access_instructions: data.access_instructions || "",

          agenda,
          key_topics: keyTopics,
          objectives,

          speakers,

          registration_fields: registrationFields,
        });
      } catch (error) {
        console.error("Erreur chargement webinaire :", error);

        alert(
          error?.response?.data?.detail ||
            "Impossible de charger le webinaire.",
        );

        navigate("/activities/webinars");
      }
    };

    loadWebinar();
  }, [id, isEditMode, reset, navigate]);

  const stepKey = STEPS[currentStep].key;

  const goNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((step) => step + 1);
    }
  };

  const goPrevious = () => {
    if (currentStep > 0) {
      setCurrentStep((step) => step - 1);
    }
  };

  const handleCreateWebinar = async (data) => {
    try {
      const imageFile = data.image?.[0];
      const imageValidationError = validateCoverImage(imageFile, !isEditMode);
      if (imageValidationError) {
        setImageError(imageValidationError);
        setCurrentStep(0);
        return;
      }
      setImageError("");

      // =====================================================
      // VALIDATIONS MINIMALES
      // =====================================================

      if (!data.title?.trim()) {
        alert("Le titre du webinaire est obligatoire.");
        setCurrentStep(0);
        return;
      }

      if (!data.start_date) {
        alert("La date de début est obligatoire.");
        setCurrentStep(0);
        return;
      }

      if (!data.platform?.trim()) {
        alert("La plateforme du webinaire est obligatoire.");
        setCurrentStep(1);
        return;
      }

      if (!data.meeting_url?.trim()) {
        alert("Le lien du webinaire est obligatoire.");
        setCurrentStep(1);
        return;
      }

      // =====================================================
      // DATE DE DÉBUT
      // =====================================================

      const startTime = data.start_time || "00:00";

      const startDatetime = `${data.start_date}T${startTime}:00`;

      // =====================================================
      // DATE DE FIN
      // =====================================================

      let endDatetime = null;

      if (data.end_date) {
        const endTime = data.end_time || "23:59";
        endDatetime = `${data.end_date}T${endTime}:00`;
      }

      // =====================================================
      // CAPACITÉ
      // =====================================================

      const capacityMax = data.capacity_max ? Number(data.capacity_max) : null;

      // =====================================================
      // AGENDA
      // =====================================================

      const agenda = (data.agenda || [])
        .map((item) => item.text?.trim())
        .filter(Boolean);

      // =====================================================
      // THÉMATIQUES
      // =====================================================

      const keyTopics = (data.key_topics || [])
        .map((item) => item.text?.trim())
        .filter(Boolean);

      // =====================================================
      // OBJECTIFS
      // =====================================================

      const objectives = (data.objectives || [])
        .map((item) => item.text?.trim())
        .filter(Boolean);

      // =====================================================
      // INTERVENANTS
      // =====================================================

      const speakers = (data.speakers || []).map((speaker, index) => ({
        full_name: speaker.full_name,
        title: speaker.title || null,
        organization: speaker.organization || null,
        bio: speaker.bio || null,
        photo: speaker.existing_photo || null,
        display_order: index,
      }));

      // =====================================================
      // PAYLOAD
      // =====================================================

      const payload = {
        // -----------------------------
        // Informations générales
        // -----------------------------

        title: data.title,
        subtitle: data.subtitle || null,
        description: data.description || null,

        category: data.category || null,

        start_datetime: startDatetime,
        end_datetime: endDatetime,

        language: data.language || null,
        target_audience: data.target_audience || null,
        organizer: data.organizer || null,
        contact: data.contact || null,
        capacity_max: capacityMax,

        // -----------------------------
        // Accès
        // -----------------------------

        platform: data.platform,
        meeting_url: data.meeting_url,
        meeting_password: data.meeting_password || null,
        access_instructions: data.access_instructions || null,

        // -----------------------------
        // Contenu
        // -----------------------------

        agenda,
        key_topics: keyTopics,
        objectives,

        // -----------------------------
        // Inscription
        // -----------------------------

        registration_fields: data.registration_fields || [],

        // -----------------------------
        // Intervenants
        // -----------------------------

        speakers,

        // -----------------------------
        // Statut
        // -----------------------------

        status: "draft",
      };

      console.log("Payload webinaire :", payload);

      const savedWebinar = isEditMode
        ? await updateWebinar(id, payload)
        : await createWebinar(payload, imageFile);

      if (isEditMode && imageFile) {
        await uploadWebinarImage(savedWebinar.id, imageFile);
      }

      // Upload des photos, en associant chaque fichier local à l'intervenant
      // enregistré côté backend (même ordre que celui envoyé dans payload.speakers).
      const localSpeakers = data.speakers || [];
      for (let i = 0; i < localSpeakers.length; i++) {
        const photoFile = localSpeakers[i].photo?.[0];
        const savedSpeaker = savedWebinar.speakers?.[i];
        if (photoFile && savedSpeaker) {
          try {
            await uploadSpeakerPhoto(savedSpeaker.id, photoFile);
          } catch (err) {
            console.error("Erreur upload photo intervenant :", err);
          }
        }
      }

      console.log("Webinaire enregistré :", savedWebinar);

      alert(
        isEditMode
          ? "Le webinaire a été mis à jour avec succès."
          : "Le webinaire a été créé avec succès.",
      );

      navigate(isEditMode ? `/activities/webinars/${id}` : "/activities");
    } catch (error) {
      console.error("Erreur création webinaire :", error);

      const detail = error?.response?.data?.detail;
      setImageError(
        typeof detail === "string"
          ? detail
          : "L’enregistrement a échoué. Vérifie l’image et réessaie.",
      );
      setCurrentStep(0);

      if (Array.isArray(detail)) {
        alert(detail.map((item) => item.msg).join("\n"));
      } else {
        alert(
          detail || "Une erreur est survenue lors de la création du webinaire.",
        );
      }
    }
  };

  return (
    <div className="webinar-create">
      {/* =====================================================
          FIL D'ARIANE
      ====================================================== */}

      <div className="webinar-create-breadcrumb">
        <button
          type="button"
          onClick={() => navigate("/activities")}
          className="breadcrumb-back"
        >
          ← Retour
        </button>

        <span>/</span>

        <h1>{isEditMode ? "Modifier le webinaire" : "Créer un webinaire"}</h1>
      </div>

      {/* =====================================================
          ÉTAPES
      ====================================================== */}

      <div className="wizard-tabs">
        {STEPS.map((step, index) => (
          <div key={step.key} className="wizard-tab-item">
            <button
              type="button"
              className={`wizard-tab ${
                index === currentStep ? "wizard-tab-active" : ""
              } ${index < currentStep ? "wizard-tab-done" : ""}`}
              onClick={() => setCurrentStep(index)}
            >
              {index < currentStep ? "✓" : index + 1} {step.label}
            </button>

            {index < STEPS.length - 1 && (
              <ChevronRight size={16} className="wizard-tab-separator" />
            )}
          </div>
        ))}
      </div>

      {/* =====================================================
          CONTENU
      ====================================================== */}

      <div className="webinar-form-section">
        <h2>
          <Video size={18} />
          Étape {currentStep + 1} — {STEPS[currentStep].label}
        </h2>

        {/* ===================================================
            ÉTAPE 1 — INFORMATIONS GÉNÉRALES
        ================================================== */}

        {stepKey === "general" && (
          <>
            {/* IMAGE */}

            <div className="webinar-form-group">
              <label>Image de couverture</label>

              {(() => {
                const imageFileList = watch("image");

                const imageFile = imageFileList?.[0];

                const imageUrl = imageFile
                  ? URL.createObjectURL(imageFile)
                  : null;

                return (
                  <label
                    htmlFor="webinar-image-input"
                    className="webinar-image-upload"
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt="Aperçu"
                        className="webinar-image-preview"
                      />
                    ) : (
                      <>
                        <ImagePlus size={22} />

                        <div>
                          <strong>Ajouter une image</strong>

                          <span>PNG, JPG ou WEBP</span>
                        </div>
                      </>
                    )}
                  </label>
                );
              })()}

              <input
                id="webinar-image-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="webinar-image-file"
                {...register("image")}
              />
              {imageError && (
                <span
                  role="alert"
                  style={{ display: "block", color: "#b42318", marginTop: "0.35rem" }}
                >
                  {imageError}
                </span>
              )}
            </div>

            {/* TITRE */}

            <div className="webinar-form-group">
              <label>Titre du webinaire *</label>

              <input
                type="text"
                {...register("title")}
                placeholder="Ex. Investissement responsable et performance extra-financière"
              />
            </div>

            {/* SOUS-TITRE */}

            <div className="webinar-form-group">
              <label>Sous-titre</label>

              <textarea
                rows={3}
                {...register("subtitle")}
                placeholder="ESG, gouvernance et création de valeur : les nouveaux leviers de performance..."
              />
            </div>

            {/* DESCRIPTION */}

            <div className="webinar-form-group">
              <label>Description</label>

              <textarea
                rows={5}
                {...register("description")}
                placeholder="Présentez le webinaire, son contexte et son intérêt pour les participants..."
              />
            </div>

            {/* DATES */}

            <div className="webinar-form-row">
              <div className="webinar-form-group">
                <label>Date de début *</label>

                <input type="date" {...register("start_date")} />
              </div>

              <div className="webinar-form-group">
                <label>Date de fin</label>

                <input type="date" {...register("end_date")} />
              </div>
            </div>

            {/* HORAIRES */}

            <div className="webinar-form-row">
              <div className="webinar-form-group">
                <label>Heure de début</label>

                <input type="time" {...register("start_time")} />
              </div>

              <div className="webinar-form-group">
                <label>Heure de fin</label>

                <input type="time" {...register("end_time")} />
              </div>
            </div>

            {/* LANGUE */}

            <div className="webinar-form-group">
              <label>Langue</label>

              <select {...register("language")}>
                <option value="fr">Français</option>

                <option value="ar">Arabe</option>

                <option value="en">Anglais</option>
              </select>
            </div>

            {/* CATÉGORIE */}

            <div className="webinar-form-group">
              <label>Catégorie</label>

              <select {...register("category")}>
                <option value="webinaire">Webinaire</option>

                <option value="conference">Conférence en ligne</option>

                <option value="table_ronde">Table ronde</option>

                <option value="masterclass">Masterclass</option>
              </select>
            </div>

            {/* PUBLIC */}

            <div className="webinar-form-group">
              <label>Public cible</label>

              <input
                type="text"
                {...register("target_audience")}
                placeholder="Ex. Investisseurs, professionnels du PE&VC..."
              />
            </div>

            {/* ORGANISATEUR + CONTACT */}

            <div className="webinar-form-row">
              <div className="webinar-form-group">
                <label>Organisateur</label>

                <input type="text" {...register("organizer")} />
              </div>

              <div className="webinar-form-group">
                <label>Contact</label>

                <input type="text" {...register("contact")} />
              </div>
            </div>

            {/* CAPACITÉ */}

            <div className="webinar-form-group">
              <label>Capacité maximale</label>

              <input
                type="number"
                min="1"
                {...register("capacity_max")}
                placeholder="Ex. 200"
              />
            </div>

            {/* GRATUIT */}

            <div className="webinar-free-info">
              <div className="webinar-free-badge">Participation gratuite</div>

              <p>
                Tous les webinaires AMIC sont gratuits. Aucun paiement n'est
                demandé aux participants.
              </p>
            </div>
          </>
        )}

        {/* ===================================================
            ÉTAPE 2 — ACCÈS
        ================================================== */}

        {stepKey === "access" && (
          <>
            <div className="webinar-section-header">
              <div>
                <h3>Accès au webinaire</h3>

                <p>
                  Configurez les informations nécessaires pour permettre aux
                  participants d'accéder au webinaire.
                </p>
              </div>
            </div>

            {/* PLATEFORME */}

            <div className="webinar-form-group">
              <label>Plateforme *</label>

              <select {...register("platform")}>
                <option value="">Sélectionner...</option>

                <option value="Zoom">Zoom</option>

                <option value="Microsoft Teams">Microsoft Teams</option>

                <option value="Google Meet">Google Meet</option>

                <option value="Webex">Webex</option>

                <option value="Autre">Autre</option>
              </select>
            </div>

            {/* LIEN */}

            <div className="webinar-form-group">
              <label>Lien de participation *</label>

              <input
                type="url"
                {...register("meeting_url")}
                placeholder="https://..."
              />
            </div>

            {/* MOT DE PASSE */}

            <div className="webinar-form-group">
              <label>Mot de passe</label>

              <input
                type="text"
                {...register("meeting_password")}
                placeholder="Mot de passe éventuel"
              />
            </div>

            {/* INSTRUCTIONS */}

            <div className="webinar-form-group">
              <label>Instructions d'accès</label>

              <textarea
                rows={5}
                {...register("access_instructions")}
                placeholder="Expliquez aux participants comment rejoindre le webinaire..."
              />
            </div>
          </>
        )}

        {/* ===================================================
            ÉTAPE 3 — AGENDA
        ================================================== */}

        {stepKey === "agenda" && (
          <>
            <div className="webinar-section-header">
              <div>
                <h3>Agenda</h3>

                <p>
                  Ajoutez les principaux sujets qui seront abordés pendant le
                  webinaire.
                </p>
              </div>

              <button
                type="button"
                className="webinar-add-button"
                onClick={() =>
                  agendaArray.append({
                    text: "",
                  })
                }
              >
                <Plus size={15} />
                Ajouter un sujet
              </button>
            </div>

            {agendaArray.fields.length === 0 ? (
              <div className="webinar-array-empty">
                <p>Aucun élément d'agenda ajouté.</p>
              </div>
            ) : (
              <div className="webinar-array-list">
                {agendaArray.fields.map((field, index) => (
                  <div key={field.id} className="webinar-array-row">
                    <span className="webinar-array-number">{index + 1}</span>

                    <input
                      type="text"
                      {...register(`agenda.${index}.text`)}
                      placeholder="Ex. Pourquoi l’ESG est-il devenu un enjeu stratégique ?"
                    />

                    <button
                      type="button"
                      className="webinar-delete-button"
                      onClick={() => agendaArray.remove(index)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ===================================================
            ÉTAPE 4 — THÉMATIQUES
        ================================================== */}

        {stepKey === "topics" && (
          <>
            <div className="webinar-section-header">
              <div>
                <h3>Thématiques clés</h3>

                <p>Identifiez les principaux thèmes associés au webinaire.</p>
              </div>

              <button
                type="button"
                className="webinar-add-button"
                onClick={() =>
                  topicsArray.append({
                    text: "",
                  })
                }
              >
                <Plus size={15} />
                Ajouter une thématique
              </button>
            </div>

            {topicsArray.fields.length === 0 ? (
              <div className="webinar-array-empty">
                <p>Aucune thématique ajoutée.</p>
              </div>
            ) : (
              <div className="webinar-array-list">
                {topicsArray.fields.map((field, index) => (
                  <div key={field.id} className="webinar-array-row">
                    <span className="webinar-array-number">{index + 1}</span>

                    <input
                      type="text"
                      {...register(`key_topics.${index}.text`)}
                      placeholder="Ex. ESG et stratégie d’investissement"
                    />

                    <button
                      type="button"
                      className="webinar-delete-button"
                      onClick={() => topicsArray.remove(index)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ===================================================
            ÉTAPE 5 — OBJECTIFS
        ================================================== */}

        {stepKey === "objectives" && (
          <>
            <div className="webinar-section-header">
              <div>
                <h3>Objectifs</h3>

                <p>
                  Définissez ce que les participants doivent retenir ou
                  comprendre après le webinaire.
                </p>
              </div>

              <button
                type="button"
                className="webinar-add-button"
                onClick={() =>
                  objectivesArray.append({
                    text: "",
                  })
                }
              >
                <Plus size={15} />
                Ajouter un objectif
              </button>
            </div>

            {objectivesArray.fields.length === 0 ? (
              <div className="webinar-array-empty">
                <p>Aucun objectif ajouté.</p>
              </div>
            ) : (
              <div className="webinar-array-list">
                {objectivesArray.fields.map((field, index) => (
                  <div key={field.id} className="webinar-array-row">
                    <span className="webinar-array-number">{index + 1}</span>

                    <input
                      type="text"
                      {...register(`objectives.${index}.text`)}
                      placeholder="Ex. Comprendre les enjeux ESG dans le PE&VC"
                    />

                    <button
                      type="button"
                      className="webinar-delete-button"
                      onClick={() => objectivesArray.remove(index)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ===================================================
            ÉTAPE 6 — INTERVENANTS
        ================================================== */}

        {stepKey === "speakers" && (
          <>
            <div className="webinar-section-header">
              <div>
                <h3>Intervenants</h3>

                <p>Ajoutez les personnes qui participeront au webinaire.</p>
              </div>

              <button
                type="button"
                className="webinar-add-button"
                onClick={() =>
                  speakerArray.append({
                    full_name: "",
                    title: "",
                    organization: "",
                    bio: "",
                    photo: undefined,
                  })
                }
              >
                <Plus size={15} />
                Ajouter un intervenant
              </button>
            </div>

            {speakerArray.fields.length === 0 ? (
              <div className="webinar-array-empty">
                <p>Aucun intervenant ajouté.</p>
              </div>
            ) : (
              <div className="webinar-speakers-list">
                {speakerArray.fields.map((field, index) => {
                  const photoFileList = watch(`speakers.${index}.photo`);

                  const photoFile = photoFileList?.[0];

                  const photoUrl = photoFile
                    ? URL.createObjectURL(photoFile)
                    : null;

                  return (
                    <div key={field.id} className="webinar-speaker-card">
                      <button
                        type="button"
                        className="webinar-speaker-remove"
                        title="Supprimer l'intervenant"
                        onClick={() => speakerArray.remove(index)}
                      >
                        <Trash2 size={15} />
                      </button>

                      {/* PHOTO */}

                      <label
                        htmlFor={`webinar-speaker-photo-${field.id}`}
                        className="webinar-speaker-photo"
                      >
                        {photoUrl ? (
                          <img src={photoUrl} alt="Photo de l'intervenant" />
                        ) : (
                          <ImagePlus size={22} />
                        )}
                      </label>

                      <input
                        id={`webinar-speaker-photo-${field.id}`}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="webinar-speaker-file"
                        {...register(`speakers.${index}.photo`)}
                      />

                      {/* CHAMPS */}

                      <div className="webinar-speaker-fields">
                        <div className="webinar-form-group">
                          <label>Nom complet *</label>

                          <input
                            type="text"
                            {...register(`speakers.${index}.full_name`)}
                            placeholder="Ex. Assia Benhida"
                          />
                        </div>

                        <div className="webinar-form-row">
                          <div className="webinar-form-group">
                            <label>Rôle</label>

                            <input
                              type="text"
                              {...register(`speakers.${index}.title`)}
                              placeholder="Ex. Guest speaker"
                            />
                          </div>

                          <div className="webinar-form-group">
                            <label>Organisation</label>

                            <input
                              type="text"
                              {...register(`speakers.${index}.organization`)}
                              placeholder="Ex. Independent Board Member & Senior Advisor"
                            />
                          </div>
                        </div>

                        <div className="webinar-form-group">
                          <label>Biographie</label>

                          <textarea
                            rows={4}
                            {...register(`speakers.${index}.bio`)}
                            placeholder="Présentez brièvement l'intervenant..."
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ===================================================
            ÉTAPE 7 — INSCRIPTION
        ================================================== */}

        {stepKey === "registration" && (
          <>
            <div className="webinar-section-header">
              <div>
                <h3>Formulaire d'inscription</h3>

                <p>
                  Définissez les informations que les participants devront
                  renseigner.
                </p>
              </div>
            </div>

            <div className="webinar-registration-info">
              <div className="webinar-registration-icon">✓</div>

              <div>
                <strong>Formulaire public</strong>

                <span>
                  Le formulaire sera accessible via le lien public du webinaire.
                </span>
              </div>
            </div>

            <div className="webinar-registration-table">
              <div className="webinar-registration-row webinar-registration-header">
                <span>Champ</span>
                <span>Type</span>
                <span>Obligation</span>
                <span></span>
              </div>

              {registrationArray.fields.map((field, index) => (
                <div key={field.id} className="webinar-registration-row">
                  <span className="webinar-registration-label">
                    {field.label}
                  </span>

                  <span className="webinar-registration-type">
                    {field.type}
                  </span>

                  <button
                    type="button"
                    className={
                      field.required
                        ? "webinar-registration-required"
                        : "webinar-registration-optional"
                    }
                    onClick={() => {
                      registrationArray.update(index, {
                        ...field,
                        required: !field.required,
                      });
                    }}
                  >
                    {field.required ? "Obligatoire" : "Facultatif"}
                  </button>

                  {field.custom ? (
                    <button
                      type="button"
                      className="webinar-registration-delete"
                      title="Supprimer le champ"
                      onClick={() => registrationArray.remove(index)}
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              className="webinar-add-field"
              onClick={() =>
                registrationArray.append({
                  key: `custom_${Date.now()}`,
                  label: "",
                  type: "text",
                  required: false,
                  custom: true,
                })
              }
            >
              <Plus size={15} />
              Ajouter un champ personnalisé
            </button>

            {registrationArray.fields.some((field) => field.custom) && (
              <div className="webinar-custom-fields">
                {registrationArray.fields.map((field, index) =>
                  field.custom ? (
                    <div key={field.id} className="webinar-custom-field">
                      <div className="webinar-form-group">
                        <label>Nom du champ</label>

                        <input
                          type="text"
                          {...register(`registration_fields.${index}.label`)}
                          placeholder="Ex. Fonction"
                        />
                      </div>

                      <div className="webinar-form-group">
                        <label>Type</label>

                        <select
                          {...register(`registration_fields.${index}.type`)}
                        >
                          <option value="text">Texte</option>

                          <option value="email">Email</option>

                          <option value="tel">Téléphone</option>

                          <option value="number">Nombre</option>
                        </select>
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            )}

            <div className="webinar-free-info">
              <div className="webinar-free-badge">Participation gratuite</div>

              <p>
                Aucun paiement n'est demandé pour l'inscription au webinaire.
              </p>
            </div>
          </>
        )}

        {/* ===================================================
            ÉTAPE 8 — RÉCAPITULATIF
        ================================================== */}

        {stepKey === "review" && (
          <>
            <div className="webinar-review-intro">
              <h3>Vérifiez les informations du webinaire</h3>

              <p>
                Vérifiez les informations avant de créer définitivement le
                webinaire.
              </p>
            </div>

            {/* INFORMATIONS */}

            <div className="webinar-review-section">
              <div className="webinar-review-section-title">
                Informations générales
              </div>

              <div className="webinar-review-grid">
                <div className="webinar-review-item webinar-review-full">
                  <span>Titre</span>
                  <strong>{getValues("title") || "—"}</strong>
                </div>

                <div className="webinar-review-item webinar-review-full">
                  <span>Sous-titre</span>
                  <strong>{getValues("subtitle") || "—"}</strong>
                </div>

                <div className="webinar-review-item webinar-review-full">
                  <span>Description</span>
                  <strong>{getValues("description") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Date de début</span>
                  <strong>{getValues("start_date") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Date de fin</span>
                  <strong>{getValues("end_date") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Horaire</span>
                  <strong>
                    {getValues("start_time") || "—"}

                    {getValues("end_time") ? ` → ${getValues("end_time")}` : ""}
                  </strong>
                </div>

                <div className="webinar-review-item">
                  <span>Langue</span>
                  <strong>
                    {getValues("language") === "fr"
                      ? "Français"
                      : getValues("language") === "ar"
                        ? "Arabe"
                        : getValues("language") === "en"
                          ? "Anglais"
                          : "—"}
                  </strong>
                </div>

                <div className="webinar-review-item">
                  <span>Catégorie</span>
                  <strong>{getValues("category") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Public cible</span>
                  <strong>{getValues("target_audience") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Organisateur</span>
                  <strong>{getValues("organizer") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Contact</span>
                  <strong>{getValues("contact") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Capacité</span>
                  <strong>{getValues("capacity_max") || "—"}</strong>
                </div>
              </div>
            </div>

            {/* ACCÈS */}

            <div className="webinar-review-section">
              <div className="webinar-review-section-title">
                Accès au webinaire
              </div>

              <div className="webinar-review-grid">
                <div className="webinar-review-item">
                  <span>Plateforme</span>
                  <strong>{getValues("platform") || "—"}</strong>
                </div>

                <div className="webinar-review-item webinar-review-full">
                  <span>Lien de participation</span>

                  <strong>{getValues("meeting_url") || "—"}</strong>
                </div>

                <div className="webinar-review-item">
                  <span>Mot de passe</span>
                  <strong>{getValues("meeting_password") || "Aucun"}</strong>
                </div>

                <div className="webinar-review-item webinar-review-full">
                  <span>Instructions d'accès</span>

                  <strong>{getValues("access_instructions") || "—"}</strong>
                </div>
              </div>
            </div>

            {/* AGENDA */}

            <div className="webinar-review-section">
              <div className="webinar-review-section-title">Agenda</div>

              {agendaArray.fields.length === 0 ? (
                <div className="webinar-review-empty">
                  Aucun sujet configuré.
                </div>
              ) : (
                <div className="webinar-review-list">
                  {agendaArray.fields.map((field, index) => (
                    <div key={field.id} className="webinar-review-list-row">
                      <span>{index + 1}</span>

                      <strong>
                        {getValues(`agenda.${index}.text`) || "—"}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* THÉMATIQUES */}

            <div className="webinar-review-section">
              <div className="webinar-review-section-title">
                Thématiques clés
              </div>

              {topicsArray.fields.length === 0 ? (
                <div className="webinar-review-empty">
                  Aucune thématique configurée.
                </div>
              ) : (
                <div className="webinar-review-list">
                  {topicsArray.fields.map((field, index) => (
                    <div key={field.id} className="webinar-review-list-row">
                      <span>{index + 1}</span>

                      <strong>
                        {getValues(`key_topics.${index}.text`) || "—"}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* OBJECTIFS */}

            <div className="webinar-review-section">
              <div className="webinar-review-section-title">Objectifs</div>

              {objectivesArray.fields.length === 0 ? (
                <div className="webinar-review-empty">
                  Aucun objectif configuré.
                </div>
              ) : (
                <div className="webinar-review-list">
                  {objectivesArray.fields.map((field, index) => (
                    <div key={field.id} className="webinar-review-list-row">
                      <span>{index + 1}</span>

                      <strong>
                        {getValues(`objectives.${index}.text`) || "—"}
                      </strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* INTERVENANTS */}

            <div className="webinar-review-section">
              <div className="webinar-review-section-title">Intervenants</div>

              {speakerArray.fields.length === 0 ? (
                <div className="webinar-review-empty">
                  Aucun intervenant ajouté.
                </div>
              ) : (
                <div className="webinar-review-speakers">
                  {speakerArray.fields.map((field, index) => (
                    <div key={field.id} className="webinar-review-speaker">
                      <div className="webinar-review-speaker-avatar">
                        {(getValues(`speakers.${index}.full_name`) || "?")
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div>
                        <strong>
                          {getValues(`speakers.${index}.full_name`) || "—"}
                        </strong>

                        <span>
                          {[
                            getValues(`speakers.${index}.title`),
                            getValues(`speakers.${index}.organization`),
                          ]
                            .filter(Boolean)
                            .join(" — ") || "—"}
                        </span>

                        {getValues(`speakers.${index}.bio`) && (
                          <p>{getValues(`speakers.${index}.bio`)}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* INSCRIPTION */}

            <div className="webinar-review-section">
              <div className="webinar-review-section-title">Inscription</div>

              <div className="webinar-review-grid">
                <div className="webinar-review-item webinar-review-full">
                  <span>Nombre de champs</span>

                  <strong>{registrationArray.fields.length}</strong>
                </div>
              </div>
            </div>

            {/* GRATUIT */}

            <div className="webinar-free-info">
              <div className="webinar-free-badge">Participation gratuite</div>

              <p>
                Ce webinaire sera accessible gratuitement aux participants
                inscrits.
              </p>
            </div>
          </>
        )}
      </div>

      {/* =====================================================
          NAVIGATION
      ====================================================== */}

      <div className="webinar-form-actions">
        <button
          type="button"
          className="webinar-button-secondary"
          onClick={
            currentStep === 0 ? () => navigate("/activities") : goPrevious
          }
        >
          {currentStep === 0 ? "Annuler" : "Précédent"}
        </button>

        {currentStep < STEPS.length - 1 ? (
          <button
            type="button"
            className="webinar-button-primary"
            onClick={goNext}
          >
            Suivant
            <ChevronRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            className="webinar-button-primary"
            onClick={handleSubmit(handleCreateWebinar)}
          >
            {isEditMode
              ? "Enregistrer les modifications"
              : "Créer le webinaire"}
          </button>
        )}
      </div>
    </div>
  );
}
