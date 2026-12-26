import { X } from "lucide-react";

function format(value, suffix = "") {
  return value === null || value === undefined ? "—" : `${Number(value).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}${suffix}`;
}

const DETAILS = {
  stress: {
    label: "Alerte stress hydrique",
    title: "Réagir au stress hydrique",
    summary: "L’humidité mesurée est sous le seuil défini pour cette culture.",
    tips: ["Vérifiez l’humidité du sol sur la parcelle avant toute intervention.", "Consultez la recommandation d’irrigation adaptée à cette culture.", "Après l’arrosage, enregistrez l’intervention pour garder une trace."],
  },
  heat: {
    label: "Alerte canicule",
    title: "Comprendre et prévenir le stress thermique",
    summary: "La température a atteint le seuil de forte chaleur de cette culture.",
    tips: ["Évitez les arrosages en plein soleil, entre 11 h et 17 h.", "Privilégiez un apport d’eau tôt le matin ou en soirée.", "Surveillez l’humidité du sol au cours des prochaines 48 heures."],
  },
  normal: {
    label: "État normal",
    title: "La parcelle est dans sa plage de suivi",
    summary: "Aucune alerte active n’est détectée pour cette parcelle selon les dernières données disponibles.",
    tips: ["Continuez à suivre les mesures d’humidité de la parcelle.", "La recommandation peut évoluer avec les prochaines mesures et conditions météo."],
  },
  unknown: {
    label: "Données insuffisantes",
    title: "La parcelle attend une mesure",
    summary: "Aucune mesure d’humidité du sol n’est disponible pour confirmer son état.",
    tips: ["Ajoutez ou synchronisez une mesure d’humidité du sol.", "Les conseils d’irrigation basés sur le seuil de culture seront disponibles après une mesure."],
  },
};

export default function AlertDetailModal({ parcel, kind, onClose, message }) {
  if (!parcel) return null;
  const detail = DETAILS[kind] || DETAILS.unknown;
  const humidityLabel = parcel.humidite_sol_source === "capteur" ? "Humidité mesurée" : "Humidité estimée";
  const headingId = `alert-detail-${parcel.id_parcelle}`;
  return <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal-card notification-detail-modal" role="dialog" aria-modal="true" aria-labelledby={headingId}><button type="button" className="modal-close" aria-label="Fermer" onClick={onClose}><X size={20} /></button><span className={`notification-detail-badge ${kind === "heat" || kind === "stress" ? "heat" : "dry"}`}>{detail.label}</span><span className="notification-detail-parcel">{parcel.nom_parcelle.toLocaleUpperCase("fr-FR")} · {parcel.nom_culture}</span><h2 id={headingId}>{detail.title}</h2><p>{message || detail.summary}</p><dl className="alert-detail-metrics"><div><dt>{humidityLabel}</dt><dd>{format(parcel.humidite_sol_pct, " %")}</dd></div><div><dt>Seuil de culture</dt><dd>{format(parcel.seuil_reserve_min_pct, " %")}</dd></div><div><dt>Température max mesurée</dt><dd>{format(parcel.temperature_mesuree_max_c, " °C")}</dd></div><div><dt>Dernière mesure</dt><dd>{parcel.date_mesure ? new Date(`${parcel.date_mesure}T12:00:00`).toLocaleDateString("fr-FR") : "Aucune mesure"}</dd></div></dl><hr /><h3>Conseils et recommandations</h3><ul>{detail.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul><button type="button" className="btn btn-cuivre notification-detail-ok" onClick={onClose}>Bien compris</button></section></div>;
}
