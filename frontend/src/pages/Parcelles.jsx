import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { INITIAL_PARCELS } from "../data/mockData";
import "./Parcelles.css";

const CROP_OPTIONS = [
  "Blé tendre",
  "Maïs",
  "Vigne",
  "Tomates",
  "Oliviers",
  "Agrumes",
  "Orge",
];

const SOIL_OPTIONS = [
  "Argilo-limoneux",
  "Limoneux",
  "Argileux",
  "Sableux",
  "Calcaire",
];

export default function Parcelles() {
  const [parcels, setParcels] = useState(INITIAL_PARCELS);
  const [activeFilter, setActiveFilter] = useState("all");

  // Modale Délimiter sur la carte
  const [parcelToDelimit, setParcelToDelimit] = useState(null);
  const [simulatedSurfaceHa, setSimulatedSurfaceHa] = useState(null);

  // Modale Ajouter / Modifier une parcelle
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingParcelId, setEditingParcelId] = useState(null);
  const [formName, setFormName] = useState("");
  const [formCrop, setFormCrop] = useState("Blé tendre");
  const [formSoilType, setFormSoilType] = useState("Argilo-limoneux");
  const [formLatitude, setFormLatitude] = useState("33.5731");
  const [formLongitude, setFormLongitude] = useState("-7.5898");

  const alertCount = parcels.filter(
    (parcel) => parcel.status === "stress" || parcel.status === "heatwave"
  ).length;

  const undelimitedCount = parcels.filter(
    (parcel) => !parcel.surfaceHa || parcel.surfaceHa <= 0
  ).length;

  const filteredParcels = parcels.filter((parcel) => {
    if (activeFilter === "alerts") {
      return parcel.status === "stress" || parcel.status === "heatwave";
    }
    if (activeFilter === "undelimited") {
      return !parcel.surfaceHa || parcel.surfaceHa <= 0;
    }
    return true;
  });

  // Ouvrir la modale de délimitation carte
  const openDelimitModal = (parcel) => {
    setParcelToDelimit(parcel);
    setSimulatedSurfaceHa(
      parcel.surfaceHa && parcel.surfaceHa > 0 ? parcel.surfaceHa : null
    );
  };

  // Simulation d'un tracé polygone en attendant le branchement Leaflet
  const handleSimulatePolygonDraw = () => {
    if (simulatedSurfaceHa) {
      setSimulatedSurfaceHa(null);
      return;
    }
    const generatedSurface = Number((3.4 + Math.random() * 5.2).toFixed(1));
    setSimulatedSurfaceHa(generatedSurface);
  };

  const handleSaveDelimitation = () => {
    if (!parcelToDelimit || !simulatedSurfaceHa) return;

    setParcels((prev) =>
      prev.map((parcel) => {
        if (parcel.id !== parcelToDelimit.id) return parcel;
        const calculatedVolumeM3 = Math.round(
          (parcel.waterNeedMm || 0) * simulatedSurfaceHa * 10
        );
        return {
          ...parcel,
          surfaceHa: simulatedSurfaceHa,
          waterNeedM3: calculatedVolumeM3,
        };
      })
    );
    setParcelToDelimit(null);
    setSimulatedSurfaceHa(null);
  };

  // Ouvrir modale Création
  const openCreateModal = () => {
    setEditingParcelId(null);
    setFormName("");
    setFormCrop("Blé tendre");
    setFormSoilType("Argilo-limoneux");
    setFormLatitude("33.5731");
    setFormLongitude("-7.5898");
    setIsFormModalOpen(true);
  };

  // Ouvrir modale Édition
  const openEditModal = (parcel) => {
    setEditingParcelId(parcel.id);
    setFormName(parcel.name);
    setFormCrop(parcel.crop || "Blé tendre");
    setFormSoilType(parcel.soilType || "Argilo-limoneux");
    setFormLatitude("33.5731");
    setFormLongitude("-7.5898");
    setIsFormModalOpen(true);
  };

  const handleSubmitParcelForm = (e) => {
    e.preventDefault();
    const trimmedName = formName.trim();
    if (!trimmedName) return;

    const formattedCoords = `${formLatitude}° N, ${Math.abs(
      Number(formLongitude)
    )}° W`;

    if (editingParcelId) {
      setParcels((prev) =>
        prev.map((parcel) =>
          parcel.id === editingParcelId
            ? {
                ...parcel,
                name: trimmedName,
                crop: formCrop,
                shortCrop: formCrop,
                soilType: formSoilType,
                coordinates: formattedCoords,
              }
            : parcel
        )
      );
    } else {
      const newParcel = {
        id: Date.now(),
        name: trimmedName,
        crop: formCrop,
        shortCrop: formCrop,
        soilType: formSoilType,
        surfaceHa: null,
        soilMoisturePct: 48,
        status: "normal",
        statusLabel: "Normal",
        waterNeedMm: 12,
        waterNeedM3: null,
        lastWatering: "Aucun enregistré",
        coordinates: formattedCoords,
      };
      setParcels((prev) => [...prev, newParcel]);
    }

    setIsFormModalOpen(false);
  };

  const handleDeleteParcel = (parcelId) => {
    setParcels((prev) => prev.filter((parcel) => parcel.id !== parcelId));
  };

  return (
    <div className="parcelles-page">
      {/* Barre supérieure : filtres + bouton ajouter */}
      <div className="parcelles-toolbar">
        <div className="parcelles-filters">
          <button
            type="button"
            className={`filter-pill ${activeFilter === "all" ? "active" : ""}`}
            onClick={() => setActiveFilter("all")}
          >
            <span>Toutes</span>
            <span className="filter-count">{parcels.length}</span>
          </button>

          <button
            type="button"
            className={`filter-pill ${
              activeFilter === "alerts" ? "active" : ""
            }`}
            onClick={() => setActiveFilter("alerts")}
          >
            <span>En alerte</span>
            <span className="filter-count">{alertCount}</span>
          </button>

          <button
            type="button"
            className={`filter-pill ${
              activeFilter === "undelimited" ? "active" : ""
            }`}
            onClick={() => setActiveFilter("undelimited")}
          >
            <span>À délimiter</span>
            <span className="filter-count">{undelimitedCount}</span>
          </button>
        </div>

        <button
          type="button"
          className="btn btn-espresso"
          onClick={openCreateModal}
        >
          <Plus size={16} />
          <span>Ajouter une parcelle</span>
        </button>
      </div>

      {/* Grille des parcelles */}
      {filteredParcels.length === 0 ? (
        <div className="card parcelles-empty-state">
          Aucune parcelle ne correspond à ce filtre.
        </div>
      ) : (
        <section className="parcelles-grid">
          {filteredParcels.map((parcel) => {
            const isDelimited = Boolean(parcel.surfaceHa && parcel.surfaceHa > 0);
            const computedM3 = isDelimited
              ? parcel.waterNeedM3 ??
                Math.round((parcel.waterNeedMm || 0) * parcel.surfaceHa * 10)
              : null;

            return (
              <article key={parcel.id} className="card parcel-card">
                <div>
                  <div className="parcel-card-header">
                    <div>
                      <h2 className="parcel-card-title">{parcel.name}</h2>
                      <p className="parcel-card-subtitle">
                        {parcel.crop} • Sol {parcel.soilType || "Argilo-limoneux"}
                      </p>
                    </div>

                    {parcel.status === "normal" ? (
                      <span className="badge badge-normal">
                        {parcel.statusLabel}
                      </span>
                    ) : (
                      <span className="badge badge-alert">
                        {parcel.statusLabel}
                      </span>
                    )}
                  </div>

                  {/* Bandeau incitatif si non délimitée sur la carte */}
                  {!isDelimited && (
                    <div
                      className="parcel-undelimited-banner"
                      style={{ marginTop: "14px" }}
                    >
                      <div className="parcel-undelimited-text">
                        <AlertTriangle
                          size={16}
                          className="parcel-undelimited-icon"
                        />
                        <span>
                          Délimiter sur la carte pour calculer le volume (m³)
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Métriques clés */}
                <div className="parcel-metrics-grid">
                  <div className="parcel-metric-item">
                    <span className="parcel-metric-label">Surface</span>
                    <span className="parcel-metric-value">
                      {isDelimited ? `${parcel.surfaceHa} ha` : "Non définie"}
                    </span>
                    <span className="parcel-metric-sub">
                      {isDelimited ? "Tracé validé" : "Via carte"}
                    </span>
                  </div>

                  <div className="parcel-metric-item">
                    <span className="parcel-metric-label">Humidité sol</span>
                    <span className="parcel-metric-value">
                      {parcel.soilMoisturePct}%
                    </span>
                    <div className="parcel-moisture-bar">
                      <div
                        className="parcel-moisture-fill"
                        style={{ width: `${parcel.soilMoisturePct}%` }}
                      />
                    </div>
                  </div>

                  <div className="parcel-metric-item">
                    <span className="parcel-metric-label">Besoin (FAO-56)</span>
                    <span className="parcel-metric-value">
                      {parcel.waterNeedMm > 0 ? `${parcel.waterNeedMm} mm` : "0 mm"}
                    </span>
                    <span className="parcel-metric-sub">
                      {computedM3 !== null
                        ? `${computedM3.toLocaleString("fr-FR")} m³`
                        : "— m³"}
                    </span>
                  </div>
                </div>

                {/* Coordonnées & dernier arrosage */}
                <div className="parcel-meta-row">
                  <span className="parcel-meta-item mono">
                    <MapPin size={14} />
                    <span>{parcel.coordinates}</span>
                  </span>
                  <span className="parcel-meta-item">
                    <Droplets size={14} />
                    <span>Dernier arrosage : {parcel.lastWatering}</span>
                  </span>
                </div>

                {/* Actions */}
                <div className="parcel-card-footer">
                  <div className="parcel-card-actions-left">
                    <button
                      type="button"
                      className={`btn ${
                        isDelimited ? "btn-outline" : "btn-cuivre"
                      }`}
                      onClick={() => openDelimitModal(parcel)}
                    >
                      <Maximize2 size={14} />
                      <span>
                        {isDelimited
                          ? "Modifier le tracé"
                          : "Délimiter sur la carte"}
                      </span>
                    </button>
                  </div>

                  <div className="parcel-icon-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Modifier les informations"
                      onClick={() => openEditModal(parcel)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      title="Supprimer la parcelle"
                      onClick={() => handleDeleteParcel(parcel.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* MODALE 1 : Délimiter la parcelle sur la carte (zone vierge Leaflet) */}
      {parcelToDelimit && (
        <div
          className="modal-overlay"
          onClick={() => setParcelToDelimit(null)}
        >
          <div
            className="modal-card modal-card-wide"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setParcelToDelimit(null)}
              aria-label="Fermer"
            >
              <X size={20} />
            </button>

            <div className="alert-modal-top">
              <span className="badge badge-water">
                <MapPin size={13} />
                <span>Délimitation cartographique</span>
              </span>
              <span className="alert-modal-parcel">
                {parcelToDelimit.name} • {parcelToDelimit.crop}
              </span>
            </div>

            <h2 className="alert-modal-title" style={{ fontSize: "23px" }}>
              Délimiter la parcelle sur la carte
            </h2>

            <p className="alert-modal-desc" style={{ marginBottom: "16px" }}>
              Tracez les contours exacts de votre terrain pour calculer
              automatiquement sa surface réelle et convertir les besoins en eau
              (mm) en volume d’irrigation (m³).
            </p>

            {/* Emplacement réservé pour la carte interactive Leaflet */}
            <div
              className={`parcel-map-slot ${
                simulatedSurfaceHa ? "is-drawn" : ""
              }`}
              onClick={handleSimulatePolygonDraw}
              title="Cliquer pour simuler un tracé polygone"
            >
              <div className="parcel-map-slot-coords">
                {parcelToDelimit.coordinates}
              </div>

              {simulatedSurfaceHa ? (
                <>
                  <CheckCircle2 size={24} color="var(--petrole)" />
                  <span className="parcel-map-slot-text">
                    Tracé actif — surface calculée : {simulatedSurfaceHa} ha
                  </span>
                  <span className="parcel-map-slot-hint">
                    (Zone réservée Leaflet • Cliquer pour réinitialiser la
                    simulation)
                  </span>
                </>
              ) : (
                <>
                  <span className="parcel-map-slot-text">
                    Zone carte interactive — outil de tracé polygone
                  </span>
                  <span className="parcel-map-slot-hint">
                    Cliquer dans cette zone pour simuler un tracé
                  </span>
                </>
              )}
            </div>

            {/* Aperçu du calcul automatique ha -> m³ */}
            <div className="parcel-calc-preview">
              <div>
                <div className="parcel-metric-label">Surface calculée</div>
                <div className="parcel-metric-value">
                  {simulatedSurfaceHa ? `${simulatedSurfaceHa} ha` : "— ha"}
                </div>
              </div>
              <div>
                <div className="parcel-metric-label">
                  Volume d’irrigation ({parcelToDelimit.waterNeedMm || 0} mm)
                </div>
                <div className="parcel-metric-value">
                  {simulatedSurfaceHa
                    ? `${Math.round(
                        (parcelToDelimit.waterNeedMm || 0) *
                          simulatedSurfaceHa *
                          10
                      ).toLocaleString("fr-FR")} m³`
                    : "— m³"}
                </div>
              </div>
            </div>

            <div className="alert-modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setParcelToDelimit(null)}
              >
                Annuler
              </button>
              <button
                type="button"
                className="btn btn-espresso"
                disabled={!simulatedSurfaceHa}
                style={{ opacity: simulatedSurfaceHa ? 1 : 0.5 }}
                onClick={handleSaveDelimitation}
              >
                Enregistrer le tracé
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE 2 : Ajouter ou modifier une parcelle */}
      {isFormModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsFormModalOpen(false)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setIsFormModalOpen(false)}
              aria-label="Fermer"
            >
              <X size={20} />
            </button>

            <h2 className="alert-modal-title" style={{ fontSize: "22px" }}>
              {editingParcelId
                ? "Modifier la parcelle"
                : "Ajouter une parcelle"}
            </h2>

            <form className="auth-form" onSubmit={handleSubmitParcelForm}>
              <div className="input-group">
                <label className="input-label">Nom de la parcelle</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Ex. Champ C — Nord"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  required
                />
              </div>

              <div className="parcel-form-row">
                <div className="input-group">
                  <label className="input-label">Culture</label>
                  <select
                    className="input-field"
                    value={formCrop}
                    onChange={(e) => setFormCrop(e.target.value)}
                  >
                    {CROP_OPTIONS.map((crop) => (
                      <option key={crop} value={crop}>
                        {crop}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="input-group">
                  <label className="input-label">Type de sol</label>
                  <select
                    className="input-field"
                    value={formSoilType}
                    onChange={(e) => setFormSoilType(e.target.value)}
                  >
                    {SOIL_OPTIONS.map((soil) => (
                      <option key={soil} value={soil}>
                        {soil}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="parcel-form-row">
                <div className="input-group">
                  <label className="input-label">Latitude (centre)</label>
                  <input
                    type="text"
                    className="input-field mono"
                    value={formLatitude}
                    onChange={(e) => setFormLatitude(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label className="input-label">Longitude (centre)</label>
                  <input
                    type="text"
                    className="input-field mono"
                    value={formLongitude}
                    onChange={(e) => setFormLongitude(e.target.value)}
                    required
                  />
                </div>
              </div>

              {!editingParcelId && (
                <div className="parcel-form-note">
                  La surface exacte (ha) sera calculée automatiquement dès que
                  vous tracerez les contours de la parcelle sur la carte.
                </div>
              )}

              <div className="alert-modal-footer" style={{ marginTop: "6px" }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setIsFormModalOpen(false)}
                >
                  Annuler
                </button>
                <button type="submit" className="btn btn-espresso">
                  {editingParcelId ? "Enregistrer" : "Créer la parcelle"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}