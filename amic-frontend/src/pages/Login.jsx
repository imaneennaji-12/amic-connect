import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, Loader2, AlertCircle } from "lucide-react";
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.includes("@") || password.length < 4) {
      setError("Vérifiez votre email et votre mot de passe.");
      return;
    }

    setLoading(true);
    try {
      const admin = await login(email, password); // ← plus de access_token, juste l'admin
      setAuth(admin); // ← un seul argument maintenant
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

      <div className="login-panel-right">
        <div className="login-form-wrapper fade-in-up delay-1">
          <img src={amicLogo} alt="AMIC" className="login-form-logo" />

          <h1>Espace Administration</h1>
          <p className="login-subtitle">
            Connectez-vous avec votre compte professionnel AMIC.
          </p>

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="email">Adresse email :</label>
              <div className="input-with-icon">
                <Mail size={16} className="input-icon" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@amic.org.ma"
                  maxLength={255}
                  autoComplete="email"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Mot de passe :</label>
              <div className="input-with-icon">
                <Lock size={16} className="input-icon" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={100}
                  autoComplete="current-password"
                />
              </div>
            </div>

            {error && (
              <div className="login-error">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="login-submit" disabled={loading}>
              {loading && <Loader2 size={16} className="spin" />}
              Se connecter
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
