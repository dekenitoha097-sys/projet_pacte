import { Link } from "react-router-dom";
import { Crosshair, Activity, TrendingUp } from "lucide-react";
import SillonLogo from "../components/SillonLogo";
import "./Landing.css";

const FEATURES = [
  {
    icon: Crosshair,
    title: "Météo Ultra-Localisée",
    description:
      "Données climatiques ciblées sur les coordonnées GPS exactes de vos champs.",
  },
  {
    icon: Activity,
    title: "Alertes Agronomiques",
    description:
      "Moteur de règles basé sur les seuils de tolérance spécifiques de vos cultures.",
  },
  {
    icon: TrendingUp,
    title: "Prêt pour l'Avenir",
    description:
      "Infrastructure évolutive conçue pour intégrer nos futurs modèles de prédiction par IA.",
  },
];

export default function Landing() {
  return (
    <div className="landing-page">
      <div className="landing-container">
        <header className="landing-nav">
          <Link to="/">
            <SillonLogo variant="light" size={34} />
          </Link>

          <nav className="landing-nav-links">
            <a href="#fonctionnalites">Fonctionnalités</a>
            <a href="#fonctionnalites">Comment ça marche</a>
            <a href="#fonctionnalites">À propos</a>
          </nav>

          <div className="landing-nav-actions">
            <Link to="/login" className="landing-login-link">
              Connexion
            </Link>
            <Link to="/register" className="btn btn-espresso btn-pill">
              Créer un compte
            </Link>
          </div>
        </header>

        <section className="landing-hero">
          <div>
            <div className="hero-eyebrow">
              <span>IRRIGATION DE PRÉCISION</span>
              <span>•</span>
              <span>MÉTÉO LOCALE</span>
              <span className="hero-eyebrow-dot" />
            </div>

            <h1 className="hero-title">
              Pilotez l’irrigation de vos parcelles avec précision
            </h1>

            <p className="hero-subtitle">
              Anticipez le stress hydrique, optimisez vos ressources en eau et
              sécurisez vos rendements grâce aux données météo ultra-localisées.
            </p>

            <div className="hero-cta-row">
              <Link to="/register" className="btn btn-cuivre">
                Numériser mon exploitation
              </Link>
              <a href="#fonctionnalites" className="btn btn-outline">
                En savoir plus
              </a>
            </div>
          </div>

          <div className="hero-visual">
            <div className="floating-moisture">
              <div className="floating-moisture-label">
                Humidité sol : <span className="mono">34%</span>
              </div>
              <div className="moisture-track">
                <div className="moisture-fill" />
              </div>
            </div>

            <div className="floating-coords">33.8935° N, 5.5473° W</div>

            <div className="hero-map-frame">
              <img
                className="hero-map-image"
                src="/ethereal-optics-zTY0RQgqb5g-unsplash.jpg.jpeg"
                alt="Tracteur travaillant dans un champ au coucher du soleil"
              />
            </div>

            <div className="floating-reco">
              <span className="floating-reco-bar" />
              <span className="floating-reco-text">
                Champ A — Irriguer 18 mm
              </span>
            </div>
          </div>
        </section>

        <section id="fonctionnalites" className="features-section">
          <div className="features-grid">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <article key={title} className="feature-card">
                <div className="feature-icon-box">
                  <Icon size={22} strokeWidth={2} />
                </div>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}