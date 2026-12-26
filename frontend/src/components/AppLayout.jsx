import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Home, Sprout, CloudSun, History, Bell, ChevronDown, User, LogOut, Menu, X, Building2, AlertTriangle } from "lucide-react";
import { CircleMarker, MapContainer, Polygon, TileLayer, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import SillonLogo from "./SillonLogo";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
const NAV_ITEMS = [
  { to: "/dashboard", label: "Tableau de bord", icon: Home },
  { to: "/exploitations", label: "Exploitations", icon: Building2 },
  { to: "/parcelles", label: "Parcelles", icon: Sprout },
  { to: "/alertes", label: "Alertes", icon: AlertTriangle },
  { to: "/meteo", label: "Météo", icon: CloudSun },
  { to: "/historique", label: "Historique", icon: History },
];

function getToken() {
  return window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
}

async function api(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${getToken()}`,
      ...options.headers,
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : "La demande a échoué.");
  return result;
}

function ParcelMapClicks({ points, setPoints }) {
  useMapEvents({
    click(event) {
      setPoints((current) => [...current, [event.latlng.lat, event.latlng.lng]]);
    },
  });
  return <>{points.map((point, index) => <CircleMarker key={`${index}-${point.join(",")}`} center={point} radius={5} pathOptions={{ color: "#fff", weight: 2, fillColor: "#b56f42", fillOpacity: 1 }} />)}{points.length >= 3 && <Polygon positions={[...points, points[0]]} pathOptions={{ color: "#b56f42", fillColor: "#d99b70", fillOpacity: 0.35 }} />}</>;
}

function polygonAreaHa(points) {
  if (points.length < 3) return 0;
  const earthRadius = 6378137;
  const latitudeOrigin = points.reduce((sum, point) => sum + point[0], 0) / points.length * Math.PI / 180;
  const projected = points.map(([latitude, longitude]) => [
    earthRadius * longitude * Math.PI / 180 * Math.cos(latitudeOrigin),
    earthRadius * latitude * Math.PI / 180,
  ]);
  let area = 0;
  projected.forEach(([x1, y1], index) => {
    const [x2, y2] = projected[(index + 1) % projected.length];
    area += x1 * y2 - x2 * y1;
  });
  return Math.abs(area / 2) / 10000;
}

function InitialFarmForm({ cultures, onCreated }) {
  const choices = useMemo(() => {
    const unique = new Map();
    cultures.forEach((item) => unique.set(`${item.nom_culture}|${item.stade_age}`, item));
    return [...unique.values()];
  }, [cultures]);
  const [farmName, setFarmName] = useState("");
  const [parcels, setParcels] = useState([{ nom_parcelle: "", culture: "", type_sol: "limoneux", points: [] }]);
  const [activeParcelIndex, setActiveParcelIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeParcel = parcels[activeParcelIndex];
  const points = activeParcel.points;
  const surfaceHa = polygonAreaHa(points);
  const set = (key) => (event) => setParcels((current) => current.map((parcel, index) => index === activeParcelIndex ? { ...parcel, [key]: event.target.value } : parcel));
  const setPoints = (update) => setParcels((current) => current.map((parcel, index) => index === activeParcelIndex ? { ...parcel, points: typeof update === "function" ? update(parcel.points) : update } : parcel));

  const parcelPayload = (parcel) => {
    const center = parcel.points.reduce((result, point) => [result[0] + point[0] / parcel.points.length, result[1] + point[1] / parcel.points.length], [0, 0]);
    const parcelCulture = choices.find((item) => `${item.nom_culture}|${item.stade_age}` === parcel.culture);
    const area = polygonAreaHa(parcel.points);
    return {
      nom_parcelle: parcel.nom_parcelle,
      nom_culture: parcelCulture.nom_culture,
      stade_age: parcelCulture.stade_age,
      type_sol: parcel.type_sol,
      latitude: center[0],
      longitude: center[1],
      surface_ha: Number(area.toFixed(2)),
      polygone_geojson: {
        type: "Polygon",
        coordinates: [[...parcel.points.map(([latitude, longitude]) => [longitude, latitude]), [parcel.points[0][1], parcel.points[0][0]]]],
      },
    };
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/onboarding", {
        method: "POST",
        body: JSON.stringify({
          nom_exploitation: farmName,
          parcelles: parcels.map(parcelPayload),
        }),
      });
      await onCreated();
    } catch (requestError) {
      setError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card onboarding-card">
      <span className="auth-eyebrow">CONFIGURATION DE L’EXPLOITATION</span>
      <h1>Commençons par votre première parcelle</h1>
      <p>Votre compte est prêt. Renseignez l’exploitation et une parcelle pour préparer votre espace de suivi.</p>
      {error && <p role="alert" className="onboarding-error">{error}</p>}
      {!choices.length ? <p>Impossible de charger les règles de culture. Vérifiez les données de `culture_regle`.</p> : (
        <form onSubmit={submit} className="onboarding-form">
          <label className="input-group"><span className="input-label">Nom de l’exploitation</span><input className="input-field" required maxLength="100" value={farmName} onChange={(event) => setFarmName(event.target.value)} /></label>
          <div className="parcel-tabs">{parcels.map((parcel, index) => <button type="button" key={index} className={`btn ${activeParcelIndex === index ? "btn-espresso" : "btn-outline"}`} onClick={() => setActiveParcelIndex(index)}>{parcel.nom_parcelle || `Parcelle ${index + 1}`}</button>)}<button type="button" className="btn btn-outline" onClick={() => { setParcels((current) => [...current, { nom_parcelle: "", culture: "", type_sol: "limoneux", points: [] }]); setActiveParcelIndex(parcels.length); }}>+ Ajouter une parcelle</button></div>
          <label className="input-group"><span className="input-label">Nom de la parcelle {activeParcelIndex + 1}</span><input className="input-field" required maxLength="100" value={activeParcel.nom_parcelle} onChange={set("nom_parcelle")} /></label>
          <label className="input-group"><span className="input-label">Culture et stade</span><select className="input-field" required value={activeParcel.culture} onChange={set("culture")}><option value="">Choisir une culture</option>{choices.map((item) => <option key={`${item.nom_culture}|${item.stade_age}`} value={`${item.nom_culture}|${item.stade_age}`}>{item.nom_culture} — {item.stade_age}</option>)}</select></label>
          <label className="input-group"><span className="input-label">Type de sol</span><select className="input-field" value={activeParcel.type_sol} onChange={set("type_sol")}><option value="sableux">Sableux</option><option value="limoneux">Limoneux</option><option value="argileux">Argileux</option></select></label>
          <div className="parcel-map-field"><div><strong>Délimitez {activeParcel.nom_parcelle || `la parcelle ${activeParcelIndex + 1}`}</strong><span>Cliquez au moins trois fois sur la carte pour tracer son contour.</span></div><MapContainer center={[33.5731, -7.5898]} zoom={13} scrollWheelZoom className="parcel-picker-map"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><ParcelMapClicks points={points} setPoints={setPoints} /></MapContainer><div className="parcel-map-footer"><span>{points.length < 3 ? `${points.length}/3 points minimum` : `Surface estimée : ${surfaceHa.toFixed(2)} ha`}</span><button type="button" className="btn btn-outline" onClick={() => setPoints([])} disabled={!points.length}>Effacer le tracé</button></div></div>
          <button className="btn btn-cuivre onboarding-submit" type="submit" disabled={busy || parcels.some((parcel) => !parcel.nom_parcelle.trim() || !choices.some((item) => `${item.nom_culture}|${item.stade_age}` === parcel.culture) || parcel.points.length < 3 || polygonAreaHa(parcel.points) < 0.01)}>{busy ? "Création…" : `Créer l’exploitation et ${parcels.length} parcelle(s)`}</button>
        </form>
      )}
    </section>
  );
}

export default function AppLayout() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [farmState, setFarmState] = useState(null);
  const [cultures, setCultures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [farmMenuOpen, setFarmMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsFarmId, setNotificationsFarmId] = useState(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationDetail, setNotificationDetail] = useState(null);
  const [, setReadVersion] = useState(0);
  const [activeFarmId, setActiveFarmId] = useState(() => {
    const saved = window.localStorage.getItem("active_exploitation_id");
    return saved ? Number(saved) : null;
  });

  const loadAccount = useCallback(async () => {
    const [profile, state, cultureRows] = await Promise.all([
      api("/api/auth/me"), api("/api/onboarding"), fetch(`${API_URL}/api/cultures`).then(async (response) => {
        if (!response.ok) throw new Error("Impossible de charger les cultures.");
        return response.json();
      }),
    ]);
    setUser(profile);
    setFarmState(state);
    setCultures(cultureRows);
    setActiveFarmId((current) => {
      if (state.exploitations.some((farm) => Number(farm.id_exploitation) === current)) return current;
      const firstFarmId = state.exploitations[0] ? Number(state.exploitations[0].id_exploitation) : null;
      if (firstFarmId !== null) window.localStorage.setItem("active_exploitation_id", String(firstFarmId));
      return firstFarmId;
    });
  }, []);

  useEffect(() => {
    if (!getToken()) {
      queueMicrotask(() => navigate("/login", { replace: true }));
      return undefined;
    }
    let active = true;
    Promise.resolve().then(loadAccount).catch((requestError) => {
      if (requestError.message.includes("Jeton") || requestError.message.includes("Authentification")) {
        window.localStorage.removeItem("access_token");
        window.sessionStorage.removeItem("access_token");
        if (active) navigate("/login", { replace: true });
      } else if (active) setError(requestError.message);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadAccount, navigate]);

  useEffect(() => {
    if (!activeFarmId || loading || !farmState?.has_parcels) return undefined;
    let active = true;
    api(`/api/notifications?exploitation_id=${activeFarmId}`)
      .then((result) => { if (active) { setNotifications(result.notifications || []); setNotificationsFarmId(activeFarmId); } })
      .catch(() => { if (active) { setNotifications([]); setNotificationsFarmId(activeFarmId); } });
    return () => { active = false; };
  }, [activeFarmId, farmState?.has_parcels, loading]);

  const logout = () => {
    window.localStorage.removeItem("access_token");
    window.sessionStorage.removeItem("access_token");
    navigate("/login", { replace: true });
  };

  const selectFarm = (farmId) => {
    setActiveFarmId(farmId);
    window.localStorage.setItem("active_exploitation_id", String(farmId));
    setFarmMenuOpen(false);
  };
  const activeFarm = farmState?.exploitations?.find((farm) => Number(farm.id_exploitation) === activeFarmId);
  const readNotificationIds = (() => {
    try { return JSON.parse(window.localStorage.getItem(`read_notifications_${activeFarmId}`) || "[]"); }
    catch { return []; }
  })();
  const unreadCount = notificationsFarmId === activeFarmId ? notifications.filter((item) => !readNotificationIds.includes(item.id)).length : 0;
  const openNotification = (notification) => {
    const next = [...new Set([...readNotificationIds, notification.id])];
    window.localStorage.setItem(`read_notifications_${activeFarmId}`, JSON.stringify(next));
    setReadVersion((version) => version + 1);
    setNotificationDetail(notification);
    setNotificationsOpen(false);
  };

  if (!getToken()) return null;
  if (loading) return <main className="account-loading">Chargement de votre espace…</main>;

  return (
    <div className="app-shell">
      {mobileNavOpen && <button type="button" className="sidebar-backdrop" aria-label="Fermer le menu" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-logo"><NavLink to="/"><SillonLogo variant="dark" size={34} /></NavLink></div>
        <nav className="sidebar-nav">{NAV_ITEMS.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></NavLink>)}</nav>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="mobile-menu-button" aria-label={mobileNavOpen ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen((open) => !open)}>{mobileNavOpen ? <X size={21} /> : <Menu size={21} />}</button>
            {farmState?.exploitations?.length > 1 ? <div className="farm-switcher" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFarmMenuOpen(false); }}><button type="button" className="exploitation-select farm-switcher-trigger" aria-label="Changer d’exploitation" aria-haspopup="listbox" aria-expanded={farmMenuOpen} onClick={() => setFarmMenuOpen((open) => !open)}><span>{activeFarm?.nom_exploitation || "Choisir une exploitation"}</span><ChevronDown size={16} /></button>{farmMenuOpen && <div className="farm-switcher-menu" role="listbox" aria-label="Exploitations disponibles">{farmState.exploitations.map((farm) => <button type="button" role="option" aria-selected={Number(farm.id_exploitation) === Number(activeFarmId)} className={Number(farm.id_exploitation) === Number(activeFarmId) ? "selected" : ""} key={farm.id_exploitation} onClick={() => selectFarm(Number(farm.id_exploitation))}><span>{farm.nom_exploitation}</span><small>{farm.parcelles} parcelle{Number(farm.parcelles) === 1 ? "" : "s"}</small></button>)}</div>}</div> : <div className="exploitation-select"><span>{activeFarm?.nom_exploitation || "Mon exploitation"}</span><ChevronDown size={16} /></div>}
          </div>
          <div className="topbar-right">
            <button type="button" className="user-pill" onClick={() => navigate("/profil")}><span className="user-avatar"><User size={15} /></span><span>{user?.nom_complet || "Mon profil"}</span></button>
            <button type="button" className="icon-btn" aria-label="Déconnexion" title="Déconnexion" onClick={logout}><LogOut size={18} /></button>
            <div className="notification-wrapper">
              <button type="button" className="icon-btn notification-trigger" aria-label={`Notifications${unreadCount ? `, ${unreadCount} non lue(s)` : ""}`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={19} />{unreadCount > 0 && <span className="notification-count">{unreadCount > 9 ? "9+" : unreadCount}</span>}</button>
              {notificationsOpen && <section className="notification-popover" aria-label="Notifications"><header><div><strong>Notifications</strong><span>{unreadCount} non lue{unreadCount === 1 ? "" : "s"}</span></div><button type="button" className="notification-close" aria-label="Fermer les notifications" onClick={() => setNotificationsOpen(false)}><X size={17} /></button></header>{notificationsFarmId !== activeFarmId ? <p className="notification-empty">Chargement des notifications…</p> : notifications.length === 0 ? <p className="notification-empty">Aucune alerte enregistrée pour cette exploitation.</p> : <div className="notification-list">{notifications.map((item) => <button type="button" className={`notification-item ${readNotificationIds.includes(item.id) ? "read" : "unread"}`} key={item.id} onClick={() => openNotification(item)}><span className={`notification-dot ${item.type === "CANICULE" ? "heat" : "dry"}`} /><span className="notification-item-content"><strong>{item.titre} · {item.nom_parcelle}</strong><span>{item.message}</span><small>{new Date(item.date).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{item.active ? " · Active" : " · Terminée"}</small></span></button>)}</div>}<button type="button" className="notification-history-link" onClick={() => { setNotificationsOpen(false); navigate("/historique"); }}>Voir l’historique</button></section>}
            </div>
          </div>
        </header>
        <main className="page-content">
          {error ? <section className="card"><p role="alert">{error}</p><button className="btn btn-outline" onClick={() => window.location.reload()}>Réessayer</button></section> : !farmState?.has_parcels ? <InitialFarmForm cultures={cultures} onCreated={async () => { setLoading(true); try { await loadAccount(); } finally { setLoading(false); } }} /> : <Outlet context={{ user, farmState, activeFarmId, activeFarm, selectFarm, refreshFarms: loadAccount, cultures }} />}
        </main>
        {notificationDetail && <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setNotificationDetail(null); }}><section className="modal-card notification-detail-modal" role="dialog" aria-modal="true" aria-labelledby="notification-detail-title"><button type="button" className="modal-close" aria-label="Fermer" onClick={() => setNotificationDetail(null)}><X size={20} /></button><span className={`notification-detail-badge ${notificationDetail.type === "CANICULE" ? "heat" : "dry"}`}>{notificationDetail.titre}</span><span className="notification-detail-parcel">{notificationDetail.nom_parcelle}</span><h2 id="notification-detail-title">{notificationDetail.type === "CANICULE" ? "Comprendre et prévenir le stress thermique" : "Réagir au stress hydrique"}</h2><p>{notificationDetail.message}</p><hr /><h3>Conseils et recommandations</h3><ul>{notificationDetail.type === "CANICULE" ? <><li>Évitez les arrosages en plein soleil, entre 11 h et 17 h.</li><li>Privilégiez un apport d’eau tôt le matin ou en soirée.</li><li>Surveillez l’humidité du sol au cours des prochaines 48 heures.</li></> : <><li>Vérifiez l’humidité du sol sur la parcelle avant toute intervention.</li><li>Consultez la recommandation d’irrigation adaptée à cette culture.</li><li>Après l’arrosage, enregistrez l’intervention pour garder une trace.</li></>}</ul><button type="button" className="btn btn-cuivre notification-detail-ok" onClick={() => setNotificationDetail(null)}>Bien compris</button></section></div>}
      </div>
    </div>
  );
}
