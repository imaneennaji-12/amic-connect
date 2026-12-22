import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, Loader2, AlertCircle, Eye, EyeOff } from "lucide-react";

import { login } from "../api/authApi";
import { useAuth } from "../context/AuthContext";

import amicLogo from "../assets/amic-logo.png";
import amicEventBg from "../assets/Amic event bg.jpg";

import "./Login.css";

export default function Login() {
  const navigate = useNavigate();
  const { setAuth } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    const normalizedEmail = email.trim();

    if (!normalizedEmail || !password) {
      setError("Veuillez renseigner votre email et votre mot de passe.");
      return;
    }

    setLoading(true);

    try {
      const admin = await login(normalizedEmail, password);

      setAuth(admin);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.status === 401
          ? "Email ou mot de passe incorrect."
          : "Impossible de se connecter. Réessayez.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* Panneau gauche */}
      <div
        className="login-panel-left"
        style={{ backgroundImage: `url(${amicEventBg})` }}
      >
        <div className="login-panel-overlay" />

        <div className="login-panel-content">
          <div className="login-tagline fade-in-up delay-1">
            <h2>
              Centraliser et automatiser la gestion des activités de
              l'Association.
            </h2>

            <p>
              Événements, formations et webinaires : préparation des contenus,
              validation, inscriptions, communications et statistiques dans un
              seul espace de travail.
            </p>
          </div>

          <p className="login-footnote fade-in-up delay-2">
            Plateforme interne — distincte du site public amic.org.ma
          </p>
        </div>
      </div>

      {/* Panneau droit */}
      <div className="login-panel-right">
        <div className="login-form-wrapper fade-in-up delay-1">
          <img src={amicLogo} alt="AMIC" className="login-form-logo" />

          <h1>Espace Administration</h1>

          <p className="login-subtitle">
            Connectez-vous avec votre compte professionnel AMIC.
          </p>

          <form
            onSubmit={handleSubmit}
            className="login-form"
            aria-busy={loading}
          >
            {/* Adresse email */}
            <div className="form-group">
              <label htmlFor="email">Adresse email :</label>

              <div className="input-with-icon">
                <Mail size={18} className="input-icon" aria-hidden="true" />

                <input
                  className="email-input"
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  placeholder="prenom.nom@amic.org.ma"
                  maxLength={255}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  disabled={loading}
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                />
              </div>
            </div>

            {/* Mot de passe */}
            <div className="form-group">
              <label htmlFor="password">Mot de passe :</label>

              <div className="input-with-icon">
                <Lock size={18} className="input-icon" aria-hidden="true" />

                <input
                  className="password-input"
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  maxLength={100}
                  autoComplete="current-password"
                  required
                  disabled={loading}
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((previous) => !previous)}
                  disabled={loading}
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Message d'erreur */}
            {error && (
              <div
                id="login-error"
                className="login-error"
                role="alert"
                aria-live="assertive"
              >
                <AlertCircle size={15} aria-hidden="true" />

                <span>{error}</span>
              </div>
            )}

            {/* Bouton de connexion */}
            <button type="submit" className="login-submit" disabled={loading}>
              {loading && <Loader2 size={16} className="spin" />}

              {loading ? "Connexion en cours..." : "Se connecter"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
