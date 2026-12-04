import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import SillonLogo from "../components/SillonLogo";
import { CURRENT_USER } from "../data/mockData";
import "./Auth.css";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(CURRENT_USER.email);
  const [password, setPassword] = useState("sillon2026!!");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const handleSubmit = (e) => {
    e.preventDefault();
    navigate("/dashboard");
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

            <button type="submit" className="btn btn-cuivre btn-pill auth-submit">
              <span>Se connecter</span>
              <ArrowRight size={17} />
            </button>
          </form>
        </div>

        <div />
      </main>
    </div>
  );
}