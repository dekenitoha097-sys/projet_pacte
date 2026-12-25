import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import "./Profile.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function sendProfileRequest(path, method, body) {
  const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : "La mise à jour a échoué.");
  return result;
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toLocaleUpperCase("fr-FR")).join("") || "U";
}

export default function Profile() {
  const { user, refreshFarms } = useOutletContext();
  const [name, setName] = useState(user.nom_complet || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const joinedDate = user.date_inscription
    ? new Date(user.date_inscription).toLocaleDateString("fr-FR", { month: "short", year: "numeric" })
    : "—";

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError("");
    setProfileMessage("");
    try {
      await sendProfileRequest("/api/auth/me", "PATCH", { nom_complet: name.trim() });
      await refreshFarms();
      setProfileMessage("Les informations du profil ont été mises à jour.");
    } catch (error) {
      setProfileError(error instanceof TypeError ? "Impossible de joindre le serveur." : error.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (newPassword !== confirmPassword) {
      setPasswordError("La confirmation ne correspond pas au nouveau mot de passe.");
      return;
    }
    setSavingPassword(true);
    try {
      const result = await sendProfileRequest("/api/auth/me/password", "PUT", { mot_de_passe_actuel: currentPassword, nouveau_mot_de_passe: newPassword });
      setPasswordMessage(result.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordError(error instanceof TypeError ? "Impossible de joindre le serveur." : error.message);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="profile-page">
      <header className="profile-page-heading"><div><h1>Mon profil</h1><p>Gérez vos informations personnelles et la sécurité de votre compte.</p></div><button type="button" className="btn btn-outline profile-logout-shortcut" onClick={() => { window.localStorage.removeItem("access_token"); window.sessionStorage.removeItem("access_token"); window.location.assign("/login"); }}>Se déconnecter <ArrowRight size={16} /></button></header>

      <section className="card profile-section-card">
        <h2>Informations personnelles</h2>
        <div className="profile-identity"><span className="profile-avatar">{initials(user.nom_complet)}</span><div><strong>{user.nom_complet}</strong><p>Compte Sillon · Membre depuis {joinedDate}</p></div></div>
        <form className="profile-personal-form" onSubmit={saveProfile}>
          <label className="input-group"><span className="input-label">Nom complet</span><input className="input-field" value={name} onChange={(event) => setName(event.target.value)} maxLength="100" required /></label>
          <label className="input-group"><span className="input-label">Adresse e-mail</span><input className="input-field" type="email" value={user.email} readOnly aria-describedby="profile-email-note" /><small id="profile-email-note">L’adresse e-mail du compte ne peut pas être modifiée ici.</small></label>
          <div className="profile-form-actions">{profileError && <p className="profile-error" role="alert">{profileError}</p>}{profileMessage && <p className="profile-success" role="status">{profileMessage}</p>}<button className="btn btn-cuivre" type="submit" disabled={savingProfile}>{savingProfile ? "Enregistrement…" : "Enregistrer les modifications"}</button></div>
        </form>
      </section>

      <section className="card profile-section-card">
        <h2>Sécurité et mot de passe</h2>
        <form className="profile-password-form" onSubmit={savePassword}>
          <label className="input-group profile-password-current"><span className="input-label">Mot de passe actuel</span><span className="profile-password-control"><input className="input-field" type={showCurrentPassword ? "text" : "password"} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required /><button type="button" aria-label={showCurrentPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShowCurrentPassword((visible) => !visible)}>{showCurrentPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
          <label className="input-group"><span className="input-label">Nouveau mot de passe</span><span className="profile-password-control"><input className="input-field" type={showNewPassword ? "text" : "password"} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength="8" maxLength="128" autoComplete="new-password" placeholder="8 caractères minimum" required /><button type="button" aria-label={showNewPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShowNewPassword((visible) => !visible)}>{showNewPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>
          <label className="input-group"><span className="input-label">Confirmer le nouveau mot de passe</span><input className="input-field" type={showNewPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength="8" maxLength="128" autoComplete="new-password" placeholder="Répéter le mot de passe" required /></label>
          <div className="profile-form-actions">{passwordError && <p className="profile-error" role="alert">{passwordError}</p>}{passwordMessage && <p className="profile-success" role="status">{passwordMessage}</p>}<button className="btn btn-espresso" type="submit" disabled={savingPassword}>{savingPassword ? "Mise à jour…" : "Mettre à jour le mot de passe"}</button></div>
        </form>
      </section>
    </div>
  );
}
