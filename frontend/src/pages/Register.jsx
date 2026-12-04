import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Eye, EyeOff, Mail } from "lucide-react";
import SillonLogo from "../components/SillonLogo";
import "./Auth.css";
import "./Register.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function readResponse(response) {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = result.detail;
    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg).join(" ")
      : detail;
    throw new Error(
      typeof message === "string"
        ? message
        : "La demande a échoué. Vérifiez les informations et réessayez.",
    );
  }
  return result;
}

export default function Register() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [resendIn, setResendIn] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const otpRefs = useRef([]);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = window.setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const register = async () => {
    const response = await fetch(`${API_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nom_complet: fullName.trim(),
        email: email.trim(),
        mot_de_passe: password,
      }),
    });
    await readResponse(response);
    setOtp(["", "", "", "", "", ""]);
    setResendIn(60);
    setError("");
    setStep(2);
    otpRefs.current[0]?.focus();
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setIsSubmitting(true);
    try {
      await register();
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

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: otp.join("") }),
      });
      await readResponse(response);
      navigate("/login", {
        replace: true,
        state: {
          email: email.trim(),
          registrationMessage:
            "Adresse e-mail vérifiée. Votre compte est créé, vous pouvez vous connecter.",
        },
      });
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

  const handleResend = async () => {
    setError("");
    setIsSubmitting(true);
    try {
      await register();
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

  const handleOtpChange = (index, value) => {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    if (digits.length > 1) {
      const next = [...otp];
      digits.split("").forEach((digit, offset) => {
        if (index + offset < next.length) next[index + offset] = digit;
      });
      setOtp(next);
      otpRefs.current[Math.min(index + digits.length, 5)]?.focus();
      return;
    }

    const next = [...otp];
    next[index] = digits;
    setOtp(next);
    if (digits && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, event) => {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event) => {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    event.preventDefault();
    setOtp([...digits, ...Array(6 - digits.length).fill("")]);
    otpRefs.current[Math.min(digits.length, 5)]?.focus();
  };

  return (
    <div className="auth-shell">
      <aside className="auth-left topo-bg">
        <Link to="/">
          <SillonLogo variant="dark" size={34} />
        </Link>

        <div className="stepper-list">
          {[
            { id: 1, label: "01 — Création du compte" },
            { id: 2, label: "02 — Vérification email" },
          ].map((item) => {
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

      <main className="auth-right">
        <div className="auth-top-link">
          <span>Déjà un compte ?</span>
          <Link to="/login">Se connecter</Link>
        </div>

        <div className="auth-form-container">
          {step === 1 ? (
            <>
              <div className="auth-eyebrow">ÉTAPE 01 / 02</div>
              <h1 className="auth-title">Créer votre compte</h1>
              <p className="auth-subtitle">
                Un code de vérification sera envoyé à votre adresse e-mail.
              </p>

              <form className="auth-form" onSubmit={handleRegister}>
                <div className="input-group">
                  <label htmlFor="full-name" className="input-label">
                    Nom complet
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    className="input-field"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    maxLength={100}
                    autoComplete="name"
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="register-email" className="input-label">
                    Adresse email
                  </label>
                  <input
                    id="register-email"
                    type="email"
                    className="input-field"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    maxLength={150}
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="register-password" className="input-label">
                    Mot de passe
                  </label>
                  <div className="password-wrapper">
                    <input
                      id="register-password"
                      type={showPassword ? "text" : "password"}
                      className="input-field"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={
                        showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"
                      }
                    >
                      {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                  </div>
                  <span className="input-hint">8 caractères minimum</span>
                </div>

                <div className="input-group">
                  <label htmlFor="confirm-password" className="input-label">
                    Confirmer le mot de passe
                  </label>
                  <div className="password-wrapper">
                    <input
                      id="confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      className="input-field"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowConfirmPassword((visible) => !visible)}
                      aria-label={
                        showConfirmPassword
                          ? "Masquer la confirmation du mot de passe"
                          : "Afficher la confirmation du mot de passe"
                      }
                    >
                      {showConfirmPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" style={{ color: "#b42318", fontSize: "14px" }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="btn btn-cuivre btn-pill auth-submit"
                  disabled={isSubmitting}
                >
                  <span>{isSubmitting ? "Envoi du code…" : "Continuer"}</span>
                  {!isSubmitting && <ArrowRight size={17} />}
                </button>
              </form>
            </>
          ) : (
            <div className="register-center">
              <div className="otp-mail-box">
                <Mail size={24} />
              </div>
              <div className="auth-eyebrow">ÉTAPE 02 / 02</div>
              <h1 className="auth-title">Vérifiez votre adresse e-mail</h1>
              <p className="auth-subtitle" style={{ marginBottom: "8px" }}>
                Saisissez le code à 6 chiffres envoyé à
                <br />
                <strong style={{ color: "var(--espresso)" }}>{email}</strong>
                <br />
                <span className="input-hint">Le code expire après une minute.</span>
              </p>

              <form onSubmit={handleVerify}>
                <div className="otp-inputs">
                  {otp.map((digit, index) => (
                    <input
                      key={index}
                      ref={(element) => {
                        otpRefs.current[index] = element;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      aria-label={`Chiffre ${index + 1} du code`}
                      className="otp-digit"
                      value={digit}
                      onChange={(event) => handleOtpChange(index, event.target.value)}
                      onKeyDown={(event) => handleOtpKeyDown(index, event)}
                      onPaste={handleOtpPaste}
                    />
                  ))}
                </div>

                {error && (
                  <p
                    role="alert"
                    style={{ color: "#b42318", fontSize: "14px", marginBottom: "16px" }}
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="btn btn-cuivre btn-pill auth-submit"
                  disabled={isSubmitting || otp.join("").length !== 6}
                >
                  <span>{isSubmitting ? "Vérification…" : "Vérifier mon adresse"}</span>
                  {!isSubmitting && <ArrowRight size={17} />}
                </button>
              </form>

              <p className="otp-resend" style={{ marginTop: "20px" }}>
                Vous n’avez pas reçu le code ?{" "}
                {resendIn > 0 ? (
                  <span>Renvoyer dans 00:{String(resendIn).padStart(2, "0")}</span>
                ) : (
                  <button
                    type="button"
                    className="otp-link-btn"
                    onClick={handleResend}
                    disabled={isSubmitting}
                  >
                    Renvoyer le code
                  </button>
                )}
              </p>

              <button
                type="button"
                className="otp-change-email"
                onClick={() => {
                  setError("");
                  setStep(1);
                }}
              >
                Modifier les informations
              </button>
            </div>
          )}
        </div>

        <div />
      </main>
    </div>
  );
}
