import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Droplets, History as HistoryIcon, MapPin } from "lucide-react";
import "./Historique.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
const PERIODS = [{ value: "7j", label: "7 jours" }, { value: "30j", label: "30 jours" }, { value: "tout", label: "Depuis le début" }];

function dateLabel(value, options = { day: "2-digit", month: "short" }) {
  return new Date(value).toLocaleDateString("fr-FR", options).replace(".", "");
}

function eventLabel(event) {
  if (event.type === "arrosage") return { title: "Arrosage enregistré", description: `Apport d’irrigation${event.utilisateur ? ` saisi par ${event.utilisateur}` : ""}.`, value: `${Number(event.quantite_mm).toLocaleString("fr-FR")} mm`, tone: "blue" };
  const heat = event.type_alerte === "CANICULE";
  return { title: heat ? "Alerte canicule" : "Alerte stress hydrique", description: event.message, value: event.est_active ? "Active" : "Terminée", tone: "copper" };
}

function HumidityChart({ measurements, events, threshold, parcelName, periodLabel }) {
  const points = [...new Map(measurements.filter((item) => item.humidite_sol_pct !== null && item.humidite_sol_pct !== undefined).map((item) => [item.date, item])).values()].sort((first, second) => new Date(first.date) - new Date(second.date));
  if (points.length < 2) return <div className="history-chart-empty"><Droplets size={22} /><div><strong>{points.length ? "Une mesure d’humidité est enregistrée." : "Aucune mesure d’humidité du sol n’est enregistrée."}</strong><p>{points.length ? "Il en faut au moins deux pour tracer une évolution." : "Un arrosage enregistré apparaît dans le journal, mais ne remplace pas une mesure du sol. La courbe apparaîtra après l’enregistrement d’au moins deux mesures."}</p>{events.some((event) => event.type === "arrosage") && <small>{events.filter((event) => event.type === "arrosage").length} arrosage(s) enregistré(s) dans le journal ci-dessous.</small>}</div></div>;

  const width = 900; const height = 250; const left = 48; const right = 880; const top = 30; const bottom = 205;
  const minTime = new Date(points[0].date).getTime();
  const maxTime = new Date(points.at(-1).date).getTime();
  const x = (date) => left + ((new Date(date).getTime() - minTime) / Math.max(1, maxTime - minTime)) * (right - left);
  const y = (value) => bottom - (Math.max(0, Math.min(100, Number(value))) / 100) * (bottom - top);
  const line = points.map((point) => `${x(point.date)},${y(point.humidite_sol_pct)}`).join(" ");
  const irrigation = events.filter((event) => event.type === "arrosage" && new Date(event.date) >= new Date(points[0].date) && new Date(event.date) <= new Date(points.at(-1).date));
  const tickIndices = [...new Set([0, Math.floor((points.length - 1) / 3), Math.floor((points.length - 1) * 2 / 3), points.length - 1])];

  return <div className="history-chart-wrap"><svg className="history-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Évolution de l’humidité du sol pour ${parcelName} sur ${periodLabel}`}>
    {[0, 20, 40, 60, 80, 100].map((tick) => <g key={tick}><line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="history-gridline" /><text x={left - 9} y={y(tick) + 4} textAnchor="end" className="history-axis-label">{tick}%</text></g>)}
    <line x1={left} x2={right} y1={y(threshold)} y2={y(threshold)} className="history-threshold" />
    {irrigation.map((event, index) => <g key={`${event.date}-${index}`}><line x1={x(event.date)} x2={x(event.date)} y1={top} y2={bottom} className="history-irrigation-line" /><text x={x(event.date)} y={top - 8} textAnchor="middle" className="history-irrigation-label">+{Number(event.quantite_mm).toLocaleString("fr-FR")} mm</text></g>)}
    <polyline points={line} className="history-humidity-line" />
    {points.map((point, index) => <circle key={`${point.date}-${index}`} cx={x(point.date)} cy={y(point.humidite_sol_pct)} r="4" className="history-humidity-dot"><title>{dateLabel(point.date, { day: "numeric", month: "long", year: "numeric" })} : {Number(point.humidite_sol_pct).toLocaleString("fr-FR")} %</title></circle>)}
    {tickIndices.map((index) => <text key={index} x={x(points[index].date)} y={bottom + 23} textAnchor="middle" className="history-axis-label">{dateLabel(points[index].date)}</text>)}
  </svg><div className="history-chart-legend"><span><i className="legend-humidity" />Humidité mesurée</span><span><i className="legend-irrigation" />Arrosage enregistré</span><span><i className="legend-threshold" />Seuil critique {threshold}%</span></div></div>;
}

