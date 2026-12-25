import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CloudRain, Droplets, MapPin, Sun, Thermometer, Wind } from "lucide-react";
import { CircleMarker, MapContainer, Polygon, TileLayer, Tooltip } from "react-leaflet";
import { useOutletContext } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import "./Dashboard.css";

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
  const alertsCount = parcels.reduce((count, parcel) => count + Number(parcel.alerte_stress_hydrique) + Number(parcel.alerte_canicule), 0);
  const soilValues = parcels.map((parcel) => parcel.humidite_sol_pct).filter((humidity) => humidity !== null && humidity !== undefined);
  const averageSoil = soilValues.length ? Math.round(soilValues.reduce((total, humidity) => total + humidity, 0) / soilValues.length) : null;
  const mapCoordinates = useMemo(() => parcels.flatMap((parcel) => parcelPolygon(parcel) || [[parcel.latitude, parcel.longitude]]), [parcels]);

  if (loading || dashboardFarmId !== activeFarmId) return <div className="dashboard-message">Chargement des parcelles et des données météo…</div>;
  if (error) return <section className="card dashboard-message" role="alert">{error}</section>;
  if (!selectedParcel) return <section className="card dashboard-message">Aucune parcelle n’est liée à votre compte.</section>;

  return (
    <div className="live-dashboard">
      <header className="dashboard-heading">
        <div><p className="dashboard-kicker">BONJOUR {user?.nom_complet?.toLocaleUpperCase("fr-FR")}</p><h1>{selectedParcel.nom_exploitation}</h1><p>Suivi de vos parcelles et des conditions météo locales.</p></div>
        <label className="parcel-select-label">Parcelle<select value={selectedParcel.id_parcelle} onChange={(event) => setSelectedId(Number(event.target.value))}>{parcels.map((parcel) => <option key={parcel.id_parcelle} value={parcel.id_parcelle}>{parcel.nom_parcelle} — {parcel.nom_culture}</option>)}</select></label>
      </header>

      <section className="live-kpi-grid">
        <article className="live-kpi"><span>Alertes actives</span><strong>{alertsCount}</strong><AlertTriangle size={19} /></article>
        <article className="live-kpi"><span>Humidité du sol moyenne</span><strong>{value(averageSoil, " %")}</strong><Droplets size={19} /><small>{soilValues.length ? `${soilValues.length} parcelle(s) avec une valeur` : "Aucune valeur disponible"}</small></article>
        <article className="live-kpi"><span>Prochaine pluie</span><strong>{value(selectedParcel.pluie_3j_mm?.[0], " mm")}</strong><CloudRain size={19} /><small>Prévision Open-Meteo · aujourd’hui</small></article>
      </section>

      <section className={`dashboard-alert-area ${selectedParcel.alerte_stress_hydrique || selectedParcel.alerte_canicule ? "dashboard-alert-active" : ""}`}>
        <AlertTriangle size={19} />
        <div><strong>Alertes — {selectedParcel.nom_parcelle}</strong><p>{selectedParcel.alerte_stress_hydrique || selectedParcel.alerte_canicule ? [selectedParcel.alerte_stress_hydrique && "Humidité du sol sous le seuil de la culture", selectedParcel.alerte_canicule && "Température au-dessus du seuil de forte chaleur"].filter(Boolean).join(" · ") : "Aucune alerte active pour cette parcelle."}</p></div>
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
            const isAlert = parcel.alerte_stress_hydrique || parcel.alerte_canicule;
            return <button type="button" key={parcel.id_parcelle} className={`dashboard-parcel-row ${parcel.id_parcelle === selectedParcel.id_parcelle ? "selected" : ""}`} onClick={() => setSelectedId(parcel.id_parcelle)}><span className="dashboard-parcel-name">{parcel.nom_parcelle} — {parcel.nom_culture}</span><span className={`dashboard-parcel-badge ${isAlert ? "alert" : "normal"}`}>{parcel.alerte_stress_hydrique ? "Stress hydrique" : parcel.alerte_canicule ? "Forte chaleur" : "Normal"}</span><span className="dashboard-parcel-moisture">Humidité : {value(parcel.humidite_sol_pct, " %")}</span></button>;
          })}</div>
        </article>
        <article className="card live-recommendation-card">
          <div className="live-card-heading"><div><h2>Recommandation</h2><p>Basée sur les mesures et prévisions</p></div><Droplets size={20} /></div>
          <div className={`recommendation-state recommendation-${selectedParcel.recommandation.status}`}>
            <strong>{selectedParcel.recommandation.status === "irrigate" ? "Irriguer" : selectedParcel.recommandation.status === "monitor" ? "Surveiller" : selectedParcel.recommandation.status === "ok" ? "Pas d’irrigation" : "Mesure du sol requise"}</strong>
            <p>{selectedParcel.recommandation.message}</p>
            {selectedParcel.recommandation.besoin_mm !== null && <b>{value(selectedParcel.recommandation.besoin_mm, " mm")}</b>}
          </div>
          <dl className="live-rule-details"><div><dt>Seuil de culture</dt><dd>{value(selectedParcel.seuil_reserve_min_pct, " %")}</dd></div><div><dt>Humidité disponible</dt><dd>{value(selectedParcel.humidite_sol_pct, " %")}</dd></div><div><dt>ET₀ du jour</dt><dd>{value(selectedParcel.et0_aujourdhui_mm, " mm")}</dd></div></dl>
        </article>
      </section>

      <section className="live-dashboard-columns live-lower-columns">
        <article className="card live-weather-card">
          <div className="live-card-heading"><div><h2>Météo locale</h2><p>Prévisions au point de la parcelle</p></div><Sun size={20} /></div>
          {!selectedParcel.meteo_disponible ? <p className="live-empty">Le service météo est momentanément indisponible.</p> : <><div className="weather-summary"><div><Thermometer size={18} /><span>Température</span><b>{value(selectedParcel.temperature_c, " °C")}</b></div><div><Droplets size={18} /><span>Humidité de l’air</span><b>{value(selectedParcel.humidite_air_pct, " %")}</b></div><div><CloudRain size={18} /><span>Pluie actuelle</span><b>{value(selectedParcel.precipitation_mm, " mm")}</b></div><div><Wind size={18} /><span>Seuil chaleur</span><b>{value(selectedParcel.seuil_temp_canicule, " °C")}</b></div></div><div className="forecast-list">{selectedParcel.dates_3j.map((day, index) => <div key={day}><span>{index === 0 ? "Aujourd’hui" : new Date(`${day}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long" })}</span><span>Max {value(selectedParcel.temperature_max_3j_c[index], " °C")}</span><span><CloudRain size={14} /> {value(selectedParcel.pluie_3j_mm[index], " mm")}</span><span>Prob. {value(selectedParcel.pluie_probabilite_3j_pct[index], " %")}</span></div>)}</div></>}
          <a className="weather-attribution" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Données météo : Open-Meteo</a>
        </article>

        <article className="card live-observation-card">
          <div className="live-card-heading"><div><h2>Dernière observation</h2><p>Mesures enregistrées en base de données</p></div></div>
          {selectedParcel.date_mesure ? <><p className="observation-date">Mise à jour le {new Date(`${selectedParcel.date_mesure}T12:00:00`).toLocaleDateString("fr-FR")}</p><dl className="live-rule-details"><div><dt>Température max mesurée</dt><dd>{value(selectedParcel.temperature_mesuree_max_c, " °C")}</dd></div><div><dt>Dernier arrosage</dt><dd>{selectedParcel.dernier_arrosage ? new Date(selectedParcel.dernier_arrosage).toLocaleDateString("fr-FR") : "Aucun enregistré"}</dd></div><div><dt>Quantité arrosée</dt><dd>{value(selectedParcel.dernier_arrosage_mm, " mm")}</dd></div></dl></> : <p className="live-empty">Aucune mesure capteur n’est encore enregistrée pour cette parcelle. Les valeurs météo ci-dessus proviennent d’Open-Meteo.</p>}
        </article>
      </section>
      <p className="dashboard-updated-note">La météo est récupérée à l’ouverture du tableau de bord. Les valeurs Open-Meteo et les mesures capteur sont affichées séparément.</p>
    </div>
  );
}

export default Dashboard;
