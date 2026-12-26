import { useEffect, useMemo, useState } from "react";
import { Cloud, CloudLightning, CloudRain, CloudSun, Droplets, MapPin, Sun, Wind } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import "./Meteo.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function weatherDescription(code) {
  if (code === 0) return "Ensoleillé";
  if ([1, 2].includes(code)) return "Éclaircies";
  if (code === 3) return "Nuageux";
  if ([45, 48].includes(code)) return "Brouillard";
  if ([51, 53, 55, 56, 57].includes(code)) return "Bruine";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Pluie";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Neige";
  if ([95, 96, 99].includes(code)) return "Orage";
  return "Conditions météo";
}

function WeatherIcon({ code, size = 42 }) {
  if ([0].includes(code)) return <Sun size={size} strokeWidth={1.5} />;
  if ([1, 2].includes(code)) return <CloudSun size={size} strokeWidth={1.5} />;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return <CloudRain size={size} strokeWidth={1.5} />;
  if ([95, 96, 99].includes(code)) return <CloudLightning size={size} strokeWidth={1.5} />;
  if ([3, 45, 48, 71, 73, 75, 77, 85, 86].includes(code)) return <Cloud size={size} strokeWidth={1.5} />;
  return <Sun size={size} strokeWidth={1.5} />;
}

