import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import SillonLogo from "../components/SillonLogo";
import "./Auth.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const registrationMessage = location.state?.registrationMessage;
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), mot_de_passe: password }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = result.detail;
        throw new Error(
          typeof detail === "string"
            ? detail
            : "Impossible de se connecter. Vérifiez les informations saisies.",
        );
      }

      const storage = rememberMe ? window.localStorage : window.sessionStorage;
      const otherStorage = rememberMe ? window.sessionStorage : window.localStorage;
      otherStorage.removeItem("access_token");
      storage.setItem("access_token", result.access_token);
      navigate("/dashboard", { replace: true });
    } catch (requestError) {
      setError(
        requestError instanceof TypeError
          ? "Impossible de joindre le serveur. Vérifiez que le backend est démarré."
          : requestError.message,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <aside className="auth-left topo-bg">
        <Link to="/">
          <SillonLogo variant="dark" size={34} />
        </Link>

        <div className="auth-left-quote">
          <h2>Chaque goutte compte, chaque parcelle décide.</h2>
          <p>
            Retrouvez vos parcelles, vos seuils hydriques et vos prévisions
            météo locales en temps réel.
          </p>
        </div>

        <div className="auth-left-footer">SILLON • AGRITECH DE PRÉCISION</div>
      </aside>

      <main className="auth-right">
        <div className="auth-top-link">
          <span>Pas encore de compte ?</span>
          <Link to="/register">Créer un compte</Link>
        </div>

        <div className="auth-form-container">
          <div className="auth-eyebrow">ESPACE AGRICULTEUR</div>
          <h1 className="auth-title">Connexion</h1>
          <p className="auth-subtitle">
            Accédez au suivi hydrique de votre exploitation.
          </p>

          {registrationMessage && (
            <p
              role="status"
              style={{ color: "var(--espresso)", fontSize: "14px", marginBottom: "18px" }}
            >
              {registrationMessage}
            </p>
          )}

          {error && (
            <p
              role="alert"
              style={{ color: "#b42318", fontSize: "14px", marginBottom: "18px" }}
            >
              {error}
            </p>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="email" className="input-label">
                Adresse email
              </label>
              <input
                id="email"
                type="email"
                className="input-field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="input-group">
              <div className="label-row">
                <label htmlFor="password" className="input-label">
                  Mot de passe
                </label>
                <a
                  href="#reset"
                  className="forgot-link"
                  onClick={(e) => e.preventDefault()}
                >
                  Mot de passe oublié ?
                </a>
              </div>
              <div className="password-wrapper">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="input-field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Afficher ou masquer le mot de passe"
                >
                  {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </div>
            </div>

            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Rester connecté sur cet appareil</span>
            </label>

            <button
              type="submit"
              className="btn btn-cuivre btn-pill auth-submit"
              disabled={isSubmitting}
            >
              <span>{isSubmitting ? "Connexion…" : "Se connecter"}</span>
              {!isSubmitting && <ArrowRight size={17} />}
            </button>
          </form>
        </div>

        <div />
      </main>
    </div>
  );
}