import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Droplets, MapPin } from "lucide-react";
import { CircleMarker, MapContainer, Polygon, TileLayer, Tooltip } from "react-leaflet";
import { useOutletContext } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import "./Dashboard.css";
import AlertDetailModal from "../components/AlertDetailModal";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function parcelPolygon(parcel) {
  const ring = parcel.polygone_geojson?.coordinates?.[0];
  return ring?.length ? ring.map(([longitude, latitude]) => [latitude, longitude]) : null;
}

function value(value, suffix = "") {
  return value === null || value === undefined ? "—" : `${Number(value).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}${suffix}`;
}

function HumidityHistoryChart({ readings, threshold }) {
  if (readings.length < 2) {
    return <div className="humidity-history-empty">{readings.length === 1 ? `Une seule mesure est enregistrée (${value(readings[0].humidite_sol_pct, " %")}). Il en faut au moins deux pour tracer une évolution.` : "Aucune mesure d’humidité du sol n’est enregistrée sur les 7 derniers jours."}</div>;
  }

  const left = 46;
  const right = 694;
  const top = 24;
  const bottom = 196;
  const x = (index) => left + (right - left) * index / (readings.length - 1);
  const y = (humidity) => bottom - (Math.max(0, Math.min(100, humidity)) / 100) * (bottom - top);
  const linePoints = readings.map((item, index) => `${x(index)},${y(item.humidite_sol_pct)}`).join(" ");
  const thresholdY = y(threshold);

  return (
    <div className="humidity-chart-container">
      <svg className="humidity-history-svg" viewBox="0 0 720 238" role="img" aria-label={`Évolution de l’humidité du sol avec seuil à ${threshold} pour cent`}>
        {[0, 20, 40, 60, 80, 100].map((tick) => <g key={tick}><line x1={left} y1={y(tick)} x2={right} y2={y(tick)} className="humidity-grid-line" /><text x={left - 9} y={y(tick) + 4} textAnchor="end" className="humidity-axis-label">{tick}%</text></g>)}
        <line x1={left} y1={thresholdY} x2={right} y2={thresholdY} className="humidity-threshold-line" />
        <text x={right - 3} y={thresholdY - 6} textAnchor="end" className="humidity-threshold-label">Seuil {value(threshold, "%")}</text>
        <polyline points={linePoints} className="humidity-data-line" />
        {readings.map((item, index) => <g key={`${item.date}-${index}`}><circle cx={x(index)} cy={y(item.humidite_sol_pct)} r="4.5" className="humidity-data-point"><title>{new Date(`${item.date}T12:00:00`).toLocaleDateString("fr-FR")}: {value(item.humidite_sol_pct, " %")}</title></circle><text x={x(index)} y={bottom + 22} textAnchor="middle" className="humidity-axis-label">{new Date(`${item.date}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</text></g>)}
      </svg>
      <p className="humidity-chart-caption">Mesures capteur enregistrées · profondeur associée à la culture</p>
    </div>
  );
}

function Dashboard() {
  const { user, activeFarmId } = useOutletContext();
  const [dashboard, setDashboard] = useState(null);
  const [dashboardFarmId, setDashboardFarmId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [alertDetail, setAlertDetail] = useState(null);
  const [wateringOpen, setWateringOpen] = useState(false);
  const [wateringBusy, setWateringBusy] = useState(false);
  const [wateringError, setWateringError] = useState("");
  const [wateringSuccess, setWateringSuccess] = useState("");

  useEffect(() => {
    let active = true;
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    fetch(`${API_URL}/api/dashboard?exploitation_id=${activeFarmId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.detail || "Impossible de charger le tableau de bord.");
        return result;
      })
      .then((result) => {
        if (!active) return;
        setDashboard(result);
        setDashboardFarmId(activeFarmId);
        setSelectedId((current) => current ?? result.parcelles[0]?.id_parcelle ?? null);
      })
      .catch((requestError) => { if (active) setError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeFarmId]);

  const parcels = useMemo(() => dashboard?.parcelles || [], [dashboard]);
  const selectedParcel = parcels.find((parcel) => parcel.id_parcelle === selectedId) || parcels[0];
  const alerts = parcels.flatMap((parcel) => [
    ...(parcel.alerte_stress_hydrique ? [{ id: `${parcel.id_parcelle}-dry`, parcel, kind: "stress", title: "Alerte stress hydrique", message: "Humidité du sol sous le seuil de la culture." }] : []),
    ...(parcel.alerte_canicule ? [{ id: `${parcel.id_parcelle}-heat`, parcel, kind: "heat", title: "Alerte canicule", message: "Température au-dessus du seuil de forte chaleur." }] : []),
  ]);
  const alertsCount = alerts.length;
  const soilValues = parcels.map((parcel) => parcel.humidite_sol_pct).filter((humidity) => humidity !== null && humidity !== undefined);
  const averageSoil = soilValues.length ? Math.round(soilValues.reduce((total, humidity) => total + humidity, 0) / soilValues.length) : null;
  const mapCoordinates = useMemo(() => parcels.flatMap((parcel) => parcelPolygon(parcel) || [[parcel.latitude, parcel.longitude]]), [parcels]);

  const openWateringForm = () => {
    setWateringError("");
    setWateringSuccess("");
    setWateringOpen(true);
  };

  const saveWatering = async () => {
    setWateringBusy(true);
    setWateringError("");
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    try {
      const response = await fetch(`${API_URL}/api/parcelles/${selectedParcel.id_parcelle}/arrosages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || "Impossible d’enregistrer l’arrosage.");
      setDashboard((current) => current ? { ...current, parcelles: current.parcelles.map((parcel) => parcel.id_parcelle === result.id_parcelle ? { ...parcel, dernier_arrosage: result.date_arrosage, dernier_arrosage_mm: result.quantite_mm, recommandation: { status: "monitor", message: "Arrosage confirmé. Attendez une nouvelle mesure du sol avant de prévoir un autre apport.", besoin_mm: null } } : parcel) } : current);
      setWateringSuccess(`Arrosage de ${value(result.quantite_mm, " mm")} enregistré${result.volume_m3 !== null ? ` · ${value(result.volume_m3, " m³")}` : ""}. Il apparaîtra dans l’historique.`);
      setWateringOpen(false);
    } catch (requestError) {
      setWateringError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message);
    } finally {
      setWateringBusy(false);
    }
  };

  if (loading || dashboardFarmId !== activeFarmId) return <div className="dashboard-message">Chargement des parcelles et des alertes…</div>;
  if (error) return <section className="card dashboard-message" role="alert">{error}</section>;
  if (!selectedParcel) return <section className="card dashboard-message">Aucune parcelle n’est liée à votre compte.</section>;

  return (
    <div className="live-dashboard">
      <header className="dashboard-heading">
        <div><p className="dashboard-kicker">BONJOUR {user?.nom_complet?.toLocaleUpperCase("fr-FR")}</p><h1>{selectedParcel.nom_exploitation}</h1><p>Suivi des parcelles, alertes et interventions.</p></div>
        <label className="parcel-select-label">Parcelle<select value={selectedParcel.id_parcelle} onChange={(event) => setSelectedId(Number(event.target.value))}>{parcels.map((parcel) => <option key={parcel.id_parcelle} value={parcel.id_parcelle}>{parcel.nom_parcelle} — {parcel.nom_culture}</option>)}</select></label>
      </header>

      <section className="live-kpi-grid">
        <article className="live-kpi"><span>Alertes actives</span><strong>{alertsCount}</strong><AlertTriangle size={19} /></article>
        <article className="live-kpi"><span>Humidité du sol moyenne</span><strong>{value(averageSoil, " %")}</strong><Droplets size={19} /><small>{soilValues.length ? `${soilValues.length} parcelle(s) avec une valeur` : "Aucune valeur disponible"}</small></article>
        <article className="live-kpi"><span>Parcelles suivies</span><strong>{parcels.length.toLocaleString("fr-FR", { minimumIntegerDigits: 2 })}</strong><MapPin size={19} /><small>Dans cette exploitation</small></article>
      </section>

      <section className={`dashboard-alert-area ${alerts.length ? "dashboard-alert-active" : ""}`}>
        <AlertTriangle size={19} />
        <div className="dashboard-alert-content"><strong>Alertes de l’exploitation</strong>{alerts.length ? <div className="dashboard-alert-list">{alerts.map((alert) => <button type="button" key={alert.id} className="dashboard-alert-item" onClick={() => setAlertDetail(alert)}><span>{alert.title} · {alert.parcel.nom_parcelle}</span><small>{alert.message}</small><b>Conseils <span aria-hidden="true">→</span></b></button>)}</div> : <p>Aucune alerte active sur les parcelles suivies.</p>}</div>
      </section>

      <section className="live-dashboard-columns map-chart-columns">
        <article className="card live-map-card">
          <div className="live-card-heading"><div><h2>Carte des parcelles</h2><p>{parcels.length} parcelle{parcels.length === 1 ? "" : "s"} · {selectedParcel.nom_parcelle} sélectionnée</p></div><span>{value(parcels.reduce((sum, parcel) => sum + (Number(parcel.surface_ha) || 0), 0))} ha</span></div>
          {parcels.length ? <MapContainer key={activeFarmId} bounds={mapCoordinates} boundsOptions={{ padding: [28, 28] }} scrollWheelZoom className="dashboard-leaflet-map"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />{parcels.map((parcel) => { const polygon = parcelPolygon(parcel); return polygon ? <Polygon key={parcel.id_parcelle} positions={polygon} pathOptions={{ color: parcel.id_parcelle === selectedParcel.id_parcelle ? "#b85d3b" : "#365b6d", fillColor: parcel.id_parcelle === selectedParcel.id_parcelle ? "#d99b70" : "#8ba4ad", fillOpacity: parcel.id_parcelle === selectedParcel.id_parcelle ? 0.4 : 0.24, weight: parcel.id_parcelle === selectedParcel.id_parcelle ? 3 : 2 }}><Tooltip sticky>{parcel.nom_parcelle} — {parcel.nom_culture}</Tooltip></Polygon> : <CircleMarker key={parcel.id_parcelle} center={[parcel.latitude, parcel.longitude]} radius={8} pathOptions={{ color: "#fff", weight: 2, fillColor: "#b85d3b", fillOpacity: 0.95 }}><Tooltip sticky>{parcel.nom_parcelle} — {parcel.nom_culture}</Tooltip></CircleMarker>; })}</MapContainer> : <div className="dashboard-map-no-shape"><MapPin size={22} /><span>Aucune parcelle dans cette exploitation</span></div>}
          <div className="live-coordinate"><MapPin size={15} /> Parcelle active : {selectedParcel.nom_parcelle} · {selectedParcel.latitude.toFixed(5)}, {selectedParcel.longitude.toFixed(5)}</div>
        </article>
        <article className="card humidity-history-card">
          <div className="live-card-heading"><div><h2>Évolution de l’humidité</h2><p>7 derniers jours</p></div><Droplets size={20} /></div>
          <HumidityHistoryChart readings={selectedParcel.historique_humidite_7j || []} threshold={selectedParcel.seuil_reserve_min_pct} />
        </article>
      </section>

      <section className="live-dashboard-columns parcel-recommendation-columns">
        <article className="card parcel-status-card">
          <div className="live-card-heading"><div><h2>État des parcelles</h2><p>Parcelles de l’exploitation</p></div></div>
          <div className="dashboard-parcel-list">{parcels.map((parcel) => {
            const kind = parcel.alerte_stress_hydrique ? "stress" : parcel.alerte_canicule ? "heat" : parcel.humidite_sol_source !== "capteur" ? "unknown" : "normal";
            const stateLabel = kind === "stress" ? "Stress hydrique" : kind === "heat" ? "Forte chaleur" : kind === "unknown" ? "À suivre" : "Normal";
            return <div key={parcel.id_parcelle} className={`dashboard-parcel-row ${parcel.id_parcelle === selectedParcel.id_parcelle ? "selected" : ""}`}><button type="button" className="dashboard-parcel-select" onClick={() => setSelectedId(parcel.id_parcelle)}><span className="dashboard-parcel-name">{parcel.nom_parcelle} — {parcel.nom_culture}</span></button><button type="button" className={`dashboard-parcel-badge ${kind === "stress" || kind === "heat" ? "alert" : kind === "unknown" ? "unknown" : "normal"}`} onClick={() => setAlertDetail({ parcel, kind })} aria-label={`Afficher le détail de l’état ${stateLabel} pour ${parcel.nom_parcelle}`}>{stateLabel}</button><span className="dashboard-parcel-moisture">Humidité : {value(parcel.humidite_sol_pct, " %")}</span></div>;
          })}</div>
        </article>
        <article className="card live-recommendation-card">
          <div className="live-card-heading"><div><h2>Recommandation</h2><p>Basée sur les mesures et prévisions</p></div><Droplets size={20} /></div>
          <div className={`recommendation-state recommendation-${selectedParcel.recommandation.status}`}>
            <strong>{selectedParcel.recommandation.status === "irrigate" ? "Irriguer" : selectedParcel.recommandation.status === "monitor" ? "Surveiller" : selectedParcel.recommandation.status === "ok" ? "Pas d’irrigation" : "Mesure du sol requise"}</strong>
            <p>{selectedParcel.recommandation.message}</p>
            {selectedParcel.recommandation.besoin_mm !== null && <b>{value(selectedParcel.recommandation.besoin_mm, " mm")}</b>}
          </div>
          <dl className="live-rule-details"><div><dt>Humidité du sol</dt><dd>{value(selectedParcel.humidite_sol_pct, " %")}{selectedParcel.humidite_sol_source === "capteur" ? " · mesurée" : " · estimée"}</dd></div><div><dt>Seuil de culture</dt><dd>{value(selectedParcel.seuil_reserve_min_pct, " %")}</dd></div><div><dt>Température</dt><dd>{value(selectedParcel.temperature_c, " °C")}</dd></div><div><dt>Humidité de l’air</dt><dd>{value(selectedParcel.humidite_air_pct, " %")}</dd></div><div><dt>ET₀ du jour</dt><dd>{value(selectedParcel.et0_aujourdhui_mm, " mm")}</dd></div><div><dt>Pluie prévue aujourd’hui</dt><dd>{value(selectedParcel.pluie_7j_mm?.[0], " mm")}</dd></div></dl>
          <div className="recommendation-actions">{selectedParcel.recommandation.status === "irrigate" && <button type="button" className="btn btn-cuivre" onClick={openWateringForm}>Confirmer l’arrosage recommandé</button>}{wateringSuccess && <p role="status" className="watering-success">{wateringSuccess}</p>}</div>
        </article>
      </section>

      {alertDetail && <AlertDetailModal parcel={alertDetail.parcel} kind={alertDetail.kind} message={alertDetail.message} onClose={() => setAlertDetail(null)} />}
      {wateringOpen && <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !wateringBusy) setWateringOpen(false); }}><section className="card watering-modal" role="dialog" aria-modal="true" aria-labelledby="watering-modal-title"><div className="watering-modal-heading"><div><h2 id="watering-modal-title">Confirmer l’arrosage recommandé</h2><p>{selectedParcel.nom_parcelle} · {selectedParcel.nom_culture}</p></div><button type="button" className="icon-btn" aria-label="Fermer" onClick={() => setWateringOpen(false)} disabled={wateringBusy}><span aria-hidden="true">×</span></button></div><p className="watering-modal-intro">L’application a évalué les conditions de cette parcelle et recommande l’apport suivant :</p><div className="watering-recommendation-summary"><strong>{value(selectedParcel.recommandation.besoin_mm, " mm")}</strong><span>Besoin calculé pour cette parcelle</span>{selectedParcel.surface_ha && <span>Soit environ {value(Number(selectedParcel.recommandation.besoin_mm) * Number(selectedParcel.surface_ha) * 10, " m³")} pour {value(selectedParcel.surface_ha, " ha")}</span>}</div><p className="watering-conditions-summary">Calcul fondé sur l’humidité du sol, le seuil de la culture, l’évapotranspiration et la pluie prévue. Température : {value(selectedParcel.temperature_c, " °C")} · Humidité de l’air : {value(selectedParcel.humidite_air_pct, " %")}.</p>{wateringError && <p className="watering-error" role="alert">{wateringError}</p>}<div className="watering-modal-actions"><button type="button" className="btn btn-outline" onClick={() => setWateringOpen(false)} disabled={wateringBusy}>Annuler</button><button type="button" className="btn btn-cuivre" onClick={saveWatering} disabled={wateringBusy}>{wateringBusy ? "Vérification…" : "Oui, confirmer l’arrosage"}</button></div></section></div>}
    </div>
  );
}

export default Dashboard;
