import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, ShieldAlert } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import AlertDetailModal from "../components/AlertDetailModal";
import "./Alertes.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function parcelStatus(parcel) {
  if (parcel.alerte_stress_hydrique) return "stress";
  if (parcel.alerte_canicule) return "heat";
  if (parcel.humidite_sol_source !== "capteur") return "unknown";
  return "normal";
}

const STATUS = {
  stress: { label: "Stress hydrique", icon: ShieldAlert, active: true },
  heat: { label: "Forte chaleur", icon: AlertTriangle, active: true },
  normal: { label: "Normal", icon: CheckCircle2, active: false },
  unknown: { label: "À suivre", icon: CircleHelp, active: false },
};

function format(value, suffix = "") {
  return value === null || value === undefined ? "—" : `${Number(value).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}${suffix}`;
}

export default function Alertes() {
  const { activeFarmId, activeFarm } = useOutletContext();
  const [parcels, setParcels] = useState([]);
  const [loadedFarmId, setLoadedFarmId] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let active = true;
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    fetch(`${API_URL}/api/dashboard?exploitation_id=${activeFarmId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => { const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.detail || "Impossible de charger l’état des parcelles."); return result; })
      .then((result) => { if (active) { setParcels(result.parcelles || []); setLoadedFarmId(activeFarmId); setError(""); } })
      .catch((requestError) => { if (active) { setError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message); setLoadedFarmId(activeFarmId); } });
    return () => { active = false; };
  }, [activeFarmId]);

  const cards = useMemo(() => parcels.map((parcel) => ({ parcel, status: parcelStatus(parcel) })), [parcels]);
  const activeCount = cards.filter((item) => STATUS[item.status].active).length;
  const visibleCards = cards.filter((item) => filter === "all" || (filter === "active" ? STATUS[item.status].active : !STATUS[item.status].active));

  if (loadedFarmId !== activeFarmId) return <div className="alerts-page-state">Chargement des alertes et des parcelles…</div>;
  if (error) return <section className="card alerts-page-state" role="alert">{error}</section>;

  return <div className="alerts-page"><header className="alerts-page-heading"><div><span className="auth-eyebrow">SURVEILLANCE DE L’EXPLOITATION</span><h1>Alertes &amp; état des parcelles</h1><p>{activeFarm?.nom_exploitation} · Consultez le niveau de suivi et les dernières valeurs de chaque parcelle.</p></div><div className={`alerts-total ${activeCount ? "has-alerts" : ""}`}><AlertTriangle size={19} /><strong>{activeCount}</strong><span>alerte{activeCount === 1 ? "" : "s"} active{activeCount === 1 ? "" : "s"}</span></div></header>
    <nav className="alerts-filters" aria-label="Filtrer les parcelles">{[{ value: "all", label: `Toutes (${cards.length})` }, { value: "active", label: `Avec alerte (${activeCount})` }, { value: "normal", label: "Normales / à suivre" }].map((item) => <button type="button" key={item.value} className={filter === item.value ? "active" : ""} aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>{item.label}</button>)}</nav>
    {!visibleCards.length ? <section className="card alerts-empty">{cards.length ? "Aucune parcelle ne correspond à ce filtre." : "Ajoute une parcelle pour commencer le suivi des alertes."}</section> : <section className="alerts-parcel-grid">{visibleCards.map(({ parcel, status }) => { const item = STATUS[status]; const Icon = item.icon; return <article className={`card alerts-parcel-card status-${status}`} key={parcel.id_parcelle}><header><div><h2>{parcel.nom_parcelle}</h2><p>{parcel.nom_culture} · {parcel.stade_age}</p></div><button type="button" className={`parcel-state-pill state-pill-${status}`} onClick={() => setSelected({ parcel, status })} aria-label={`Afficher le détail de l’état ${item.label} pour ${parcel.nom_parcelle}`}><Icon size={15} />{item.label}</button></header><p className="alerts-parcel-message">{status === "stress" ? "L’humidité du sol est sous le seuil de cette culture." : status === "heat" ? "La température mesurée dépasse le seuil de chaleur de cette culture." : status === "normal" ? "Aucune alerte active. Les dernières valeurs restent dans les seuils de suivi." : "Aucune mesure de sol disponible pour confirmer l’état de la parcelle."}</p><dl><div><dt>Humidité du sol</dt><dd>{format(parcel.humidite_sol_pct, " %")}</dd></div><div><dt>Seuil culture</dt><dd>{format(parcel.seuil_reserve_min_pct, " %")}</dd></div><div><dt>Température max mesurée</dt><dd>{format(parcel.temperature_mesuree_max_c, " °C")}</dd></div><div><dt>Dernière mesure</dt><dd>{parcel.date_mesure ? new Date(`${parcel.date_mesure}T12:00:00`).toLocaleDateString("fr-FR") : "Aucune"}</dd></div></dl><button type="button" className="alerts-details-link" onClick={() => setSelected({ parcel, status })}>Voir les détails et conseils <span aria-hidden="true">→</span></button></article>; })}</section>}
    <p className="alerts-source-note">Les statuts reposent sur les seuils de culture et les dernières mesures disponibles. L’absence de mesure est indiquée « À suivre » et ne signifie pas que la parcelle est normale.</p>
    {selected && <AlertDetailModal parcel={selected.parcel} kind={selected.status} onClose={() => setSelected(null)} />}
  </div>;
}
