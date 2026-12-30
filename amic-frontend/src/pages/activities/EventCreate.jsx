import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  Calendar,
  BookOpen,
  Video,
  Plus,
  Trash2,
  ChevronRight,
  ImagePlus,
  Link as LinkIcon,
  Download,
  Copy,
  Check,
} from "lucide-react";
import {
  createEvent,
  updateEvent,
  getEvent,
  uploadEventImage,
  downloadEventFiche,
} from "../../api/eventsApi";
import { validateCoverImage } from "../../utils/coverImage";
import { getActivityApiErrorMessage } from "../../utils/activityApiError";
import "./EventCreate.css";
import "./ActivityPages.css";

const STEPS = [
  { key: "general", label: "Informations générales" },
  { key: "program", label: "Programme" },
  { key: "speakers", label: "Intervenants" },
  { key: "registration", label: "Inscription" },
  { key: "review", label: "Récapitulatif" },
];

const STEP_FIELDS = {
  general: [
    "title",
    "description",
    "start_date",
    "location",
    "city",
    "organizer",
    "contact",
    "is_paid",
    "price",
    "payment_method",
    "payment_beneficiary",
    "payment_bank",
    "payment_rib",
    "payment_swift",
    "payment_due_date",
    "payment_instructions",
  ],
  program: [],
  speakers: [],
  registration: [],
  communication: [],
  review: [],
};

const DEFAULT_REGISTRATION_FIELDS = [
  {
    key: "last_name",
    label: "Nom",
    type: "text",
    required: true,
    locked: true,
  },
  {
    key: "first_name",
    label: "Prénom",
    type: "text",
    required: true,
    locked: true,
  },
  { key: "email", label: "Email", type: "email", required: true, locked: true },
  {
    key: "phone",
    label: "Téléphone",
    type: "tel",
    required: false,
    locked: false,
  },
  {
    key: "organization",
    label: "Organisation",
    type: "text",
    required: true,
    locked: false,
  },
  {
    key: "role",
    label: "Fonction",
    type: "text",
    required: false,
    locked: false,
  },
];

// Génère "00" à "23" pour les heures, et les minutes par pas de 5.
// (Passe MINUTE_STEP à 1 si tu veux la minute exacte, au prix d'une liste plus longue.)
const MINUTE_STEP = 5;
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) =>
  String(i * MINUTE_STEP).padStart(2, "0"),
);

const speakerSchema = z.object({
  full_name: z.string().min(1, "Nom requis"),
  title: z.string().optional(),
  organization: z.string().optional(),
  photo: z.any().optional(),
});

const programItemSchema = z.object({
  start_time: z.string().optional(),
  duration: z.string().optional(),
  title: z.string().min(1, "Titre requis"),
});

const eventSchema = z
  .object({
    title: z.string().min(1, "Le titre est obligatoire"),
    description: z.string().min(1, "La description est obligatoire"),
    category: z.string().optional(),
    image: z.any().optional(),

    start_date: z.string().min(1, "Date de début requise"),
    end_date: z.string().optional(),
    start_time: z.string().optional(),
    end_time: z.string().optional(),

    target_audience: z.string().optional(),
    language: z.string().default("fr"),
    capacity_max: z.preprocess(
      (value) =>
        value === "" || value === null || value === undefined
          ? undefined
          : Number(value),
      z.number().int().positive().optional(),
    ),

    location: z.string().min(1, "Le lieu est obligatoire"),
    city: z.string().optional(),
    organizer: z.string().optional(),
    contact: z.string().optional(),

    is_paid: z.boolean().default(false),
    price: z.coerce.number().positive().optional(),
    payment_method: z.string().optional(),
    payment_beneficiary: z.string().optional(),
    payment_bank: z.string().optional(),
    payment_rib: z.string().optional(),
    payment_swift: z.string().optional(),
    payment_due_date: z.string().optional(),
    payment_instructions: z.string().optional(),

    speakers: z.array(speakerSchema).default([]),
    program_items: z.array(programItemSchema).default([]),
  })
  .refine(
    (data) =>
      !data.is_paid ||
      (data.price !== undefined && data.price !== null && data.price > 0),
    {
      message: "Un prix est requis pour un événement payant",
      path: ["price"],
    },
  )
  .refine(
    (data) => !data.is_paid || Boolean(data.payment_beneficiary?.trim()),
    {
      message: "Le bénéficiaire est requis",
      path: ["payment_beneficiary"],
    },
  )
  .refine((data) => !data.is_paid || Boolean(data.payment_bank?.trim()), {
    message: "La banque est requise",
    path: ["payment_bank"],
  })
  .refine((data) => !data.is_paid || Boolean(data.payment_rib?.trim()), {
    message: "Le RIB est requis",
    path: ["payment_rib"],
  });

