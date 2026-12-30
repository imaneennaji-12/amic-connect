import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  Check,
  ChevronRight,
  ImagePlus,
  Trash2,
  Plus,
} from "lucide-react";

import "./TrainingCreate.css";
import "./ActivityPages.css";
import { useForm, useFieldArray } from "react-hook-form";
import { useParams } from "react-router-dom";
import {
  createTraining,
  updateTraining,
  getTraining,
  uploadTrainingImage,
} from "../../api/trainingsApi";
import { validateCoverImage } from "../../utils/coverImage";
const STEPS = [
  { key: "general", label: "Informations générales" },
  { key: "program", label: "Programme" },
  { key: "speakers", label: "Intervenants" },
  { key: "registration", label: "Inscription" },
  { key: "review", label: "Récapitulatif" },
];

export default function TrainingCreate() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [loadingTraining, setLoadingTraining] = useState(isEditMode);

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
      category: "",
      target_audience: "",
      location: "",
      city: "",
      organizer: "",
      contact: "",
      capacity_max: "",
      price: "",
      payment_method: "bank_transfer",
      payment_beneficiary: "",
      payment_bank: "",
      payment_rib: "",
      payment_swift: "",
      payment_due_date: "",
      payment_instructions: "",
      program_items: [],
      speakers: [],
      registration_fields: [
        { key: "last_name", label: "Nom", type: "text", required: true },
        { key: "first_name", label: "Prénom", type: "text", required: true },
        { key: "email", label: "Email", type: "email", required: true },
        { key: "phone", label: "Téléphone", type: "tel", required: false },
        {
          key: "organization",
          label: "Organisation",
          type: "text",
          required: true,
        },
        { key: "role", label: "Fonction", type: "text", required: false },
      ],
    },
  });
  const programArray = useFieldArray({
    control,
    name: "program_items",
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

    getTraining(id)
      .then((training) => {
        const start = new Date(training.start_datetime);
        const end = training.end_datetime
          ? new Date(training.end_datetime)
          : null;

        reset({
          image: undefined,
          title: training.title,
          subtitle: training.subtitle || "",
          description: training.description || "",
          start_date: start.toISOString().slice(0, 10),
          end_date: end ? end.toISOString().slice(0, 10) : "",
          start_time: start.toISOString().slice(11, 16),
          end_time: end ? end.toISOString().slice(11, 16) : "",
          language: training.language || "fr",
          category: training.category || "",
          target_audience: training.target_audience || "",
          location: training.location || "",
          city: training.city || "",
          organizer: training.organizer || "",
          contact: training.contact || "",
          capacity_max: training.capacity_max || "",

          price: training.price ?? "",
          payment_method: "bank_transfer",
          payment_beneficiary: training.payment_beneficiary || "",
          payment_bank: training.payment_bank || "",
          payment_rib: training.payment_rib || "",
          payment_swift: training.payment_swift || "",
          payment_due_date: training.payment_due_date || "",
          payment_instructions: training.payment_instructions || "",

          program_description: training.program_description || "",
          program_items: (training.program_items || []).map((p) => ({
            start_time: p.start_time || "",
            duration: p.duration || "",
            title: p.title,
          })),

          speakers: (training.speakers || []).map((s) => ({
            full_name: s.full_name,
            title: s.title || "",
            organization: s.organization || "",
          })),

          registration_fields: training.registration_fields?.length
            ? training.registration_fields
            : [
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
                { key: "email", label: "Email", type: "email", required: true },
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
        });
      })
      .catch((err) => console.error("Erreur chargement formation :", err))
      .finally(() => setLoadingTraining(false));
  }, [id, isEditMode]);
  const stepKey = STEPS[currentStep].key;

  const goNext = () => {
    console.log("Données actuelles :", getValues());

    if (currentStep < STEPS.length - 1) {
      setCurrentStep((step) => step + 1);
    }
  };

  const goPrevious = () => {
    if (currentStep > 0) {
      setCurrentStep((step) => step - 1);
    }
  };
  const handleCreateTraining = async (data) => {
    try {
      if (!data.start_date) {
        alert("La date de début est obligatoire.");
        setCurrentStep(0);
        return;
      }

      const startTime = data.start_time || "00:00";
      const startDatetime = `${data.start_date}T${startTime}:00`;

      let endDatetime = null;
      if (data.end_date) {
        const endTime = data.end_time || "23:59";
        endDatetime = `${data.end_date}T${endTime}:00`;
      }

      const capacityMax = data.capacity_max ? Number(data.capacity_max) : null;
      const price = Number(data.price);

      const imageFile = data.image?.[0];
      const imageValidationError = validateCoverImage(imageFile, !isEditMode);
      if (imageValidationError) {
        setImageError(imageValidationError);
        setCurrentStep(0);
        return;
      }
      setImageError("");

      const payload = {
        title: data.title,
        subtitle: data.subtitle || null,
        description: data.description || null,
        category: data.category || null,

        start_datetime: startDatetime,
        end_datetime: endDatetime,

        location: data.location || null,
        city: data.city || null,
        language: data.language || null,
        target_audience: data.target_audience || null,
        organizer: data.organizer || null,
        contact: data.contact || null,
        capacity_max: capacityMax,

        price: price,

        payment_method: "bank_transfer",
        payment_beneficiary: data.payment_beneficiary,
        payment_bank: data.payment_bank,
        payment_rib: data.payment_rib,
        payment_swift: data.payment_swift || null,
        payment_due_date: data.payment_due_date || null,
        payment_instructions: data.payment_instructions || null,

        status: "draft",

        registration_fields: data.registration_fields || [],

        program_description: data.program_description || null,
        program_items: data.program_items || [],

        speakers: (data.speakers || []).map((speaker) => ({
          full_name: speaker.full_name,
          title: speaker.title || null,
          organization: speaker.organization || null,
          photo: null,
        })),
      };
      if (isEditMode) {
        const updatedTraining = await updateTraining(id, payload);

        if (imageFile) {
          await uploadTrainingImage(updatedTraining.id, imageFile);
        }

        alert("La formation a été mise à jour avec succès.");

        navigate(`/activities/trainings/${updatedTraining.id}`);
      } else {
        const createdTraining = await createTraining(payload, imageFile);

        alert("La formation a été créée avec succès.");

        navigate(`/activities/trainings/${createdTraining.id}`);
      }
    } catch (error) {
      console.error("Erreur enregistrement formation :", error);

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
          detail ||
            "Une erreur est survenue lors de l'enregistrement de la formation.",
        );
      }
    }
  };

  return (
    <div className="training-create">
      {/* =====================================================
          FIL D'ARIANE
      ====================================================== */}

      <div className="training-create-breadcrumb">
        <button
          type="button"
          onClick={() => navigate("/activities/trainings")}
          className="breadcrumb-back"
        >
          ← Retour
        </button>

        <span>/</span>

        <h1>{isEditMode ? "Modifier la formation" : "Créer une formation"}</h1>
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

      <div className="training-form-section">
        <h2>
          <BookOpen size={18} />
          Étape {currentStep + 1} — {STEPS[currentStep].label}
        </h2>

        {/* ===================================================
            ÉTAPE 1 — INFORMATIONS GÉNÉRALES
        ================================================== */}

        {stepKey === "general" && (
          <>
            {/* IMAGE DE COUVERTURE */}

            <div className="training-form-group">
              <label>Image de couverture</label>

              {(() => {
                const imageFileList = watch("image");
                const imageFile = imageFileList?.[0];

                const imageUrl = imageFile
                  ? URL.createObjectURL(imageFile)
                  : null;

                return (
                  <label
                    htmlFor="training-image-input"
                    className="training-image-upload"
                  >
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt="Aperçu"
                        className="training-image-preview"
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
                id="training-image-input"
                type="file"
                accept="image/png, image/jpeg, image/webp"
                className="training-image-file"
                {...register("image")}
              />
              {imageError && (
                <span className="activity-image-error" role="alert">
                  {imageError}
                </span>
              )}
            </div>

            {/* TITRE */}

            <div className="training-form-group">
              <label>Titre de la formation *</label>

              <input
                type="text"
                {...register("title")}
                placeholder="Ex. Formation sur l'investissement responsable"
              />
            </div>

            {/* SOUS-TITRE */}

            <div className="training-form-group">
              <label>Sous-titre</label>

              <textarea
                rows={2}
                {...register("subtitle")}
                placeholder="Ex. Comprendre les nouvelles pratiques du capital-investissement..."
              />
            </div>

            {/* DESCRIPTION */}

            <div className="training-form-group">
              <label>Description *</label>

              <textarea
                rows={5}
                {...register("description")}
                placeholder="Présentez la formation, son contenu et son intérêt pour les participants..."
              />
            </div>

            {/* DATES */}

            <div className="training-form-row">
              <div className="training-form-group">
                <label>Date de début *</label>

                <input type="date" {...register("start_date")} />
              </div>

              <div className="training-form-group">
                <label>Date de fin *</label>

                <input type="date" {...register("end_date")} />
              </div>
            </div>

            {/* HORAIRES */}

            <div className="training-form-row">
              <div className="training-form-group">
                <label>Heure de début</label>

                <input type="time" {...register("start_time")} />
              </div>

              <div className="training-form-group">
                <label>Heure de fin</label>

                <input type="time" {...register("end_time")} />
              </div>
            </div>

            {/* LANGUE */}

            <div className="training-form-group">
              <label>Langue</label>

              <select {...register("language")} defaultValue="fr">
                <option value="fr">Français</option>
                <option value="ar">Arabe</option>
                <option value="en">Anglais</option>
              </select>
            </div>

            {/* TYPE DE FORMATION */}

            <div className="training-form-group">
              <label>Type de formation</label>

              <select {...register("category")} defaultValue="">
                <option value="">Sélectionner...</option>
                <option value="formation_professionnelle">
                  Formation professionnelle
                </option>
                <option value="atelier">Atelier</option>
                <option value="workshop">Workshop</option>
                <option value="masterclass">Masterclass</option>
              </select>
            </div>

            {/* PUBLIC CIBLE */}

            <div className="training-form-group">
              <label>Public cible</label>

              <input
                type="text"
                {...register("target_audience")}
                placeholder="Ex. Professionnels de la finance, investisseurs..."
              />
            </div>

            {/* LIEU */}

            <div className="training-form-row">
              <div className="training-form-group">
                <label>Lieu *</label>

                <input
                  type="text"
                  {...register("location")}
                  placeholder="Ex. Siège de l'AMIC"
                />
              </div>

              <div className="training-form-group">
                <label>Ville</label>

                <input
                  type="text"
                  {...register("city")}
                  placeholder="Ex. Casablanca"
                />
              </div>
            </div>

            {/* ORGANISATEUR */}

            <div className="training-form-row">
              <div className="training-form-group">
                <label>Organisateur</label>

                <input
                  type="text"
                  {...register("organizer")}
                  placeholder="Ex. Association AMIC"
                />
              </div>

              <div className="training-form-group">
                <label>Contact</label>

                <input
                  type="text"
                  {...register("contact")}
                  placeholder="Ex. contact@amic.org.ma"
                />
              </div>
            </div>

            {/* CAPACITÉ */}

            <div className="training-form-group">
              <label>Capacité maximale</label>

              <input
                type="number"
                min="1"
                {...register("capacity_max")}
                placeholder="Ex. 30"
              />
            </div>

            {/* =================================================
                PAIEMENT
            ================================================== */}

            <div className="training-divider">Conditions de participation</div>

            <div className="training-paid-info">
              <div className="training-paid-badge">Formation payante</div>

              <p>
                Toutes les formations proposées par l'AMIC sont payantes. Le
                règlement s'effectue exclusivement par virement bancaire.
              </p>
            </div>

            {/* PRIX */}

            <div className="training-form-group">
              <label>Prix de la formation (MAD) *</label>

              <input
                type="number"
                min="0.01"
                step="0.01"
                {...register("price")}
                placeholder="Ex. 6000"
              />
            </div>

            <div className="training-divider">Informations bancaires</div>

            {/* MODE DE PAIEMENT */}

            <div className="training-form-group">
              <label>Mode de paiement *</label>

              <select
                {...register("payment_method")}
                defaultValue="bank_transfer"
              >
                <option value="bank_transfer">Virement bancaire</option>
              </select>
            </div>

            {/* BÉNÉFICIAIRE */}

            <div className="training-form-group">
              <label>Bénéficiaire *</label>

              <input
                type="text"
                {...register("payment_beneficiary")}
                placeholder="Nom du bénéficiaire"
              />
            </div>

            {/* BANQUE + SWIFT */}

            <div className="training-form-row">
              <div className="training-form-group">
                <label>Banque *</label>

                <input
                  type="text"
                  {...register("payment_bank")}
                  placeholder="Ex. CFG Bank"
                />
              </div>

              <div className="training-form-group">
                <label>SWIFT</label>

                <input
                  type="text"
                  {...register("payment_swift")}
                  placeholder="Ex. CAFGMAMC"
                />
              </div>
            </div>

            {/* RIB */}

            <div className="training-form-group">
              <label>RIB *</label>

              <input
                type="text"
                {...register("payment_rib")}
                placeholder="Ex. 050 780 0100104770712001 39"
              />
            </div>

            {/* DATE LIMITE */}

            <div className="training-form-group">
              <label>Date limite de paiement</label>

              <input type="date" {...register("payment_due_date")} />
            </div>

            {/* INSTRUCTIONS */}

            <div className="training-form-group">
              <label>Instructions de paiement</label>

              <textarea
                rows={4}
                {...register("payment_instructions")}
                placeholder="Indiquez les instructions à respecter pour le virement..."
              />
            </div>
          </>
        )}

        {/* ===================================================
            ÉTAPE 2 — PROGRAMME
        ================================================== */}

        {stepKey === "program" && (
          <>
            <p className="training-step-hint">
              Définissez les différentes sessions de la formation, leur horaire,
              leur durée et leur contenu.
            </p>

            <div className="training-program-list">
              <div className="training-program-header">
                <span>Horaire</span>
                <span>Durée</span>
                <span>Module / Session</span>
                <span></span>
              </div>

              {programArray.fields.map((field, index) => (
                <div key={field.id} className="training-program-row">
                  <input
                    type="time"
                    {...register(`program_items.${index}.start_time`)}
                    className="training-program-time"
                  />

                  <input
                    type="text"
                    {...register(`program_items.${index}.duration`)}
                    placeholder="Ex. 1h30"
                    className="training-program-duration"
                  />

                  <input
                    type="text"
                    {...register(`program_items.${index}.title`)}
                    placeholder="Ex. Introduction à l'investissement responsable"
                    className="training-program-title"
                  />

                  <button
                    type="button"
                    className="training-program-remove"
                    title="Supprimer la session"
                    onClick={() => programArray.remove(index)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            {programArray.fields.length === 0 && (
              <div className="training-program-empty">
                <p>Aucune session ajoutée pour le moment.</p>
              </div>
            )}

            <button
              type="button"
              className="training-add-session"
              onClick={() =>
                programArray.append({
                  start_time: "",
                  duration: "",
                  title: "",
                })
              }
            >
              <Plus size={15} />
              Ajouter une session
            </button>

            <div className="training-form-group training-program-description">
              <label>Présentation du programme</label>

              <textarea
                rows={5}
                {...register("program_description")}
                placeholder="Présentez globalement le contenu et le déroulement de la formation..."
              />
            </div>
          </>
        )}

        {/* ===================================================
            ÉTAPE 3 — INTERVENANTS
        ================================================== */}

        {stepKey === "speakers" && (
          <>
            <div className="training-section-header">
              <div>
                <h3>Formateurs et intervenants</h3>

                <p>
                  Ajoutez les personnes qui animeront ou interviendront pendant
                  la formation.
                </p>
              </div>

              <button
                type="button"
                className="training-add-person"
                onClick={() =>
                  speakerArray.append({
                    full_name: "",
                    title: "",
                    organization: "",
                    photo: undefined,
                  })
                }
              >
                <Plus size={15} />
                Ajouter un formateur
              </button>
            </div>

            {speakerArray.fields.length === 0 ? (
              <div className="training-speakers-empty">
                <BookOpen size={28} />

                <strong>Aucun formateur ajouté</strong>

                <span>
                  Ajoutez les formateurs avec leur photo, nom, fonction et
                  organisation.
                </span>
              </div>
            ) : (
              <div className="training-speakers-list">
                {speakerArray.fields.map((field, index) => {
                  const photoFileList = watch(`speakers.${index}.photo`);
                  const photoFile = photoFileList?.[0];

                  const photoUrl = photoFile
                    ? URL.createObjectURL(photoFile)
                    : null;

                  return (
                    <div key={field.id} className="training-speaker-card">
                      <button
                        type="button"
                        className="training-speaker-remove"
                        title="Supprimer le formateur"
                        onClick={() => speakerArray.remove(index)}
                      >
                        <Trash2 size={15} />
                      </button>

                      {/* PHOTO */}

                      <label
                        htmlFor={`training-speaker-photo-${field.id}`}
                        className="training-speaker-photo"
                      >
                        {photoUrl ? (
                          <img src={photoUrl} alt="Photo du formateur" />
                        ) : (
                          <ImagePlus size={22} />
                        )}
                      </label>

                      <input
                        id={`training-speaker-photo-${field.id}`}
                        type="file"
                        accept="image/png, image/jpeg, image/webp"
                        className="training-speaker-file"
                        {...register(`speakers.${index}.photo`)}
                      />

                      {/* CHAMPS */}

                      <div className="training-speaker-fields">
                        <div className="training-form-group">
                          <label>Nom complet *</label>

                          <input
                            type="text"
                            {...register(`speakers.${index}.full_name`)}
                            placeholder="Ex. Ahmed El Mansouri"
                          />
                        </div>

                        <div className="training-form-row">
                          <div className="training-form-group">
                            <label>Fonction</label>

                            <input
                              type="text"
                              {...register(`speakers.${index}.title`)}
                              placeholder="Ex. Directeur"
                            />
                          </div>

                          <div className="training-form-group">
                            <label>Organisation</label>

                            <input
                              type="text"
                              {...register(`speakers.${index}.organization`)}
                              placeholder="Ex. AMIC"
                            />
                          </div>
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
            ÉTAPE 4 — INSCRIPTION
        ================================================== */}

        {stepKey === "registration" && (
          <>
            <div className="training-section-header">
              <div>
                <h3>Formulaire d'inscription</h3>

                <p>
                  Définissez les informations que les participants devront
                  renseigner pour s'inscrire à la formation.
                </p>
              </div>
            </div>

            <div className="training-registration-info">
              <div className="training-registration-icon">✓</div>

              <div>
                <strong>Formulaire public</strong>

                <span>
                  Le formulaire sera accessible depuis le lien public de la
                  formation.
                </span>
              </div>
            </div>

            <div className="training-registration-table">
              <div className="training-registration-row training-registration-header">
                <span>Champ</span>
                <span>Type</span>
                <span>Obligation</span>
                <span></span>
              </div>

              {registrationArray.fields.map((field, index) => (
                <div key={field.id} className="training-registration-row">
                  <span className="training-registration-label">
                    {field.label}
                  </span>

                  <span className="training-registration-type">
                    {field.type}
                  </span>

                  <button
                    type="button"
                    className={
                      field.required
                        ? "training-registration-required"
                        : "training-registration-optional"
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
                      className="training-registration-delete"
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
              className="training-add-field"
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
              <div className="training-custom-fields">
                {registrationArray.fields.map((field, index) =>
                  field.custom ? (
                    <div key={field.id} className="training-custom-field">
                      <div className="training-form-group">
                        <label>Nom du champ</label>

                        <input
                          type="text"
                          {...register(`registration_fields.${index}.label`)}
                          placeholder="Ex. Régime alimentaire"
                        />
                      </div>

                      <div className="training-form-group">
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

            <div className="training-registration-note">
              <strong>Paiement</strong>

              <p>
                Cette formation est payante. Après son inscription, le
                participant recevra les informations nécessaires pour effectuer
                le règlement exclusivement par virement bancaire.
              </p>
            </div>
          </>
        )}

        {/* ===================================================
            ÉTAPE 5 — RÉCAPITULATIF
        ================================================== */}

        {stepKey === "review" && (
          <>
            <div className="training-review-intro">
              <h3>Vérifiez les informations de la formation</h3>

              <p>
                Vérifiez les informations avant de créer définitivement la
                formation.
              </p>
            </div>

            {/* =====================================================
        INFORMATIONS GÉNÉRALES
    ====================================================== */}

            <div className="training-review-section">
              <div className="training-review-section-title">
                Informations générales
              </div>

              <div className="training-review-grid">
                <div className="training-review-item training-review-full">
                  <span>Titre</span>
                  <strong>{getValues("title") || "—"}</strong>
                </div>

                <div className="training-review-item training-review-full">
                  <span>Sous-titre</span>
                  <strong>{getValues("subtitle") || "—"}</strong>
                </div>

                <div className="training-review-item training-review-full">
                  <span>Description</span>
                  <strong>{getValues("description") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Date de début</span>
                  <strong>{getValues("start_date") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Date de fin</span>
                  <strong>{getValues("end_date") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Horaire</span>
                  <strong>
                    {getValues("start_time") || "—"}
                    {getValues("end_time") ? ` → ${getValues("end_time")}` : ""}
                  </strong>
                </div>

                <div className="training-review-item">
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

                <div className="training-review-item">
                  <span>Type de formation</span>
                  <strong>{getValues("category") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Public cible</span>
                  <strong>{getValues("target_audience") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Lieu</span>
                  <strong>{getValues("location") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Ville</span>
                  <strong>{getValues("city") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Organisateur</span>
                  <strong>{getValues("organizer") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Contact</span>
                  <strong>{getValues("contact") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Capacité</span>
                  <strong>{getValues("capacity_max") || "—"}</strong>
                </div>
              </div>
            </div>

            {/* =====================================================
        PAIEMENT
    ====================================================== */}

            <div className="training-review-section">
              <div className="training-review-section-title">Paiement</div>

              <div className="training-paid-info">
                <div className="training-paid-badge">Formation payante</div>

                <p>Règlement exclusivement par virement bancaire.</p>
              </div>

              <div className="training-review-grid">
                <div className="training-review-item">
                  <span>Prix</span>
                  <strong>{getValues("price") || "—"} MAD</strong>
                </div>

                <div className="training-review-item">
                  <span>Mode de paiement</span>
                  <strong>Virement bancaire</strong>
                </div>

                <div className="training-review-item">
                  <span>Bénéficiaire</span>
                  <strong>{getValues("payment_beneficiary") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Banque</span>
                  <strong>{getValues("payment_bank") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>RIB</span>
                  <strong>{getValues("payment_rib") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>SWIFT</span>
                  <strong>{getValues("payment_swift") || "—"}</strong>
                </div>

                <div className="training-review-item">
                  <span>Date limite de paiement</span>
                  <strong>{getValues("payment_due_date") || "—"}</strong>
                </div>

                <div className="training-review-item training-review-full">
                  <span>Instructions de paiement</span>
                  <strong>{getValues("payment_instructions") || "—"}</strong>
                </div>
              </div>
            </div>

            {/* =====================================================
        PROGRAMME
    ====================================================== */}

            <div className="training-review-section">
              <div className="training-review-section-title">Programme</div>

              {programArray.fields.length === 0 ? (
                <div className="training-review-empty">
                  Aucune session configurée.
                </div>
              ) : (
                <div className="training-review-program">
                  {programArray.fields.map((field, index) => {
                    const startTime = getValues(
                      `program_items.${index}.start_time`,
                    );

                    const duration = getValues(
                      `program_items.${index}.duration`,
                    );

                    const title = getValues(`program_items.${index}.title`);
                    if (loadingTraining) {
                      return (
                        <div className="training-create">
                          Chargement de la formation...
                        </div>
                      );
                    }
                    return (
                      <div
                        key={field.id}
                        className="training-review-program-row"
                      >
                        <span className="training-review-program-time">
                          {startTime || "—"}
                        </span>

                        <span className="training-review-program-duration">
                          {duration || "—"}
                        </span>

                        <strong className="training-review-program-title">
                          {title || "Session sans titre"}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              )}

              {getValues("program_description") && (
                <div className="training-review-program-description">
                  <span>Présentation du programme</span>

                  <p>{getValues("program_description")}</p>
                </div>
              )}
            </div>

            {/* =====================================================
        FORMATEURS
    ====================================================== */}

            <div className="training-review-section">
              <div className="training-review-section-title">
                Formateurs et intervenants
              </div>

              {speakerArray.fields.length === 0 ? (
                <div className="training-review-empty">
                  Aucun formateur ajouté.
                </div>
              ) : (
                <div className="training-review-speakers">
                  {speakerArray.fields.map((field, index) => (
                    <div key={field.id} className="training-review-speaker">
                      <div className="training-review-speaker-avatar">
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
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* =====================================================
        INSCRIPTION
    ====================================================== */}

            <div className="training-review-section">
              <div className="training-review-section-title">Inscription</div>

              <div className="training-review-registration">
                <span>Champs du formulaire</span>

                <strong>
                  {getValues("registration_fields")
                    ?.map((field) => field.label)
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </strong>
              </div>
            </div>

            {/* =====================================================
        AVERTISSEMENT
    ====================================================== */}

            <div className="training-review-warning">
              <strong>Avant de créer la formation</strong>

              <p>
                Vérifiez notamment le prix, les informations bancaires, les
                dates, le programme et les formateurs. Ces informations seront
                utilisées pour la fiche de la formation et son formulaire
                d'inscription.
              </p>
            </div>
          </>
        )}
      </div>

      {/* =====================================================
          ACTIONS
      ====================================================== */}

      <div className="form-actions">
        {currentStep > 0 && (
          <button type="button" onClick={goPrevious} className="btn-cancel">
            ← Précédent
          </button>
        )}

        {currentStep < STEPS.length - 1 ? (
          <button type="button" onClick={goNext} className="btn-submit">
            Suivant →
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit(handleCreateTraining)}
            className="btn-submit"
          >
            <Check size={16} />
            {isEditMode
              ? "Enregistrer les modifications"
              : "Créer la formation"}
          </button>
        )}
      </div>
    </div>
  );
}
