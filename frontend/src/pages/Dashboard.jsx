import { useState } from "react";
import { AlertCircle, CheckCircle2, Droplets, X } from "lucide-react";
import { INITIAL_PARCELS } from "../data/mockData";
import "./Dashboard.css";

export default function Dashboard() {
  const [parcels, setParcels] = useState(INITIAL_PARCELS);
  const [selectedParcelId, setSelectedParcelId] = useState(1);

  // Modales
  const [heatwaveModalParcel, setHeatwaveModalParcel] = useState(null);
  const [wateringModalParcel, setWateringModalParcel] = useState(null);
  const [wateringDoseMm, setWateringDoseMm] = useState("18");
  const [wateringTime, setWateringTime] = useState("06:30");

  const selectedParcel =
    parcels.find((parcel) => parcel.id === selectedParcelId) || parcels[0];

  const activeAlertsCount = parcels.filter(
    (parcel) => parcel.status === "stress" || parcel.status === "heatwave"
  ).length;

  const averageMoisture = Math.round(
    parcels.reduce((sum, parcel) => sum + parcel.soilMoisturePct, 0) /
      parcels.length
  );

  const urgentParcel = parcels.find((parcel) => parcel.status === "stress");

  const openWateringModal = (parcel) => {
    setWateringModalParcel(parcel);
    setWateringDoseMm(String(parcel.waterNeedMm || 15));
    setWateringTime("06:30");
  };

  const handleConfirmWatering = (e) => {
    e.preventDefault();
    if (!wateringModalParcel) return;

    setParcels((prev) =>
      prev.map((parcel) =>
        parcel.id === wateringModalParcel.id
          ? {
              ...parcel,
              status: "normal",
              statusLabel: "Normal",
              waterNeedMm: 0,
              waterNeedM3: 0,
              soilMoisturePct: Math.min(parcel.soilMoisturePct + 24, 65),
              lastWatering: "Aujourd'hui",
            }
          : parcel
      )
    );
    setWateringModalParcel(null);
  };

  const handleAcknowledgeHeatwave = () => {
    if (!heatwaveModalParcel) return;

    setParcels((prev) =>
      prev.map((parcel) =>
        parcel.id === heatwaveModalParcel.id
          ? {
              ...parcel,
              status: "acknowledged",
              statusLabel: "Canicule acquittée",
            }
          : parcel
      )
    );
    setHeatwaveModalParcel(null);
  };

  const isSunPeakHour = (() => {
    const hour = Number(wateringTime.split(":")[0]);
    return hour >= 11 && hour < 17;
  })();

  return (
    <div className="dashboard-grid">
      {/* Ligne 1 : 3 KPI */}
      <section className="kpi-row">
        <article className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Parcelles en alerte</span>
            <span className="kpi-alert-icon">
              <AlertCircle size={20} strokeWidth={1.8} />
            </span>
          </div>
          <div className="kpi-value">
            {String(activeAlertsCount).padStart(2, "0")}
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Humidité sol moyenne</span>
          </div>
          <div className="kpi-value">{averageMoisture}%</div>
          <div className="kpi-progress-track">
            <div
              className="kpi-progress-fill"
              style={{ width: `${averageMoisture}%` }}
            />
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-label">Prochaine pluie</span>
          </div>
          <div className="kpi-value-text">Aucune (72h)</div>
        </article>
      </section>

      {/* Ligne 2 : Carte des parcelles + Évolution de l'humidité */}
      <section className="dashboard-middle-row">
        <div className="dashboard-map-card">
          {/* Emplacement réservé pour la carte interactive (Leaflet) */}
          <div className="map-empty-slot">
            <span>Carte interactive des parcelles</span>
          </div>

          <div className="dashboard-map-coords">{selectedParcel.coordinates}</div>
          <div className="dashboard-map-legend">
            {selectedParcel.name} — {selectedParcel.crop} • Sol{" "}
            {selectedParcel.soilMoisturePct}%
          </div>
        </div>

        <article className="card humidity-chart-card">
          <h2 className="section-card-title">Évolution de l’humidité</h2>
          <div className="mini-chart-wrap">
            <svg
              className="mini-chart-svg"
              viewBox="0 0 320 180"
              preserveAspectRatio="none"
            >
              {/* Lignes de grille horizontales */}
              {[25, 62, 99, 136, 168].map((y) => (
                <line
                  key={y}
                  x1="6"
                  y1={y}
                  x2="314"
                  y2={y}
                  stroke="#EAE5DD"
                  strokeWidth="1.2"
                />
              ))}
              {/* Courbe humidité sol */}
              <polyline
                fill="none"
                stroke="#365B6D"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="10,122 32,122 60,82 88,82 110,48 148,48 175,78 202,118 242,118 260,102 278,120 310,120"
              />
            </svg>
          </div>
        </article>
      </section>

      {/* Ligne 3 : État des parcelles + Recommandation */}
      <section className="dashboard-bottom-row">
        <article className="card">
          <h2 className="section-card-title">État des parcelles</h2>

          <div className="parcel-status-list">
            {parcels.map((parcel) => {
              const displayName =
                parcel.name === "Vigne Sud"
                  ? parcel.name
                  : `${parcel.name} — ${parcel.shortCrop}`;

              return (
                <div key={parcel.id} className="parcel-status-row">
                  <span
                    className="parcel-row-name"
                    onClick={() => setSelectedParcelId(parcel.id)}
                  >
                    {displayName}
                  </span>

                  <div className="parcel-row-badge-cell">
                    {parcel.status === "stress" && (
                      <span className="badge badge-alert">
                        {parcel.statusLabel}
                      </span>
                    )}
                    {parcel.status === "normal" && (
                      <span className="badge badge-normal">
                        {parcel.statusLabel}
                      </span>
                    )}
                    {parcel.status === "heatwave" && (
                      <button
                        type="button"
                        className="badge badge-alert badge-clickable"
                        onClick={() => setHeatwaveModalParcel(parcel)}
                        title="Cliquer pour voir les consignes de prévention"
                      >
                        {parcel.statusLabel}
                      </button>
                    )}
                    {parcel.status === "acknowledged" && (
                      <button
                        type="button"
                        className="badge badge-alert-outline badge-clickable"
                        onClick={() => setHeatwaveModalParcel(parcel)}
                      >
                        {parcel.statusLabel}
                      </button>
                    )}
                  </div>

                  <div className="parcel-row-action-cell">
                    {parcel.status === "stress" && (
                      <button
                        type="button"
                        className="btn btn-espresso"
                        onClick={() => openWateringModal(parcel)}
                      >
                        Enregistrer arrosage
                      </button>
                    )}
                    {parcel.status === "heatwave" && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setHeatwaveModalParcel(parcel)}
                      >
                        Voir conseils
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="card reco-card">
          <h2 className="section-card-title">Recommandation</h2>

          {urgentParcel ? (
            <>
              <div className="reco-body">
                <span className="reco-bar" />
                <div>
                  <div className="reco-text">
                    Irriguer
                    <br />
                    {urgentParcel.name} - {urgentParcel.waterNeedMm}mm
                  </div>
                  <div className="reco-sub">
                    Soit {urgentParcel.waterNeedM3.toLocaleString("fr-FR")} m³
                    sur {urgentParcel.surfaceHa} ha
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-espresso"
                style={{ width: "100%", padding: "12px" }}
                onClick={() => openWateringModal(urgentParcel)}
              >
                Action
              </button>
            </>
          ) : (
            <>
              <div className="reco-body">
                <span className="reco-bar reco-bar-ok" />
                <div>
                  <div className="reco-text" style={{ fontSize: "18px" }}>
                    Aucun arrosage requis
                  </div>
                  <div className="reco-sub">
                    Toutes vos parcelles sont au-dessus de leur seuil critique.
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  color: "var(--petrole)",
                  fontSize: "13.5px",
                  fontWeight: 600,
                }}
              >
                <CheckCircle2 size={18} />
                <span>Exploitation équilibrée</span>
              </div>
            </>
          )}
        </article>
      </section>

      {/* MODALE 1 : Alerte canicule & Sensibilisation (G7) */}
      {heatwaveModalParcel && (
        <div
          className="modal-overlay"
          onClick={() => setHeatwaveModalParcel(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setHeatwaveModalParcel(null)}
              aria-label="Fermer"
            >
              <X size={20} />
            </button>

            <div className="alert-modal-top">
              <span className="badge badge-alert">Alerte canicule</span>
              <span className="alert-modal-parcel">
                {heatwaveModalParcel.name}
              </span>
            </div>

            <h2 className="alert-modal-title">
              Comprendre et prévenir le stress thermique
            </h2>

            <p className="alert-modal-desc">
              Une canicule agricole désigne un épisode de chaleur extrême qui
              accélère brutalement l’évaporation de l’eau du sol et bloque la
              croissance de la plante.
            </p>

            <div className="alert-modal-list-title">
              Conseils et recommandations
            </div>

            <ul className="alert-modal-bullets">
              <li>
                <span className="alert-bullet-dot" />
                <span>
                  Éviter tout arrosage en plein soleil (11h – 17h) pour limiter
                  l’évaporation immédiate et le choc thermique.
                </span>
              </li>
              <li>
                <span className="alert-bullet-dot" />
                <span>
                  Privilégier un apport d’eau tôt le matin (entre 4h et 7h) ou
                  en fin de soirée.
                </span>
              </li>
              <li>
                <span className="alert-bullet-dot" />
                <span>
                  Surveiller l’évolution de l’humidité du sol sur les prochaines
                  48 heures.
                </span>
              </li>
            </ul>

            <div className="alert-modal-footer">
              <button
                type="button"
                className="btn btn-cuivre"
                style={{ padding: "11px 22px" }}
                onClick={handleAcknowledgeHeatwave}
              >
                Bien compris
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE 2 : Enregistrer un arrosage */}
      {wateringModalParcel && (
        <div
          className="modal-overlay"
          onClick={() => setWateringModalParcel(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              onClick={() => setWateringModalParcel(null)}
              aria-label="Fermer"
            >
              <X size={20} />
            </button>

            <div className="alert-modal-top">
              <span className="badge badge-water">
                <Droplets size={13} />
                <span>Intervention</span>
              </span>
              <span className="alert-modal-parcel">
                {wateringModalParcel.name} • {wateringModalParcel.crop}
              </span>
            </div>

            <h2 className="alert-modal-title" style={{ fontSize: "23px" }}>
              Enregistrer un arrosage
            </h2>

            <div className="watering-summary-box">
              <div>
                <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  Dose recommandée (FAO-56)
                </div>
                <div className="mono" style={{ fontSize: "18px", fontWeight: 700 }}>
                  {wateringModalParcel.waterNeedMm} mm
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                  Volume estimé ({wateringModalParcel.surfaceHa} ha)
                </div>
                <div className="mono" style={{ fontSize: "16px", fontWeight: 600 }}>
                  {Math.round(
                    Number(wateringDoseMm || 0) *
                      (wateringModalParcel.surfaceHa || 1) *
                      10
                  ).toLocaleString("fr-FR")}{" "}
                  m³
                </div>
              </div>
            </div>

            <form className="auth-form" onSubmit={handleConfirmWatering}>
              <div className="input-group">
                <label className="input-label">Quantité apportée (mm)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  className="input-field mono"
                  value={wateringDoseMm}
                  onChange={(e) => setWateringDoseMm(e.target.value)}
                  required
                />
              </div>

              <div className="input-group">
                <label className="input-label">Heure de l’arrosage</label>
                <input
                  type="time"
                  className="input-field mono"
                  value={wateringTime}
                  onChange={(e) => setWateringTime(e.target.value)}
                  required
                />
                {isSunPeakHour && (
                  <div className="watering-tip">
                    Conseil Sillon : arroser entre 11h et 17h entraîne jusqu’à
                    30 % de pertes par évaporation. Privilégiez 4h–7h.
                  </div>
                )}
              </div>

              <div className="alert-modal-footer" style={{ marginTop: "8px" }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setWateringModalParcel(null)}
                >
                  Annuler
                </button>
                <button type="submit" className="btn btn-espresso">
                  Valider l’arrosage
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}