export default function EventCreate() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const [loadingEvent, setLoadingEvent] = useState(isEditMode);
  const [currentStep, setCurrentStep] = useState(0);
  const [registrationFields, setRegistrationFields] = useState(
    DEFAULT_REGISTRATION_FIELDS,
  );
  const [createdEvent, setCreatedEvent] = useState(null);
  const [imageError, setImageError] = useState("");
  const [linkCopied, setLinkCopied] = useState(false);
  const [addingField, setAddingField] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState("text");

  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    setValue,
    reset,
    getValues,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(eventSchema),
    shouldUnregister: false,
    defaultValues: {
      language: "fr",
      is_paid: false,
      price: undefined,

      payment_method: "bank_transfer",
      payment_beneficiary: "",
      payment_bank: "",
      payment_rib: "",
      payment_swift: "",
      payment_due_date: "",
      payment_instructions: "",

      speakers: [],
      program_items: [],
    },
  });
  useEffect(() => {
    if (!isEditMode) return;

    getEvent(id)
      .then((event) => {
        const start = new Date(event.start_datetime);
        const end = event.end_datetime ? new Date(event.end_datetime) : null;

        reset({
          title: event.title,
          description: event.description || "",
          category: event.category || "",
          start_date: start.toISOString().slice(0, 10),
          end_date: end ? end.toISOString().slice(0, 10) : "",
          start_time: start.toISOString().slice(11, 16),
          end_time: end ? end.toISOString().slice(11, 16) : "",
          target_audience: event.target_audience || "",
          language: event.language || "fr",
          capacity_max: event.capacity_max || undefined,
          location: event.location || "",
          city: event.city || "",
          organizer: event.organizer || "",
          contact: event.contact || "",

          is_paid: event.is_paid,
          price: event.is_paid ? event.price : undefined,
          payment_method: event.payment_method || "bank_transfer",
          payment_beneficiary: event.payment_beneficiary || "",
          payment_bank: event.payment_bank || "",
          payment_rib: event.payment_rib || "",
          payment_swift: event.payment_swift || "",
          payment_due_date: event.payment_due_date || "",
          payment_instructions: event.payment_instructions || "",
          speakers: event.speakers.map((s) => ({
            full_name: s.full_name,
            title: s.title || "",
            organization: s.organization || "",
          })),
          program_items: event.program_items.map((p) => ({
            start_time: p.start_time || "",
            duration: p.duration || "",
            title: p.title,
          })),
        });

        if (event.registration_fields?.length) {
          setRegistrationFields(event.registration_fields);
        }
      })
      .catch((err) => console.error("Erreur chargement événement :", err))
      .finally(() => setLoadingEvent(false));
  }, [id, isEditMode]);

  const isPaid = watch("is_paid");
  const speakersArray = useFieldArray({ control, name: "speakers" });
  const programArray = useFieldArray({ control, name: "program_items" });

  const stepKey = STEPS[currentStep].key;

  // Combine les deux menus (heure / minute) en une seule valeur "HH:MM"
  // stockée dans le champ RHF program_items.{index}.start_time.
  const updateProgramTime = (index, part, value) => {
    const current = getValues(`program_items.${index}.start_time`) || "00:00";
    const [h, m] = current.split(":");
    const next =
      part === "hour" ? `${value}:${m ?? "00"}` : `${h ?? "00"}:${value}`;
    setValue(`program_items.${index}.start_time`, next, { shouldDirty: true });
  };

  const toggleFieldRequired = (key) => {
    setRegistrationFields((fields) =>
      fields.map((f) => (f.key === key ? { ...f, required: !f.required } : f)),
    );
  };

  const addCustomField = () => {
    if (!newFieldLabel.trim()) return;
    const slug = newFieldLabel.trim().toLowerCase().replace(/\s+/g, "_");
    setRegistrationFields((fields) => [
      ...fields,
      {
        key: `custom_${slug}_${Date.now()}`,
        label: newFieldLabel.trim(),
        type: newFieldType,
        required: false,
        locked: false,
        custom: true,
      },
    ]);
    setNewFieldLabel("");
    setNewFieldType("text");
    setAddingField(false);
  };

  const removeCustomField = (key) => {
    setRegistrationFields((fields) => fields.filter((f) => f.key !== key));
  };

  const goNext = async () => {
    const fieldsToValidate = STEP_FIELDS[stepKey];
    const valid =
      fieldsToValidate.length === 0 || (await trigger(fieldsToValidate));
    if (valid && currentStep < STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
    }
  };

  const goPrevious = () => {
    if (currentStep > 0) setCurrentStep((s) => s - 1);
  };

  const onInvalid = (formErrors) => {
    if (formErrors.program_items) {
      setCurrentStep(1);
    } else if (formErrors.speakers) {
      setCurrentStep(2);
    } else {
      setCurrentStep(0);
    }
  };

  const onSubmit = async (data) => {
    try {
      const start_datetime = data.start_time
        ? `${data.start_date}T${data.start_time}`
        : `${data.start_date}T00:00`;

      const end_datetime = data.end_date
        ? `${data.end_date}T${data.end_time || "23:59"}`
        : undefined;

      const imageFile = data.image?.[0];
      const imageValidationError = validateCoverImage(imageFile, !isEditMode);
      if (imageValidationError) {
        setImageError(imageValidationError);
        setCurrentStep(0);
        return;
      }
      setImageError("");

      const { image, ...rest } = data;

      const cleanSpeakers = rest.speakers.map(({ photo, ...s }) => s);

      const payload = {
        ...rest,

        is_paid: data.is_paid,
        price: data.is_paid ? data.price : null,
        payment_method: data.is_paid ? data.payment_method || null : null,
        payment_beneficiary: data.is_paid
          ? data.payment_beneficiary || null
          : null,
        payment_bank: data.is_paid ? data.payment_bank || null : null,
        payment_rib: data.is_paid ? data.payment_rib || null : null,
        payment_swift: data.is_paid ? data.payment_swift || null : null,
        payment_due_date:
          data.is_paid && data.payment_due_date ? data.payment_due_date : null,
        payment_instructions: data.is_paid
          ? data.payment_instructions || null
          : null,

        speakers: cleanSpeakers,

        start_datetime,
        end_datetime,

        registration_fields: registrationFields.map(
          ({ locked, custom, ...f }) => f,
        ),
      };

      const event = isEditMode
        ? await updateEvent(id, payload)
        : await createEvent(payload, imageFile);

      if (isEditMode && imageFile) {
        await uploadEventImage(event.id, imageFile);
      }

      if (isEditMode) {
        navigate(`/activities/events/${event.id}`);
      } else {
        setCreatedEvent(event);
      }
    } catch (err) {
      setImageError(
        getActivityApiErrorMessage(
          err,
          "L’enregistrement a échoué. Vérifie les informations saisies et réessaie.",
        ),
      );
      setCurrentStep(0);
      console.error(
        "Erreur lors de l'enregistrement de l'événement :",
        err.response?.data || err,
      );
    }
  };
  if (loadingEvent) {
    return <div className="event-create">Chargement de l'événement...</div>;
  }

  if (createdEvent) {
    const registrationUrl = `${window.location.origin}/inscription/evenement/${createdEvent.public_token}`;

    const handleCopyLink = () => {
      navigator.clipboard.writeText(registrationUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    };

    return (
      <div className="event-create">
        <div className="event-success">
          <div className="event-success-icon">
            <Check size={24} />
          </div>
          <h1>Événement créé avec succès</h1>
          <p>
            « {createdEvent.title} » est prêt. Téléchargez sa fiche ou partagez
            le lien d'inscription.
          </p>

          <div className="registration-link-box">
            <code>{registrationUrl}</code>
            <button type="button" onClick={handleCopyLink}>
              {linkCopied ? <Check size={14} /> : <Copy size={14} />}
              {linkCopied ? "Copié" : "Copier"}
            </button>
          </div>

          <div className="form-actions" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn-cancel"
              onClick={() =>
                downloadEventFiche(createdEvent.id, createdEvent.title)
              }
            >
              <Download size={16} style={{ marginRight: 6 }} />
              Télécharger la fiche PDF
            </button>
            <button
              type="button"
              className="btn-cancel"
              onClick={() => (window.location.href = "/activities/events/new")}
            >
              Créer un autre événement
            </button>
            <button
              type="button"
              className="btn-submit"
              onClick={() => navigate("/activities/events")}
            >
              Voir les événements
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="event-create">
      <div className="event-create-breadcrumb">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="breadcrumb-back"
        >
          ← Retour
        </button>
        <span>/</span>
        <h1>{isEditMode ? "Modifier l'événement" : "Créer un événement"}</h1>
      </div>

      <div className="wizard-tabs">
        {STEPS.map((step, index) => (
          <div key={step.key} className="wizard-tab-item">
            <button
              type="button"
              className={`wizard-tab ${index === currentStep ? "wizard-tab-active" : ""} ${index < currentStep ? "wizard-tab-done" : ""}`}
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

      <form onSubmit={(e) => e.preventDefault()} className="event-form">
        <div className="form-section">
          {stepKey !== "registration" && (
            <h2>
              Étape {currentStep + 1} — {STEPS[currentStep].label}
            </h2>
          )}

          {stepKey === "general" && (
            <>
              <div className="form-group">
                <label>Type d'activité</label>
                <div className="type-selector">
                  <button
                    type="button"
                    className="type-option type-option-active"
                  >
                    <Calendar size={16} /> Événement
                  </button>
                  <button
                    type="button"
                    className="type-option"
                    disabled
                    title="Bientôt disponible"
                  >
                    <BookOpen size={16} /> Formation
                  </button>
                  <button
                    type="button"
                    className="type-option"
                    disabled
                    title="Bientôt disponible"
                  >
                    <Video size={16} /> Webinaire
                  </button>
                </div>
              </div>
              <div className="form-group">
                <label>Image de couverture</label>
                {(() => {
                  const imageFileList = watch("image");
                  const imageFile = imageFileList?.[0];
                  const imageUrl = imageFile
                    ? URL.createObjectURL(imageFile)
                    : null;

                  return (
                    <label
                      htmlFor="event-image-input"
                      className="event-image-upload"
                    >
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt=""
                          className="event-image-preview"
                        />
                      ) : (
                        <span className="event-image-placeholder">
                          <ImagePlus size={22} />
                          <span>Ajouter une image (PNG, JPG, WEBP)</span>
                        </span>
                      )}
                    </label>
                  );
                })()}
                <input
                  id="event-image-input"
                  type="file"
                  accept="image/png, image/jpeg, image/webp"
                  className="speaker-photo-file"
                  {...register("image")}
                />
                {imageError && (
                  <span className="form-error" role="alert">
                    {imageError}
                  </span>
                )}
              </div>
              <div className="form-group">
                <label>Titre *</label>
                <input
                  {...register("title")}
                  placeholder="Titre de l'activité"
                />
                {errors.title && (
                  <span className="form-error">{errors.title.message}</span>
                )}
              </div>

              <div className="form-group">
                <div className="form-group-header">
                  <label>Description *</label>
                </div>
                <textarea
                  {...register("description")}
                  rows={4}
                  placeholder="Description de l'activité..."
                />
                {errors.description && (
                  <span className="form-error">
                    {errors.description.message}
                  </span>
                )}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Date de début *</label>
                  <input type="date" {...register("start_date")} />
                  {errors.start_date && (
                    <span className="form-error">
                      {errors.start_date.message}
                    </span>
                  )}
                </div>
                <div className="form-group">
                  <label>Date de fin</label>
                  <input type="date" {...register("end_date")} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Heure de début</label>
                  <input type="time" {...register("start_time")} />
                </div>
                <div className="form-group">
                  <label>Heure de fin</label>
                  <input type="time" {...register("end_time")} />
                </div>
              </div>

              <div className="form-group">
                <div className="form-group-header">
                  <label>Public cible</label>
                </div>
                <input
                  {...register("target_audience")}
                  placeholder="Ex. Investisseurs, gestionnaires de fonds..."
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Langue</label>
                  <select {...register("language")}>
                    <option value="fr">Français</option>
                    <option value="en">Anglais</option>
                    <option value="ar">Arabe</option>
                  </select>
                </div>
              </div>

              <div className="form-divider">Champs événement</div>

              <div className="form-row">
                <div className="form-group">
                  <label>Type d'événement</label>
                  <select {...register("category")}>
                    <option value="">Sélectionner...</option>
                    <option value="conference">Conférence</option>
                    <option value="forum">Forum</option>
                    <option value="gala">Gala</option>
                    <option value="table_ronde">Table ronde</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Capacité</label>
                  <input
                    type="number"
                    {...register("capacity_max")}
                    placeholder="Ex. 200"
                  />
                  {errors.capacity_max && (
                    <span className="form-error" role="alert">
                      La capacité doit être un entier supérieur à zéro.
                    </span>
                  )}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Lieu *</label>
                  <input {...register("location")} placeholder="Nom du lieu" />
                  {errors.location && (
                    <span className="form-error">
                      {errors.location.message}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label>Ville</label>
                  <input {...register("city")} placeholder="Ex. Casablanca" />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Organisateur</label>
                  <input
                    {...register("organizer")}
                    placeholder="Ex. Association AMIC"
                  />
                </div>

                <div className="form-group">
                  <label>Contact</label>
                  <input
                    {...register("contact")}
                    placeholder="Ex. contact@amic.org.ma"
                  />
                </div>
              </div>

              <div className="form-group form-checkbox">
                <label>
                  <input
                    type="checkbox"
                    {...register("is_paid", {
                      onChange: (e) => {
                        if (!e.target.checked) {
                          setValue("price", undefined, {
                            shouldValidate: false,
                            shouldDirty: true,
                          });

                          setValue("payment_method", "bank_transfer");
                          setValue("payment_beneficiary", "");
                          setValue("payment_bank", "");
                          setValue("payment_rib", "");
                          setValue("payment_swift", "");
                          setValue("payment_due_date", "");
                          setValue("payment_instructions", "");

                          clearErrors([
                            "price",
                            "payment_method",
                            "payment_beneficiary",
                            "payment_bank",
                            "payment_rib",
                            "payment_swift",
                            "payment_due_date",
                            "payment_instructions",
                          ]);
                        }
                      },
                    })}
                  />
                  Événement payant
                </label>
              </div>

              {isPaid && (
                <>
                  {/* PRIX */}
                  <div className="form-group">
                    <label>Prix (MAD) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      {...register("price")}
                      placeholder="Ex. 6000"
                    />
                    {errors.price && (
                      <span className="form-error">{errors.price.message}</span>
                    )}
                  </div>

                  <div className="form-divider">Informations de paiement</div>

                  {/* MODE DE PAIEMENT */}
                  <div className="form-group">
                    <label>Mode de paiement *</label>
                    <select {...register("payment_method")}>
                      <option value="bank_transfer">Virement bancaire</option>
                    </select>
                  </div>

                  {/* BÉNÉFICIAIRE */}
                  <div className="form-group">
                    <label>Bénéficiaire *</label>
                    <input
                      {...register("payment_beneficiary")}
                      placeholder="Nom du bénéficiaire"
                    />
                    {errors.payment_beneficiary && (
                      <span className="form-error" role="alert">
                        {errors.payment_beneficiary.message}
                      </span>
                    )}
                  </div>

                  {/* BANQUE + SWIFT */}
                  <div className="form-row">
                    <div className="form-group">
                      <label>Banque *</label>
                      <input
                        {...register("payment_bank")}
                        placeholder="Ex. CFG"
                      />
                      {errors.payment_bank && (
                        <span className="form-error" role="alert">
                          {errors.payment_bank.message}
                        </span>
                      )}
                    </div>

                    <div className="form-group">
                      <label>SWIFT</label>
                      <input
                        {...register("payment_swift")}
                        placeholder="Ex. CAFGMAMC"
                      />
                    </div>
                  </div>

                  {/* RIB */}
                  <div className="form-group">
                    <label>RIB *</label>
                    <input
                      {...register("payment_rib")}
                      placeholder="Ex. 050 780 0100104770712001 39"
                    />
                    {errors.payment_rib && (
                      <span className="form-error" role="alert">
                        {errors.payment_rib.message}
                      </span>
                    )}
                  </div>

                  {/* DATE LIMITE */}
                  <div className="form-group">
                    <label>Date limite de paiement</label>
                    <input type="date" {...register("payment_due_date")} />
                  </div>

                  {/* INSTRUCTIONS */}
                  <div className="form-group">
                    <label>Instructions de paiement</label>
                    <textarea
                      {...register("payment_instructions")}
                      rows={4}
                      placeholder="Indiquez les instructions à respecter pour le virement..."
                    />
                  </div>
                </>
              )}
            </>
          )}

          {stepKey === "program" && (
            <>
              {programArray.fields.map((field, index) => {
                const currentValue =
                  watch(`program_items.${index}.start_time`) || "";
                const [h, m] = currentValue.split(":");

                return (
                  <div key={field.id} className="program-row">
                    <div className="program-time-select">
                      <select
                        value={h ?? ""}
                        onChange={(e) =>
                          updateProgramTime(index, "hour", e.target.value)
                        }
                        aria-label="Heure"
                      >
                        <option value="" disabled>
                          HH
                        </option>
                        {HOURS.map((hh) => (
                          <option key={hh} value={hh}>
                            {hh}
                          </option>
                        ))}
                      </select>
                      <span>:</span>
                      <select
                        value={m ?? ""}
                        onChange={(e) =>
                          updateProgramTime(index, "minute", e.target.value)
                        }
                        aria-label="Minute"
                      >
                        <option value="" disabled>
                          MM
                        </option>
                        {MINUTES.map((mm) => (
                          <option key={mm} value={mm}>
                            {mm}
                          </option>
                        ))}
                      </select>
                    </div>
                    <input
                      {...register(`program_items.${index}.duration`)}
                      placeholder="1h"
                      className="program-input-duration"
                    />
                    <input
                      {...register(`program_items.${index}.title`)}
                      placeholder="Titre de la session"
                      className="program-input-title"
                    />
                    {errors.program_items?.[index]?.title && (
                      <span className="form-error" role="alert">
                        {errors.program_items[index].title.message}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => programArray.remove(index)}
                      className="btn-remove"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                className="btn-add-session"
                onClick={() =>
                  programArray.append({
                    start_time: "",
                    duration: "",
                    title: "",
                  })
                }
              >
                <Plus size={16} /> Ajouter une session
              </button>
            </>
          )}

          {stepKey === "speakers" && (
            <>
              <div className="form-section-header">
                <p className="step-hint">
                  Ajoutez les intervenants de l'activité.
                </p>
                <button
                  type="button"
                  className="btn-add"
                  onClick={() =>
                    speakersArray.append({
                      full_name: "",
                      title: "",
                      organization: "",
                      photo: undefined,
                    })
                  }
                >
                  <Plus size={16} /> Ajouter un intervenant
                </button>
              </div>

              {speakersArray.fields.length === 0 && (
                <p className="step-empty">
                  Aucun intervenant ajouté pour l'instant.
                </p>
              )}

              <div className="speakers-grid">
                {speakersArray.fields.map((field, index) => {
                  const photoFileList = watch(`speakers.${index}.photo`);
                  const photoFile = photoFileList?.[0];
                  const photoUrl = photoFile
                    ? URL.createObjectURL(photoFile)
                    : null;

                  return (
                    <div key={field.id} className="speaker-card">
                      <button
                        type="button"
                        onClick={() => speakersArray.remove(index)}
                        className="speaker-remove"
                        title="Retirer l'intervenant"
                      >
                        <Trash2 size={14} />
                      </button>

                      <label
                        htmlFor={`speaker-photo-${field.id}`}
                        className="speaker-photo-input"
                      >
                        {photoUrl ? (
                          <img
                            src={photoUrl}
                            alt=""
                            className="speaker-photo-preview"
                          />
                        ) : (
                          <span className="speaker-photo-placeholder">
                            <ImagePlus size={18} />
                          </span>
                        )}
                        <span className="speaker-photo-edit">
                          <ImagePlus size={11} />
                        </span>
                      </label>
                      <input
                        id={`speaker-photo-${field.id}`}
                        type="file"
                        accept="image/png, image/jpeg, image/webp"
                        className="speaker-photo-file"
                        {...register(`speakers.${index}.photo`)}
                      />

                      <div className="speaker-fields">
                        <input
                          {...register(`speakers.${index}.full_name`)}
                          placeholder="Nom complet *"
                          className="speaker-input speaker-input-name"
                        />
                        {errors.speakers?.[index]?.full_name && (
                          <span className="form-error">
                            {errors.speakers[index].full_name.message}
                          </span>
                        )}
                        <input
                          {...register(`speakers.${index}.title`)}
                          placeholder="Fonction"
                          className="speaker-input"
                        />
                        <input
                          {...register(`speakers.${index}.organization`)}
                          placeholder="Organisation"
                          className="speaker-input"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {stepKey === "registration" && (
            <>
              <h2 className="registration-subtitle">
                Étape 4 — Formulaire d'inscription
              </h2>

              <div className="registration-link-preview">
                <LinkIcon size={14} />
                <div>
                  <strong>Configuration du formulaire</strong>
                  <small>
                    Définissez les informations que les participants devront
                    renseigner lors de leur inscription.
                  </small>
                </div>
              </div>

              <div className="registration-fields-table">
                {registrationFields.map((field) => (
                  <div key={field.key} className="registration-field-row">
                    <span className="registration-field-label">
                      {field.label}
                    </span>

                    <span className="registration-field-type">
                      {field.type}
                    </span>

                    {field.locked ? (
                      <span className="badge-required">Obligatoire</span>
                    ) : (
                      <button
                        type="button"
                        className={
                          field.required ? "badge-required" : "badge-optional"
                        }
                        onClick={() => toggleFieldRequired(field.key)}
                      >
                        {field.required ? "Obligatoire" : "Facultatif"}
                      </button>
                    )}

                    {field.custom ? (
                      <button
                        type="button"
                        className="registration-field-remove"
                        onClick={() => removeCustomField(field.key)}
                        title="Supprimer ce champ"
                      >
                        <Trash2 size={14} />
                      </button>
                    ) : (
                      <span className="registration-field-spacer" />
                    )}
                  </div>
                ))}
              </div>

              {!addingField ? (
                <button
                  type="button"
                  className="btn-add-field"
                  onClick={() => setAddingField(true)}
                >
                  <Plus size={14} />
                  Ajouter un champ personnalisé
                </button>
              ) : (
                <div className="add-field-row">
                  <input
                    type="text"
                    placeholder="Nom du champ (ex. Régime alimentaire)"
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                    className="add-field-input"
                    autoFocus
                  />

                  <select
                    value={newFieldType}
                    onChange={(e) => setNewFieldType(e.target.value)}
                    className="add-field-select"
                  >
                    <option value="text">Texte</option>
                    <option value="email">Email</option>
                    <option value="tel">Téléphone</option>
                    <option value="number">Nombre</option>
                  </select>

                  <button
                    type="button"
                    className="btn-add-field-confirm"
                    onClick={addCustomField}
                  >
                    Ajouter
                  </button>

                  <button
                    type="button"
                    className="btn-add-field-cancel"
                    onClick={() => {
                      setAddingField(false);
                      setNewFieldLabel("");
                      setNewFieldType("text");
                    }}
                  >
                    Annuler
                  </button>
                </div>
              )}
            </>
          )}

          {stepKey === "review" && (
            <div className="review-summary">
              <div className="review-row">
                <span>Titre</span>
                <strong>{getValues("title") || "—"}</strong>
              </div>
              <div className="review-row">
                <span>Dates</span>
                <strong>
                  {getValues("start_date") || "—"}{" "}
                  {getValues("end_date") ? `→ ${getValues("end_date")}` : ""}
                </strong>
              </div>
              <div className="review-row">
                <span>Lieu</span>
                <strong>{getValues("location") || "—"}</strong>
              </div>
              <div className="review-row">
                <span>Intervenants</span>
                <strong>{speakersArray.fields.length}</strong>
              </div>
              <div className="review-row">
                <span>Étapes du programme</span>
                <strong>{programArray.fields.length}</strong>
              </div>
              <div className="review-row">
                <span>Type</span>
                <strong>
                  {isPaid
                    ? `Payant — ${getValues("price") || 0} MAD`
                    : "Gratuit"}
                </strong>
              </div>
            </div>
          )}
        </div>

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
              disabled={isSubmitting}
              className="btn-submit btn-submit-final"
              onClick={handleSubmit(onSubmit, onInvalid)}
            >
              <Check size={16} style={{ marginRight: 6 }} />
              {isSubmitting
                ? "Enregistrement..."
                : isEditMode
                  ? "Enregistrer les modifications"
                  : "Confirmer et créer l'événement"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
