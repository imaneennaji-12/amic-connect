import { Calendar, BookOpen, Video, X } from "lucide-react";
import "./ActivityTypeModal.css";
import "../pages/activities/ActivityPages.css";

const TYPES = [
  {
    key: "event",
    icon: Calendar,
    label: "Événement",
    description: "Conférence, forum, gala, table ronde...",
    available: true,
  },
  {
    key: "training",
    icon: BookOpen,
    label: "Formation",
    description: "Formation professionnelle, atelier, workshop...",
    available: true,
  },
  {
    key: "webinar",
    icon: Video,
    label: "Webinaire",
    description: "Webinaire en ligne, conférence virtuelle...",
    available: true,
  },
];

export default function ActivityTypeModal({ isOpen, onClose, onSelect }) {
  if (!isOpen) return null;

  return (
    <div className="activity-modal-overlay" onClick={onClose}>
      <div className="activity-modal" onClick={(e) => e.stopPropagation()}>
        <div className="activity-modal-header">
          <h2>Quel type d'activité souhaitez-vous créer ?</h2>
          <button className="activity-modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="activity-modal-options">
          {TYPES.map(({ key, icon: Icon, label, description, available }) => (
            <button
              key={key}
              className={`activity-modal-option ${!available ? "activity-modal-option-disabled" : ""}`}
              onClick={() => available && onSelect(key)}
              disabled={!available}
            >
              <span className="activity-modal-option-icon">
                <Icon size={20} />
              </span>
              <span className="activity-modal-option-text">
                <span className="activity-modal-option-label">
                  {label}
                  {!available && (
                    <span className="activity-modal-badge">Bientôt</span>
                  )}
                </span>
                <span className="activity-modal-option-desc">
                  {description}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
