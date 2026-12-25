import { useCallback, useEffect, useMemo, useState } from "react";
import { MapPin, Plus, Sprout, X } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import { CircleMarker, MapContainer, Polygon, TileLayer, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./Parcelles.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function MapDraw({ points, setPoints }) {
  useMapEvents({ click(event) { setPoints((current) => [...current, [event.latlng.lat, event.latlng.lng]]); } });
  return <>{points.map((point, index) => <CircleMarker key={`${index}-${point.join(",")}`} center={point} radius={5} pathOptions={{ color: "#fff", weight: 2, fillColor: "#b85d3b", fillOpacity: 1 }} />)}{points.length >= 3 && <Polygon positions={[...points, points[0]]} pathOptions={{ color: "#b85d3b", fillColor: "#d99b70", fillOpacity: 0.3 }} />}</>;
}

function areaHa(points) {
  if (points.length < 3) return 0;
  const radius = 6378137;
  const lat0 = points.reduce((sum, point) => sum + point[0], 0) / points.length * Math.PI / 180;
  const projected = points.map(([lat, lon]) => [radius * lon * Math.PI / 180 * Math.cos(lat0), radius * lat * Math.PI / 180]);
  return Math.abs(projected.reduce((area, point, index) => {
    const next = projected[(index + 1) % projected.length];
    return area + point[0] * next[1] - next[0] * point[1];
  }, 0) / 2) / 10000;
}

function formatCoordinates(latitude, longitude) {
  return `${Math.abs(latitude).toFixed(4)}° ${latitude >= 0 ? "N" : "S"}, ${Math.abs(longitude).toFixed(4)}° ${longitude >= 0 ? "E" : "W"}`;
}

export default function Parcelles() {
  const { activeFarm, activeFarmId, farmState, cultures, refreshFarms } = useOutletContext();
  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedFarmId, setLoadedFarmId] = useState(null);
  const [error, setError] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editingParcelId, setEditingParcelId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({ nom_parcelle: "", culture: "", type_sol: "limoneux" });
  const [points, setPoints] = useState([]);
  const choices = useMemo(() => {
    const unique = new Map();
    cultures.forEach((item) => unique.set(`${item.nom_culture}|${item.stade_age}`, item));
    return [...unique.values()];
  }, [cultures]);
  const selectedCulture = choices.find((item) => `${item.nom_culture}|${item.stade_age}` === form.culture);
  const surface = areaHa(points);

  const loadParcels = useCallback(async () => {
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    const response = await fetch(`${API_URL}/api/exploitations/${activeFarmId}/parcelles`, { headers: { Authorization: `Bearer ${token}` } });
    const result = await response.json().catch(() => ([]));
    if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : "Impossible de charger les parcelles.");
    return result;
  }, [activeFarmId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(loadParcels).then((result) => { if (active) { setParcels(result); setLoadedFarmId(activeFarmId); setError(""); } }).catch((requestError) => { if (active) { setError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message); setLoadedFarmId(activeFarmId); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeFarmId, loadParcels]);

  const closeForm = () => { setIsAdding(false); setEditingParcelId(null); setFormError(""); setForm({ nom_parcelle: "", culture: "", type_sol: "limoneux" }); setPoints([]); };

  const openCreateForm = () => {
    setEditingParcelId(null);
    setForm({ nom_parcelle: "", culture: "", type_sol: "limoneux" });
    setPoints([]);
    setFormError("");
    setIsAdding(true);
  };

  const openEditForm = (parcel) => {
    setEditingParcelId(parcel.id_parcelle);
    setForm({ nom_parcelle: parcel.nom_parcelle, culture: `${parcel.nom_culture}|${parcel.stade_age}`, type_sol: parcel.type_sol });
    const ring = parcel.polygone_geojson?.coordinates?.[0] || [];
    setPoints(ring.length > 1 ? ring.slice(0, -1).map(([longitude, latitude]) => [latitude, longitude]) : []);
    setFormError("");
    setIsAdding(true);
  };

  const createParcel = async (event) => {
    event.preventDefault();
    if (!selectedCulture || points.length < 3 || surface < 0.01) return;
    const center = points.reduce((result, point) => [result[0] + point[0] / points.length, result[1] + point[1] / points.length], [0, 0]);
    const polygon = { type: "Polygon", coordinates: [[...points.map(([latitude, longitude]) => [longitude, latitude]), [points[0][1], points[0][0]]]] };
    const token = window.localStorage.getItem("access_token") || window.sessionStorage.getItem("access_token");
    setBusy(true);
    setFormError("");
    try {
      const response = await fetch(editingParcelId ? `${API_URL}/api/parcelles/${editingParcelId}` : `${API_URL}/api/exploitations/${activeFarmId}/parcelles`, {
        method: editingParcelId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ nom_parcelle: form.nom_parcelle.trim(), nom_culture: selectedCulture.nom_culture, stade_age: selectedCulture.stade_age, latitude: center[0], longitude: center[1], surface_ha: Number(surface.toFixed(2)), type_sol: form.type_sol, polygone_geojson: polygon }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : "Impossible d’enregistrer la parcelle.");
      setParcels(await loadParcels());
      await refreshFarms();
      closeForm();
    } catch (requestError) {
      setFormError(requestError instanceof TypeError ? "Impossible de joindre le serveur." : requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const totalSurface = parcels.reduce((sum, parcel) => sum + (Number(parcel.surface_ha) || 0), 0);

  return (
    <div className="parcelles-page">
      <header className="parcelles-page-heading">
        <div><h1>Gestion des parcelles</h1><p>{parcels.length} parcelle{parcels.length === 1 ? "" : "s"} enregistrée{parcels.length === 1 ? "" : "s"} · Surface cartographiée : {totalSurface.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ha</p><span className="parcelles-active-farm"><Sprout size={15} /> {activeFarm?.nom_exploitation || "Exploitation"}</span></div>
        <div className="parcelles-heading-actions"><Link className="btn btn-outline" to="/exploitations">Gérer les exploitations ({farmState.exploitations.length})</Link><button className="btn btn-cuivre" type="button" onClick={openCreateForm}><Plus size={17} /> Ajouter une parcelle</button></div>
      </header>
      {error && <section className="card parcelles-error" role="alert">{error}</section>}
      {loading || loadedFarmId !== activeFarmId ? <section className="card parcelles-empty-state">Chargement des parcelles…</section> : parcels.length === 0 ? <section className="card parcelles-empty-state">Cette exploitation n’a pas encore de parcelle. Ajoute sa première parcelle pour la suivre dans le dashboard.</section> : <section className="parcelles-grid">{parcels.map((parcel) => <article key={parcel.id_parcelle} className="card db-parcel-card"><div className="db-parcel-card-accent" /><div className="db-parcel-title-row"><h2>{parcel.nom_parcelle}</h2><span className="db-parcel-status">{parcel.reserve_actuelle_mm === null ? "À suivre" : `Réserve ${parcel.reserve_actuelle_mm} mm`}</span></div><p className="db-parcel-coordinates"><MapPin size={15} /> {formatCoordinates(parcel.latitude, parcel.longitude)}</p><div className="db-parcel-details"><div><span>Culture</span><strong>{parcel.nom_culture}</strong></div><div><span>Stade / âge</span><strong>{parcel.stade_age}</strong></div><div><span>Surface</span><strong>{parcel.surface_ha === null ? "Non délimitée" : `${Number(parcel.surface_ha).toLocaleString("fr-FR")} ha`}</strong></div><div><span>Type de sol</span><strong>{parcel.type_sol}</strong></div><div><span>Dernier arrosage</span><strong>{parcel.dernier_arrosage ? new Date(parcel.dernier_arrosage).toLocaleDateString("fr-FR") : "Aucun enregistré"}</strong></div></div><button className="btn btn-outline db-parcel-edit-button" type="button" onClick={() => openEditForm(parcel)}>Modifier la parcelle</button></article>)}</section>}

      {isAdding && <div className="modal-overlay parcel-create-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}><section className="card parcel-create-modal" role="dialog" aria-modal="true" aria-labelledby="parcel-create-title"><div className="parcel-create-heading"><div><h2 id="parcel-create-title">{editingParcelId ? "Modifier la parcelle" : "Ajouter une parcelle"}</h2><p>{editingParcelId ? `Informations de ${form.nom_parcelle}` : `Nouvelle parcelle dans ${activeFarm?.nom_exploitation}`}</p></div><button type="button" className="icon-btn" aria-label="Fermer" onClick={closeForm}><X size={20} /></button></div>{formError && <p role="alert" className="parcelles-error">{formError}</p>}<form className="parcel-create-form" onSubmit={createParcel}><label className="input-group"><span className="input-label">Nom de la parcelle</span><input className="input-field" required maxLength="100" value={form.nom_parcelle} onChange={(event) => setForm((current) => ({ ...current, nom_parcelle: event.target.value }))} /></label><label className="input-group"><span className="input-label">Culture et stade</span><select className="input-field" required value={form.culture} onChange={(event) => setForm((current) => ({ ...current, culture: event.target.value }))}><option value="">Choisir une culture</option>{choices.map((choice) => <option key={`${choice.nom_culture}-${choice.stade_age}`} value={`${choice.nom_culture}|${choice.stade_age}`}>{choice.nom_culture} — {choice.stade_age}</option>)}</select></label><label className="input-group"><span className="input-label">Type de sol</span><select className="input-field" value={form.type_sol} onChange={(event) => setForm((current) => ({ ...current, type_sol: event.target.value }))}><option value="sableux">Sableux</option><option value="limoneux">Limoneux</option><option value="argileux">Argileux</option></select></label><div className="parcel-map-field"><div><strong>{editingParcelId ? "Modifier le contour et la position" : "Contour de la parcelle"}</strong><span>Clique sur la carte pour placer au moins trois sommets. Efface le contour pour le redessiner.</span></div><MapContainer key={editingParcelId || "new-parcel"} center={editingParcelId ? [parcels.find((parcel) => parcel.id_parcelle === editingParcelId)?.latitude || 33.5731, parcels.find((parcel) => parcel.id_parcelle === editingParcelId)?.longitude || -7.5898] : [33.5731, -7.5898]} zoom={13} scrollWheelZoom className="parcel-picker-map"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MapDraw points={points} setPoints={setPoints} /></MapContainer><div className="parcel-map-footer"><span>{points.length < 3 ? `${points.length}/3 points minimum` : `Surface estimée : ${surface.toFixed(2)} ha · Centre : ${formatCoordinates(points.reduce((sum, point) => sum + point[0] / points.length, 0), points.reduce((sum, point) => sum + point[1] / points.length, 0))}`}</span><button type="button" className="btn btn-outline" onClick={() => setPoints([])} disabled={!points.length}>Effacer le tracé</button></div></div><div className="parcel-create-actions"><button type="button" className="btn btn-outline" onClick={closeForm}>Annuler</button><button type="submit" className="btn btn-cuivre" disabled={busy || !selectedCulture || points.length < 3 || surface < 0.01}>{busy ? "Enregistrement…" : editingParcelId ? "Enregistrer les modifications" : "Enregistrer la parcelle"}</button></div></form></section></div>}
    </div>
  );
}