function formatValue(value, suffix = "") {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}${suffix}`;
}

function compassDirection(degrees) {
  if (degrees === null || degrees === undefined) return "Direction indisponible";
  return ["Nord", "Nord-Est", "Est", "Sud-Est", "Sud", "Sud-Ouest", "Ouest", "Nord-Ouest"][Math.round(Number(degrees) / 45) % 8];
}

function shortDate(date, index) {
  if (index === 0) return "Aujourd’hui";
  return new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
}

export default function Meteo() {
  const { activeFarmId } = useOutletContext();
  const [parcels, setParcels] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loadedFarmId, setLoadedFarmId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    fetch(`${API_URL}/api/dashboard?exploitation_id=${activeFarmId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.detail || "Impossible de charger la météo.");
        return result;
      })
      .then((result) => {
        if (!active) return;
        setParcels(result.parcelles || []);
        setSelectedId((current) => result.parcelles?.some((parcel) => parcel.id_parcelle === current) ? current : result.parcelles?.[0]?.id_parcelle ?? null);
        setLoadedFarmId(activeFarmId);
        setError("");
      })
      .catch((requestError) => { if (active) { setError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message); setLoadedFarmId(activeFarmId); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeFarmId]);

  const selectedParcel = useMemo(() => parcels.find((parcel) => parcel.id_parcelle === selectedId) || parcels[0], [parcels, selectedId]);
  const dailyForecast = selectedParcel?.dates_7j?.map((date, index) => ({
    date,
    index,
    weatherCode: selectedParcel.weather_codes_7j?.[index],
    tempMax: selectedParcel.temperature_max_7j_c?.[index],
    tempMin: selectedParcel.temperature_min_7j_c?.[index],
    rain: selectedParcel.pluie_7j_mm?.[index],
    rainProbability: selectedParcel.pluie_probabilite_7j_pct?.[index],
    soil: selectedParcel.humidite_sol_prevue_7j?.[index]?.humidite_sol_pct,
  })) || [];

  if (loading || loadedFarmId !== activeFarmId) return <div className="weather-state">Chargement des prévisions météo…</div>;
  if (error) return <section className="card weather-state" role="alert">{error}</section>;
  if (!selectedParcel) return <section className="card weather-state">Cette exploitation n’a pas encore de parcelle avec des coordonnées météo.</section>;

  const et0 = selectedParcel.et0_aujourdhui_mm;
  const et0Level = et0 === null || et0 === undefined ? "Donnée indisponible" : et0 >= 5 ? "Demande évaporative élevée" : et0 >= 3 ? "Demande évaporative modérée" : "Demande évaporative faible";

  return (
    <div className="weather-page">
      <header className="weather-page-heading">
        <div><h1>Météo agricole</h1><p>Données Open-Meteo · {selectedParcel.latitude.toFixed(4)}° {selectedParcel.latitude >= 0 ? "N" : "S"}, {Math.abs(selectedParcel.longitude).toFixed(4)}° {selectedParcel.longitude >= 0 ? "E" : "W"}</p></div>
        <label className="weather-parcel-select"><MapPin size={18} /><span>Parcelle :</span><select aria-label="Choisir une parcelle" value={selectedParcel.id_parcelle} onChange={(event) => setSelectedId(Number(event.target.value))}>{parcels.map((parcel) => <option key={parcel.id_parcelle} value={parcel.id_parcelle}>{parcel.nom_parcelle} — {parcel.nom_culture}</option>)}</select></label>
      </header>

      {!selectedParcel.meteo_disponible ? <section className="card weather-unavailable"><Cloud size={26} /><div><strong>Météo momentanément indisponible</strong><p>Les prévisions Open-Meteo n’ont pas pu être chargées. Réessaie dans quelques instants.</p></div></section> : <>
        <section className="weather-current-grid">
          <article className="card weather-current-card"><h2>Conditions actuelles</h2><div className="weather-current-value"><WeatherIcon code={selectedParcel.weather_code} size={40} /><strong>{formatValue(selectedParcel.temperature_c, " °C")}</strong></div><p>{weatherDescription(selectedParcel.weather_code)}{selectedParcel.temperature_ressentie_c !== null && selectedParcel.temperature_ressentie_c !== undefined ? ` · Ressenti ${formatValue(selectedParcel.temperature_ressentie_c, " °C")}` : ""}</p></article>
          <article className="card weather-current-card"><h2>Évapotranspiration (ET₀)</h2><div className="weather-current-value weather-copper"><Sun size={40} strokeWidth={1.5} /><strong>{formatValue(et0, " mm/j")}</strong></div><p>{et0Level}</p></article>
          <article className="card weather-current-card"><h2>Précipitations (24 h)</h2><div className="weather-current-value weather-blue"><Droplets size={40} strokeWidth={1.5} /><strong>{formatValue(selectedParcel.pluie_7j_mm?.[0], " mm")}</strong></div><p>Risque de pluie : {formatValue(selectedParcel.pluie_probabilite_7j_pct?.[0], "%")}</p></article>
          <article className="card weather-current-card"><h2>Vent & humidité de l’air</h2><div className="weather-current-value"><Wind size={40} strokeWidth={1.5} /><strong>{formatValue(selectedParcel.vent_vitesse_kmh, " km/h")}</strong></div><p>Humidité : {formatValue(selectedParcel.humidite_air_pct, "%")} · {compassDirection(selectedParcel.vent_direction_deg)}</p></article>
        </section>

        <section className="card weather-forecast-card">
          <header className="weather-forecast-heading"><div><h2>Prévisions sur 7 jours — {selectedParcel.nom_parcelle}</h2><p>Températures · pluie · humidité du sol modélisée</p></div></header>
          <div className="weather-days-grid">{dailyForecast.map((day) => <article className="weather-day" key={day.date}><span className="weather-day-name">{shortDate(day.date, day.index)}</span><WeatherIcon code={day.weatherCode} size={42} /><span className="weather-day-description">{weatherDescription(day.weatherCode)}</span><strong className="weather-day-temperatures">{formatValue(day.tempMax, "°")} / {formatValue(day.tempMin, "°")}</strong><span className="weather-day-rain"><CloudRain size={15} /> {formatValue(day.rain, " mm")}</span><span className="weather-day-probability">Risque {formatValue(day.rainProbability, "%")}</span><span className="weather-soil-chip">Sol estimé : {formatValue(day.soil, "%")}</span></article>)}</div>
          <p className="weather-note">L’humidité du sol sur 7 jours est une estimation issue du modèle météo, pas une mesure de capteur.</p>
        </section>
        <a className="weather-attribution-link" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Source des prévisions : Open-Meteo</a>
      </>}
    </div>
  );
}
