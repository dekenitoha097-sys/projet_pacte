import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Mail,
  MapPin,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
} from "lucide-react";
import SillonLogo from "../components/SillonLogo";
import { CROP_STAGES_BY_TYPE, CURRENT_USER } from "../data/mockData";
import "./Auth.css";
import "./Register.css";

const STEPS = [
  { id: 1, label: "01 — Création du compte" },
  { id: 2, label: "02 — Vérification email" },
  { id: 3, label: "03 — Exploitation & Carte" },
  { id: 4, label: "04 — Culture & Sol" },
];

const SOIL_TYPES = [
  { id: "Argileux", subtitle: "Forte rétention" },
  { id: "Limoneux", subtitle: "Équilibré" },
  { id: "Sableux", subtitle: "Drainage rapide" },
  { id: "Calcaire", subtitle: "Sol filtrant" },
];

export default function Register() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  // Étape 1 : Compte
  const [fullName, setFullName] = useState(CURRENT_USER.fullName);
  const [email, setEmail] = useState(CURRENT_USER.email);
  const [password, setPassword] = useState("sillon2026!!");
  const [confirmPassword, setConfirmPassword] = useState("sillon2026!!");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Étape 2 : OTP
  const [otp, setOtp] = useState(["4", "8", "2", "9", "1", "6"]);
  const otpRefs = useRef([]);

  // Étape 3 : Exploitation & Carte
  const [exploitation, setExploitation] = useState(CURRENT_USER.exploitation);
  const [parcelName, setParcelName] = useState("Champ A");
  const [mapMode, setMapMode] = useState("draw"); // "draw" | "manual"
  const [searchZone, setSearchZone] = useState("");
  const [hasPolygon, setHasPolygon] = useState(true);
  const [lat, setLat] = useState("33.8935");
  const [lon, setLon] = useState("5.5473");
  const [surface, setSurface] = useState("14,8");

  // Étape 4 : Culture & Sol
  const cropNames = Object.keys(CROP_STAGES_BY_TYPE);
  const [crop, setCrop] = useState("Blé tendre");
  const [stage, setStage] = useState(CROP_STAGES_BY_TYPE["Blé tendre"][1]);
  const [soil, setSoil] = useState("Limoneux");
  const [savedParcelsCount, setSavedParcelsCount] = useState(0);

  const handleOtpChange = (index, value) => {
    const clean = value.replace(/\D/g, "").slice(-1);
    const next = [...otp];
    next[index] = clean;
    setOtp(next);
    if (clean && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleCropChange = (newCrop) => {
    setCrop(newCrop);
    setStage(CROP_STAGES_BY_TYPE[newCrop][0]);
  };

  const handleAddAnotherParcel = () => {
    setSavedParcelsCount((c) => c + 1);
    setParcelName(`Champ ${String.fromCharCode(66 + savedParcelsCount)}`);
    setStep(3);
  };

  const goNext = () => {
    if (step < 4) {
      setStep((s) => s + 1);
    } else {
      navigate("/dashboard");
    }
  };

  const goPrev = () => {
    if (step > 1) setStep((s) => s - 1);
  };

  return (
    <div className="auth-shell">
      {/* Colonne gauche sombre avec Stepper */}
      <aside className="auth-left topo-bg">
        <Link to="/">
          <SillonLogo variant="dark" size={34} />
        </Link>

        <div className="stepper-list">
          {STEPS.map((item) => {
            const isDone = item.id < step;
            const isActive = item.id === step;
            return (
              <div
                key={item.id}
                className={`stepper-item ${isDone ? "done" : ""} ${
                  isActive ? "active" : ""
                }`}
              >
                <div className="stepper-dot">
                  {isDone ? <Check size={13} strokeWidth={3} /> : "•"}
                </div>
                <span className="stepper-label">{item.label}</span>
              </div>
            );
          })}
        </div>

        <p className="auth-left-tagline">
          Pilotez l’irrigation de vos parcelles avec précision.
        </p>
      </aside>

      {/* Colonne droite dynamique selon l'étape */}
      <main className="auth-right">
        <div className="auth-top-link">
          <span>Déjà un compte ?</span>
          <Link to="/login">Se connecter</Link>
        </div>

        {/* ÉTAPE 1 : CRÉATION DU COMPTE */}
        {step === 1 && (
          <div className="register-body register-body-narrow">
            <div className="auth-eyebrow">ÉTAPE 01 / 04</div>
            <h1 className="auth-title">Créer votre compte</h1>
            <p className="auth-subtitle">
              Renseignez vos informations pour accéder à votre espace agriculteur.
            </p>

            <div className="auth-form">
              <div className="input-group">
                <label className="input-label">Nom complet</label>
                <input
                  type="text"
                  className="input-field"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="input-group">
                <label className="input-label">Adresse email</label>
                <input
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="input-group">
                <label className="input-label">Mot de passe</label>
                <div className="password-wrapper">
                  <input
                    type={showPass ? "text" : "password"}
                    className="input-field"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPass((p) => !p)}
                  >
                    {showPass ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
                <span className="input-hint">8 caractères minimum</span>
              </div>

              <div className="input-group">
                <label className="input-label">Confirmer le mot de passe</label>
                <div className="password-wrapper">
                  <input
                    type={showConfirm ? "text" : "password"}
                    className="input-field"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirm((p) => !p)}
                  >
                    {showConfirm ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 2 : VÉRIFICATION EMAIL */}
        {step === 2 && (
          <div className="register-body register-body-narrow register-center">
            <div className="otp-mail-box">
              <Mail size={24} />
            </div>

            <div className="auth-eyebrow">ÉTAPE 02 / 04</div>
            <h1 className="auth-title">Vérifiez votre adresse email</h1>
            <p className="auth-subtitle" style={{ marginBottom: "8px" }}>
              Saisissez le code à 6 chiffres envoyé à
              <br />
              <strong style={{ color: "var(--espresso)" }}>{email}</strong>
            </p>

            <div className="otp-inputs">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (otpRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  className="otp-digit"
                  value={digit}
                  onChange={(e) => handleOtpChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                />
              ))}
            </div>

            <p className="otp-resend">
              Vous n’avez pas reçu le code ?{" "}
              <button
                type="button"
                className="otp-link-btn"
                onClick={() => setOtp(["4", "8", "2", "9", "1", "6"])}
              >
                Renvoyer le code
              </button>{" "}
              <span className="mono">(00:42)</span>
            </p>

            <button
              type="button"
              className="otp-change-email"
              onClick={() => setStep(1)}
            >
              Modifier l’adresse email
            </button>
          </div>
        )}

        {/* ÉTAPE 3 : EXPLOITATION & CARTE */}
        {step === 3 && (
          <div className="register-body">
            <div className="register-center">
              <div className="auth-eyebrow">ÉTAPE 03 / 04</div>
              <h1 className="auth-title" style={{ fontSize: "30px" }}>
                Localisez votre première parcelle
              </h1>
              <p className="auth-subtitle" style={{ marginBottom: "18px" }}>
                Nommez votre exploitation puis délimitez votre champ sur la carte
                ou saisissez ses coordonnées.
              </p>
            </div>

            <div className="two-col-grid">
              <div className="input-group">
                <label className="input-label">Nom de l’exploitation</label>
                <input
                  type="text"
                  className="input-field"
                  value={exploitation}
                  onChange={(e) => setExploitation(e.target.value)}
                />
              </div>
              <div className="input-group">
                <label className="input-label">Nom de la parcelle</label>
                <input
                  type="text"
                  className="input-field"
                  value={parcelName}
                  onChange={(e) => setParcelName(e.target.value)}
                />
              </div>
            </div>

            <div className="segmented-toggle-wrap">
              <div className="segmented-toggle">
                <button
                  type="button"
                  className={`segmented-btn ${mapMode === "draw" ? "active" : ""}`}
                  onClick={() => setMapMode("draw")}
                >
                  <Pencil size={15} />
                  <span>Tracer la parcelle</span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${mapMode === "manual" ? "active" : ""}`}
                  onClick={() => setMapMode("manual")}
                >
                  <MapPin size={15} />
                  <span>Coordonnées manuelles</span>
                </button>
              </div>
            </div>

            {mapMode === "draw" ? (
              <div
                className="onboarding-map"
                onClick={() => {
                  if (!hasPolygon) {
                    setHasPolygon(true);
                    setSurface("14,8");
                  }
                }}
                title={
                  hasPolygon
                    ? "Tracé actif"
                    : "Cliquez sur la carte pour retracer la parcelle"
                }
              >
                {/* Emplacement réservé pour la carte interactive de tracé (Leaflet) */}
                <div className="onboarding-map-empty">
                  <span>
                    {hasPolygon
                      ? "Zone carte interactive — tracé actif"
                      : "Zone carte interactive — cliquez pour délimiter"}
                  </span>
                </div>

                <div
                  className="map-search-bar"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Search size={14} color="var(--text-muted)" />
                  <input
                    type="text"
                    placeholder="Rechercher une zone (ex. Meknès)..."
                    value={searchZone}
                    onChange={(e) => setSearchZone(e.target.value)}
                  />
                </div>

                <div
                  className="map-top-right"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="map-clear-btn"
                    onClick={() => {
                      setHasPolygon((prev) => {
                        const next = !prev;
                        setSurface(next ? "14,8" : "0,0");
                        return next;
                      });
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>{hasPolygon ? "Effacer le tracé" : "Tracer exemple"}</span>
                  </button>
                  <div className="map-zoom-stack">
                    <button type="button" aria-label="Zoom avant">
                      <Plus size={14} />
                    </button>
                    <button type="button" aria-label="Zoom arrière">
                      <Minus size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="manual-coords-card">
                <div className="input-group">
                  <label className="input-label">Latitude (° N)</label>
                  <input
                    type="text"
                    className="input-field mono"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Longitude (° W)</label>
                  <input
                    type="text"
                    className="input-field mono"
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label">Surface (ha)</label>
                  <input
                    type="text"
                    className="input-field mono"
                    value={surface}
                    onChange={(e) => setSurface(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="map-metrics-strip">
              <div>
                <div className="map-metric-label">Latitude (Centre)</div>
                <div className="map-metric-value">{lat}° N</div>
              </div>
              <div>
                <div className="map-metric-label">Longitude (Centre)</div>
                <div className="map-metric-value">{lon}° W</div>
              </div>
              <div>
                <div className="map-metric-label">Surface calculée</div>
                <div className="map-metric-value">{surface} ha</div>
              </div>
            </div>
          </div>
        )}

        {/* ÉTAPE 4 : CULTURE & NATURE DU SOL */}
        {step === 4 && (
          <div className="register-body">
            <div className="register-center">
              <div className="auth-eyebrow">ÉTAPE 04 / 04</div>
              <h1 className="auth-title" style={{ fontSize: "30px" }}>
                Culture et nature du sol
              </h1>
              <p className="auth-subtitle" style={{ marginBottom: "18px" }}>
                Ces paramètres calibrent les seuils d’alerte et les
                recommandations d’arrosage.
              </p>

              <div className="parcel-recap-pill">
                <MapPin size={15} color="var(--cuivre)" />
                <span>
                  {exploitation} • {parcelName} •{" "}
                  <strong className="mono">{surface} ha</strong>
                </span>
              </div>
            </div>

            <div className="auth-form">
              <div className="input-group">
                <label className="input-label">Type de culture</label>
                <select
                  className="input-field"
                  value={crop}
                  onChange={(e) => handleCropChange(e.target.value)}
                >
                  {cropNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="input-group">
                <label className="input-label">Stade / Âge de la culture</label>
                <select
                  className="input-field"
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                >
                  {CROP_STAGES_BY_TYPE[crop].map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <span className="input-hint">
                  Paliers adaptés automatiquement au cycle de la culture
                  sélectionnée.
                </span>
              </div>

              <div className="input-group">
                <label className="input-label">Type de sol</label>
                <div className="soil-grid">
                  {SOIL_TYPES.map((item) => {
                    const selected = soil === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`soil-card ${selected ? "selected" : ""}`}
                        onClick={() => setSoil(item.id)}
                      >
                        {selected && <span className="soil-card-dot" />}
                        <div className="soil-card-title">{item.id}</div>
                        <div className="soil-card-sub">{item.subtitle}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {savedParcelsCount > 0 && (
              <div className="added-badge">
                {savedParcelsCount} parcelle{savedParcelsCount > 1 ? "s" : ""}{" "}
                déjà enregistrée{savedParcelsCount > 1 ? "s" : ""} dans cette
                session.
              </div>
            )}

            <div className="add-another-row">
              <button
                type="button"
                className="add-another-btn"
                onClick={handleAddAnotherParcel}
              >
                <Plus size={16} />
                <span>Enregistrer et ajouter une autre parcelle</span>
              </button>
            </div>
          </div>
        )}

        {/* Barre basse Précédent / Suivant */}
        <div className="auth-bottom-bar">
          <button
            type="button"
            className="btn btn-outline btn-pill"
            onClick={goPrev}
            disabled={step === 1}
            style={{ opacity: step === 1 ? 0.45 : 1 }}
          >
            <ArrowLeft size={16} />
            <span>Précédent</span>
          </button>

          <button
            type="button"
            className="btn btn-cuivre btn-pill"
            onClick={goNext}
          >
            <span>
              {step === 4 ? "Accéder au tableau de bord" : "Suivant"}
            </span>
            <ArrowRight size={16} />
          </button>
        </div>
      </main>
    </div>
  );
}