export default function Historique() {
  const { activeFarmId } = useOutletContext();
  const [parcels, setParcels] = useState([]);
  const [parcelId, setParcelId] = useState("");
  const [period, setPeriod] = useState("30j");
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadedFarmId, setLoadedFarmId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    fetch(`${API_URL}/api/exploitations/${activeFarmId}/parcelles`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => { const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.detail || "Impossible de charger les parcelles."); return result; })
      .then((rows) => { if (!active) return; setParcels(rows); setParcelId((current) => rows.some((item) => String(item.id_parcelle) === String(current)) ? current : String(rows[0]?.id_parcelle ?? "")); setError(""); setLoadedFarmId(activeFarmId); })
      .catch((requestError) => { if (active) { setError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message); setLoadedFarmId(activeFarmId); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeFarmId]);

  useEffect(() => {
    if (!parcelId) return undefined;
    let active = true;
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    fetch(`${API_URL}/api/historique?parcelle_id=${parcelId}&periode=${period}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => { const result = await response.json().catch(() => ({})); if (!response.ok) throw new Error(result.detail || "Impossible de charger l’historique."); return result; })
      .then((result) => { if (active) { setHistory({ ...result, _key: `${parcelId}-${period}` }); setError(""); } })
      .catch((requestError) => { if (active) setError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message); });
    return () => { active = false; };
  }, [parcelId, period]);

  const selectedParcel = useMemo(() => parcels.find((parcel) => String(parcel.id_parcelle) === String(parcelId)), [parcels, parcelId]);
  const periodLabel = PERIODS.find((item) => item.value === period)?.label || "30 jours";
  const currentHistory = history?._key === `${parcelId}-${period}` ? history : null;

  if (loading || loadedFarmId !== activeFarmId) return <div className="history-state">Chargement de l’historique…</div>;
  if (error) return <section className="card history-state" role="alert">{error}</section>;
  if (!parcels.length) return <section className="card history-state">Cette exploitation n’a pas encore de parcelle à suivre dans l’historique.</section>;

  return <div className="history-page">
    <header className="history-heading"><div><h1>Historique &amp; Traçabilité</h1><p>Suivi rétrospectif des mesures, alertes et interventions</p></div><div className="history-controls"><label className="history-parcel-select"><MapPin size={18} /><span>Parcelle :</span><select aria-label="Choisir une parcelle" value={parcelId} onChange={(event) => setParcelId(event.target.value)}>{parcels.map((parcel) => <option key={parcel.id_parcelle} value={parcel.id_parcelle}>{parcel.nom_parcelle} — {parcel.nom_culture}</option>)}</select></label><div className="history-period" role="group" aria-label="Période de l’historique">{PERIODS.map((item) => <button type="button" key={item.value} className={period === item.value ? "active" : ""} aria-pressed={period === item.value} onClick={() => setPeriod(item.value)}>{item.label}</button>)}</div></div></header>
    <section className="card history-chart-card"><div className="history-chart-heading"><h2>Évolution rétrospective de l’humidité du sol — {selectedParcel?.nom_parcelle} ({periodLabel})</h2><span>Seuil de culture : {currentHistory?.parcelle.seuil_reserve_min_pct ?? "—"}%</span></div>{currentHistory ? <HumidityChart measurements={currentHistory.mesures} events={currentHistory.evenements} threshold={currentHistory.parcelle.seuil_reserve_min_pct} parcelName={currentHistory.parcelle.nom_parcelle} periodLabel={periodLabel} /> : <p className="history-loading">Chargement des mesures…</p>}</section>
    <section className="card history-journal"><div className="history-journal-heading"><div><h2>Journal des événements</h2><p>{currentHistory ? `${currentHistory.evenements.length} événement${currentHistory.evenements.length === 1 ? "" : "s"} sur ${periodLabel.toLowerCase()}` : `Chargement sur ${periodLabel.toLowerCase()}…`}</p></div><HistoryIcon size={21} /></div>{!currentHistory ? <p className="history-loading">Chargement des événements…</p> : currentHistory.evenements.length === 0 ? <div className="history-events-empty">Aucun arrosage ou aucune alerte enregistré pour cette parcelle sur cette période.</div> : <div className="history-event-list">{currentHistory.evenements.map((event, index) => { const item = eventLabel(event); return <article className="history-event" key={`${event.type}-${event.date}-${index}`}><time dateTime={event.date}>{dateLabel(event.date, { day: "numeric", month: "short", year: "numeric" })}<span>{new Date(event.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span></time><span className={`history-event-badge ${item.tone}`}>{item.title}</span><p>{item.description} — {selectedParcel?.nom_parcelle}</p><strong>{item.value}</strong></article>; })}</div>}</section>
    <p className="history-data-note">La courbe montre les mesures d’humidité enregistrées en base. Les conditions météo Open-Meteo ne sont pas des mesures historiques de capteur.</p>
  </div>;
}
