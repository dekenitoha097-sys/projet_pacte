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
              {/* Illustration aérienne stylisée des parcelles */}
              <svg
                className="hero-map-svg"
                viewBox="0 0 640 440"
                preserveAspectRatio="xMidYMid slice"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="640" height="440" fill="#6D5A47" />
                {/* Parcelles agricoles aux tons terre & blé */}
                <polygon points="0,0 230,0 210,165 0,210" fill="#8C7157" />
                <polygon points="230,0 440,0 415,155 210,165" fill="#A98B68" />
                <polygon points="440,0 640,0 640,185 415,155" fill="#836E54" />
                <polygon
                  points="10,215 210,170 218,395 32,415"
                  fill="#926A4E"
                  stroke="#B85D3B"
                  strokeWidth="2.5"
                />
                <polygon
                  points="220,170 375,160 368,395 224,395"
                  fill="#6F5744"
                  stroke="#B85D3B"
                  strokeWidth="3"
                />
                <polygon
                  points="382,160 515,172 490,398 374,395"
                  fill="#C4A46A"
                  stroke="#D9B97E"
                  strokeWidth="2"
                />
                <polygon points="520,175 640,190 640,440 496,400" fill="#8B7458" />
                {/* Sillons discrets */}
                <g stroke="rgba(30,27,24,0.12)" strokeWidth="1.5">
                  <line x1="240" y1="175" x2="242" y2="390" />
                  <line x1="265" y1="172" x2="267" y2="390" />
                  <line x1="290" y1="170" x2="292" y2="390" />
                  <line x1="315" y1="168" x2="317" y2="390" />
                  <line x1="340" y1="166" x2="342" y2="390" />
                  <line x1="408" y1="166" x2="398" y2="390" />
                  <line x1="438" y1="169" x2="428" y2="392" />
                  <line x1="468" y1="172" x2="458" y2="394" />
                </g>
                {/* Pin 1 : Espresso (Champ B) */}
                <g transform="translate(128, 255)">
                  <path
                    d="M0,-22 C-9,-22 -15,-15 -15,-7 C-15,4 0,18 0,18 C0,18 15,4 15,-7 C15,-15 9,-22 0,-22 Z"
                    fill="#1E1B18"
                  />
                  <circle cx="0" cy="-7" r="4.5" fill="#FAF9F6" />
                </g>
                {/* Pin 2 : Cuivre alerte (Champ A) */}
                <g transform="translate(295, 232)">
                  <circle cx="0" cy="-7" r="22" fill="rgba(184,93,59,0.28)" />
                  <path
                    d="M0,-24 C-10,-24 -16,-16 -16,-7 C-16,5 0,20 0,20 C0,20 16,5 16,-7 C16,-16 10,-24 0,-24 Z"
                    fill="#B85D3B"
                  />
                  <circle cx="0" cy="-7" r="5" fill="#FFFFFF" />
                </g>
                {/* Pin 3 : Espresso (Vigne Sud) */}
                <g transform="translate(442, 252)">
                  <path
                    d="M0,-22 C-9,-22 -15,-15 -15,-7 C-15,4 0,18 0,18 C0,18 15,4 15,-7 C15,-15 9,-22 0,-22 Z"
                    fill="#1E1B18"
                  />
                  <circle cx="0" cy="-7" r="4.5" fill="#FAF9F6" />
                </g>
              </svg>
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