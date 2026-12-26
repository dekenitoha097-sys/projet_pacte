import json
import secrets

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import requests
from sqlalchemy import text
from sqlalchemy.orm import Session
from auth import get_current_user, router as auth_router
from database import get_db

app = FastAPI(title="Sillon API")
app.include_router(auth_router)


class InitialParcelRequest(BaseModel):
    nom_parcelle: str = Field(min_length=1, max_length=100)
    nom_culture: str = Field(min_length=1, max_length=80)
    stade_age: str = Field(min_length=1, max_length=80)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    surface_ha: float | None = Field(default=None, gt=0, le=999999.99)
    type_sol: str
    polygone_geojson: dict[str, object] = Field(description="Polygone GeoJSON de la parcelle")


class InitialFarmRequest(BaseModel):
    nom_exploitation: str = Field(min_length=1, max_length=100)
    parcelles: list[InitialParcelRequest] = Field(min_length=1)


class NewExploitationRequest(BaseModel):
    nom_exploitation: str = Field(min_length=1, max_length=100)


def _user_farm_state(db: Session, user_id: int) -> dict[str, object]:
    rows = db.execute(
        text(
            "SELECT e.id_exploitation, e.nom_exploitation, COUNT(p.id_parcelle) AS parcelles "
            "FROM membre_de m JOIN exploitation e ON e.id_exploitation = m.id_exploitation "
            "LEFT JOIN parcelle p ON p.id_exploitation = e.id_exploitation "
            "WHERE m.id_utilisateur = :user_id "
            "GROUP BY e.id_exploitation, e.nom_exploitation ORDER BY e.id_exploitation"
        ),
        {"user_id": user_id},
    ).mappings().all()
    farms = [dict(row) for row in rows]
    return {
        "has_parcels": any(int(farm["parcelles"]) > 0 for farm in farms),
        "exploitations": farms,
    }


def _user_can_access_farm(db: Session, user_id: int, farm_id: int) -> bool:
    return db.execute(
        text("SELECT 1 FROM membre_de WHERE id_utilisateur = :user_id AND id_exploitation = :farm_id"),
        {"user_id": user_id, "farm_id": farm_id},
    ).first() is not None

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "API Sillon opérationnelle"}


@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


@app.get("/api/cultures")
def get_cultures(db: Session = Depends(get_db)):
    rows = db.execute(text("SELECT * FROM culture_regle")).mappings().all()
    return [dict(row) for row in rows]


@app.get("/api/onboarding")
def get_onboarding_state(
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _user_farm_state(db, int(user["id_utilisateur"]))


@app.post("/api/onboarding", status_code=status.HTTP_201_CREATED)
def create_initial_farm(
    payload: InitialFarmRequest,
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = int(user["id_utilisateur"])
    farm_state = _user_farm_state(db, user_id)
    if farm_state["has_parcels"]:
        raise HTTPException(status_code=409, detail="Une parcelle existe déjà pour ce compte.")

    resolved_parcels = []
    for parcel in payload.parcelles:
        soil_type = parcel.type_sol.strip().lower()
        if soil_type not in {"sableux", "limoneux", "argileux"}:
            raise HTTPException(status_code=422, detail="Type de sol invalide.")
        geometry = parcel.polygone_geojson
        coordinates = geometry.get("coordinates")
        if geometry.get("type") != "Polygon" or not isinstance(coordinates, list) or not coordinates:
            raise HTTPException(status_code=422, detail="Le contour de chaque parcelle doit être un polygone GeoJSON.")
        ring = coordinates[0]
        if not isinstance(ring, list) or len(ring) < 4 or ring[0] != ring[-1]:
            raise HTTPException(status_code=422, detail="Chaque parcelle doit avoir un contour fermé avec au moins trois points.")
        if any(
            not isinstance(point, list)
            or len(point) < 2
            or not isinstance(point[0], (int, float))
            or not isinstance(point[1], (int, float))
            or not -180 <= point[0] <= 180
            or not -90 <= point[1] <= 90
            for point in ring
        ):
            raise HTTPException(status_code=422, detail="Le contour contient des coordonnées invalides.")
        culture = db.execute(
            text("SELECT id_culture_regle FROM culture_regle WHERE nom_culture = :culture AND stade_age = :stade"),
            {"culture": parcel.nom_culture.strip(), "stade": parcel.stade_age.strip()},
        ).mappings().first()
        if culture is None:
            raise HTTPException(status_code=422, detail="Culture ou stade introuvable.")
        resolved_parcels.append((parcel, soil_type, geometry, ring, culture["id_culture_regle"]))

    try:
        db.execute(
            text("INSERT INTO exploitation (nom_exploitation, code_partage) VALUES (:nom, :code)"),
            {"nom": payload.nom_exploitation.strip(), "code": secrets.token_urlsafe(9)[:12]},
        )
        farm_id = db.execute(text("SELECT LAST_INSERT_ID()")).scalar_one()
        db.execute(
            text("INSERT INTO membre_de (id_utilisateur, id_exploitation, role_membre) VALUES (:user_id, :farm_id, 'proprietaire')"),
            {"user_id": user_id, "farm_id": farm_id},
        )
        for parcel, soil_type, geometry, ring, culture_id in resolved_parcels:
            center_latitude = sum(float(point[1]) for point in ring[:-1]) / (len(ring) - 1)
            center_longitude = sum(float(point[0]) for point in ring[:-1]) / (len(ring) - 1)
            db.execute(
                text(
                    "INSERT INTO parcelle (id_exploitation, id_culture_regle, nom_parcelle, latitude, longitude, surface_ha, polygone_geojson, type_sol) "
                    "VALUES (:farm_id, :culture_id, :name, :latitude, :longitude, :surface, :polygon, :soil)"
                ),
                {
                    "farm_id": farm_id,
                    "culture_id": culture_id,
                    "name": parcel.nom_parcelle.strip(),
                    "latitude": center_latitude,
                    "longitude": center_longitude,
                    "surface": parcel.surface_ha,
                    "polygon": json.dumps(geometry),
                    "soil": soil_type,
                },
            )
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {"message": f"Exploitation et {len(resolved_parcels)} parcelle(s) créée(s)."}


@app.get("/api/exploitations")
def list_exploitations(
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _user_farm_state(db, int(user["id_utilisateur"]))["exploitations"]


@app.post("/api/exploitations", status_code=status.HTTP_201_CREATED)
def create_exploitation(
    payload: NewExploitationRequest,
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        db.execute(
            text("INSERT INTO exploitation (nom_exploitation, code_partage) VALUES (:name, :code)"),
            {"name": payload.nom_exploitation.strip(), "code": secrets.token_urlsafe(9)[:12]},
        )
        farm_id = db.execute(text("SELECT LAST_INSERT_ID()")).scalar_one()
        db.execute(
            text("INSERT INTO membre_de (id_utilisateur, id_exploitation, role_membre) VALUES (:user_id, :farm_id, 'proprietaire')"),
            {"user_id": int(user["id_utilisateur"]), "farm_id": farm_id},
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {"id_exploitation": int(farm_id), "nom_exploitation": payload.nom_exploitation.strip(), "parcelles": 0}


@app.get("/api/exploitations/{farm_id}/parcelles")
def list_parcelles(
    farm_id: int,
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not _user_can_access_farm(db, int(user["id_utilisateur"]), farm_id):
        raise HTTPException(status_code=404, detail="Exploitation introuvable.")
    rows = db.execute(
        text(
            "SELECT p.id_parcelle, p.id_exploitation, p.nom_parcelle, p.latitude, p.longitude, p.surface_ha, "
            "p.polygone_geojson, p.type_sol, p.reserve_actuelle_mm, cr.nom_culture, cr.stade_age, "
            "cr.seuil_reserve_min_pct, cr.seuil_temp_canicule, "
            "(SELECT a.date_arrosage FROM arrosage a WHERE a.id_parcelle = p.id_parcelle ORDER BY a.date_arrosage DESC LIMIT 1) AS dernier_arrosage "
            "FROM parcelle p JOIN culture_regle cr ON cr.id_culture_regle = p.id_culture_regle "
            "WHERE p.id_exploitation = :farm_id ORDER BY p.id_parcelle"
        ),
        {"farm_id": farm_id},
    ).mappings().all()
    return [
        {
            **dict(row),
            "latitude": float(row["latitude"]),
            "longitude": float(row["longitude"]),
            "surface_ha": float(row["surface_ha"]) if row["surface_ha"] is not None else None,
            "reserve_actuelle_mm": float(row["reserve_actuelle_mm"]) if row["reserve_actuelle_mm"] is not None else None,
            "polygone_geojson": json.loads(row["polygone_geojson"]) if row["polygone_geojson"] else None,
            "seuil_reserve_min_pct": float(row["seuil_reserve_min_pct"]),
            "seuil_temp_canicule": float(row["seuil_temp_canicule"]),
            "dernier_arrosage": row["dernier_arrosage"].isoformat() if row["dernier_arrosage"] else None,
        }
        for row in rows
    ]


@app.post("/api/exploitations/{farm_id}/parcelles", status_code=status.HTTP_201_CREATED)
def create_parcelle(
    farm_id: int,
    payload: InitialParcelRequest,
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not _user_can_access_farm(db, int(user["id_utilisateur"]), farm_id):
        raise HTTPException(status_code=404, detail="Exploitation introuvable.")
    soil_type = payload.type_sol.strip().lower()
    if soil_type not in {"sableux", "limoneux", "argileux"}:
        raise HTTPException(status_code=422, detail="Type de sol invalide.")
    geometry = payload.polygone_geojson
    coordinates = geometry.get("coordinates")
    if geometry.get("type") != "Polygon" or not isinstance(coordinates, list) or not coordinates:
        raise HTTPException(status_code=422, detail="Le contour doit être un polygone GeoJSON.")
    ring = coordinates[0]
    if not isinstance(ring, list) or len(ring) < 4 or ring[0] != ring[-1]:
        raise HTTPException(status_code=422, detail="Dessinez un contour fermé avec au moins trois points.")
    if any(
        not isinstance(point, list) or len(point) < 2
        or not isinstance(point[0], (int, float)) or not isinstance(point[1], (int, float))
        or not -180 <= point[0] <= 180 or not -90 <= point[1] <= 90
        for point in ring
    ):
        raise HTTPException(status_code=422, detail="Le contour contient des coordonnées invalides.")
    culture = db.execute(
        text("SELECT id_culture_regle FROM culture_regle WHERE nom_culture = :culture AND stade_age = :stage"),
        {"culture": payload.nom_culture.strip(), "stage": payload.stade_age.strip()},
    ).mappings().first()
    if culture is None:
        raise HTTPException(status_code=422, detail="Culture ou stade introuvable.")
    latitude = sum(float(point[1]) for point in ring[:-1]) / (len(ring) - 1)
    longitude = sum(float(point[0]) for point in ring[:-1]) / (len(ring) - 1)
    result = db.execute(
        text(
            "INSERT INTO parcelle (id_exploitation, id_culture_regle, nom_parcelle, latitude, longitude, surface_ha, polygone_geojson, type_sol) "
            "VALUES (:farm_id, :culture_id, :name, :latitude, :longitude, :surface, :geometry, :soil)"
        ),
        {
            "farm_id": farm_id,
            "culture_id": culture["id_culture_regle"],
            "name": payload.nom_parcelle.strip(),
            "latitude": latitude,
            "longitude": longitude,
            "surface": payload.surface_ha,
            "geometry": json.dumps(geometry),
            "soil": soil_type,
        },
    )
    db.commit()
    return {"id_parcelle": int(result.lastrowid), "message": "Parcelle créée."}


@app.put("/api/parcelles/{parcel_id}")
def update_parcelle(
    parcel_id: int,
    payload: InitialParcelRequest,
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    parcel = db.execute(
        text(
            "SELECT p.id_exploitation FROM parcelle p JOIN membre_de m ON m.id_exploitation = p.id_exploitation "
            "WHERE p.id_parcelle = :parcel_id AND m.id_utilisateur = :user_id"
        ),
        {"parcel_id": parcel_id, "user_id": int(user["id_utilisateur"])},
    ).mappings().first()
    if parcel is None:
        raise HTTPException(status_code=404, detail="Parcelle introuvable.")
    soil_type = payload.type_sol.strip().lower()
    if soil_type not in {"sableux", "limoneux", "argileux"}:
        raise HTTPException(status_code=422, detail="Type de sol invalide.")
    geometry = payload.polygone_geojson
    coordinates = geometry.get("coordinates")
    if geometry.get("type") != "Polygon" or not isinstance(coordinates, list) or not coordinates:
        raise HTTPException(status_code=422, detail="Le contour doit être un polygone GeoJSON.")
    ring = coordinates[0]
    if not isinstance(ring, list) or len(ring) < 4 or ring[0] != ring[-1]:
        raise HTTPException(status_code=422, detail="Dessinez un contour fermé avec au moins trois points.")
    if any(
        not isinstance(point, list) or len(point) < 2
        or not isinstance(point[0], (int, float)) or not isinstance(point[1], (int, float))
        or not -180 <= point[0] <= 180 or not -90 <= point[1] <= 90
        for point in ring
    ):
        raise HTTPException(status_code=422, detail="Le contour contient des coordonnées invalides.")
    culture = db.execute(
        text("SELECT id_culture_regle FROM culture_regle WHERE nom_culture = :culture AND stade_age = :stage"),
        {"culture": payload.nom_culture.strip(), "stage": payload.stade_age.strip()},
    ).mappings().first()
    if culture is None:
        raise HTTPException(status_code=422, detail="Culture ou stade introuvable.")
    latitude = sum(float(point[1]) for point in ring[:-1]) / (len(ring) - 1)
    longitude = sum(float(point[0]) for point in ring[:-1]) / (len(ring) - 1)
    db.execute(
        text(
            "UPDATE parcelle SET id_culture_regle = :culture_id, nom_parcelle = :name, latitude = :latitude, "
            "longitude = :longitude, surface_ha = :surface, polygone_geojson = :geometry, type_sol = :soil "
            "WHERE id_parcelle = :parcel_id"
        ),
        {
            "culture_id": culture["id_culture_regle"],
            "name": payload.nom_parcelle.strip(),
            "latitude": latitude,
            "longitude": longitude,
            "surface": payload.surface_ha,
            "geometry": json.dumps(geometry),
            "soil": soil_type,
            "parcel_id": parcel_id,
        },
    )
    db.commit()
    return {"id_parcelle": parcel_id, "message": "Parcelle mise à jour."}


def _open_meteo(latitude: float, longitude: float) -> dict[str, object] | None:
    try:
        response = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": latitude,
                "longitude": longitude,
                "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code",
                "hourly": "soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,precipitation_probability",
                "daily": "temperature_2m_max,precipitation_sum,precipitation_probability_max,et0_fao_evapotranspiration",
                "forecast_days": 3,
                "timezone": "auto",
            },
            timeout=8,
        )
        response.raise_for_status()
        return response.json()
    except (requests.RequestException, ValueError):
        return None


@app.get("/api/dashboard")
def get_dashboard(
    exploitation_id: int | None = Query(default=None, gt=0),
    user: dict[str, object] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = int(user["id_utilisateur"])
    if exploitation_id is not None and not _user_can_access_farm(db, user_id, exploitation_id):
        raise HTTPException(status_code=404, detail="Exploitation introuvable.")
    rows = db.execute(
        text(
            "SELECT p.id_parcelle, p.id_exploitation, p.nom_parcelle, p.latitude, p.longitude, "
            "p.surface_ha, p.polygone_geojson, p.type_sol, p.reserve_actuelle_mm, "
            "e.nom_exploitation, cr.nom_culture, cr.stade_age, cr.seuil_reserve_min_pct, "
            "cr.seuil_temp_canicule, cr.coef_kc, cr.profondeur_sol, "
            "(SELECT mm.date_mesure FROM mesure_meteo mm WHERE mm.id_parcelle = p.id_parcelle ORDER BY mm.date_mesure DESC LIMIT 1) AS date_mesure, "
            "(SELECT mm.temp_max FROM mesure_meteo mm WHERE mm.id_parcelle = p.id_parcelle ORDER BY mm.date_mesure DESC LIMIT 1) AS temp_max, "
            "(SELECT mm.temp_min FROM mesure_meteo mm WHERE mm.id_parcelle = p.id_parcelle ORDER BY mm.date_mesure DESC LIMIT 1) AS temp_min, "
            "(SELECT mm.precipitation_mm FROM mesure_meteo mm WHERE mm.id_parcelle = p.id_parcelle ORDER BY mm.date_mesure DESC LIMIT 1) AS precipitation_mesuree_mm, "
            "(SELECT mm.humidite_air_pct FROM mesure_meteo mm WHERE mm.id_parcelle = p.id_parcelle ORDER BY mm.date_mesure DESC LIMIT 1) AS humidite_air_mesuree_pct, "
            "(SELECT mm.humidite_sol_surface_pct FROM mesure_meteo mm WHERE mm.id_parcelle = p.id_parcelle ORDER BY mm.date_mesure DESC LIMIT 1) AS humidite_sol_surface_pct, "
            "(SELECT mm.humidite_sol_profond_pct FROM mesure_meteo mm WHERE mm.id_parcelle = p.id_parcelle ORDER BY mm.date_mesure DESC LIMIT 1) AS humidite_sol_profond_pct, "
            "(SELECT a.date_arrosage FROM arrosage a WHERE a.id_parcelle = p.id_parcelle ORDER BY a.date_arrosage DESC LIMIT 1) AS dernier_arrosage, "
            "(SELECT a.quantite_mm FROM arrosage a WHERE a.id_parcelle = p.id_parcelle ORDER BY a.date_arrosage DESC LIMIT 1) AS dernier_arrosage_mm "
            "FROM membre_de m JOIN exploitation e ON e.id_exploitation = m.id_exploitation "
            "JOIN parcelle p ON p.id_exploitation = e.id_exploitation "
            "JOIN culture_regle cr ON cr.id_culture_regle = p.id_culture_regle "
            "WHERE m.id_utilisateur = :user_id AND (:farm_id IS NULL OR e.id_exploitation = :farm_id) ORDER BY p.id_parcelle"
        ),
        {"user_id": user_id, "farm_id": exploitation_id},
    ).mappings().all()

    history_rows = db.execute(
        text(
            "SELECT mm.id_parcelle, mm.date_mesure, mm.humidite_sol_surface_pct, mm.humidite_sol_profond_pct "
            "FROM mesure_meteo mm JOIN parcelle p ON p.id_parcelle = mm.id_parcelle "
            "JOIN membre_de m ON m.id_exploitation = p.id_exploitation "
            "WHERE m.id_utilisateur = :user_id AND (:farm_id IS NULL OR p.id_exploitation = :farm_id) "
            "AND mm.date_mesure >= CURRENT_DATE - INTERVAL 6 DAY "
            "ORDER BY mm.id_parcelle, mm.date_mesure"
        ),
        {"user_id": user_id, "farm_id": exploitation_id},
    ).mappings().all()
    soil_history: dict[int, list[dict[str, object]]] = {}
    depth_by_parcel = {int(row["id_parcelle"]): row["profondeur_sol"] for row in rows}
    for history_row in history_rows:
        parcel_id = int(history_row["id_parcelle"])
        column = "humidite_sol_surface_pct" if depth_by_parcel.get(parcel_id) == "3-9cm" else "humidite_sol_profond_pct"
        humidity = history_row[column]
        if humidity is not None:
            soil_history.setdefault(parcel_id, []).append({
                "date": history_row["date_mesure"].isoformat(),
                "humidite_sol_pct": float(humidity),
            })

    parcels = []
    for row in rows:
        parcel = dict(row)
        weather = _open_meteo(float(parcel["latitude"]), float(parcel["longitude"]))
        current_weather = weather.get("current", {}) if weather else {}
        hourly = weather.get("hourly", {}) if weather else {}
        daily = weather.get("daily", {}) if weather else {}
        soil_key = "soil_moisture_3_to_9cm" if parcel["profondeur_sol"] == "3-9cm" else "soil_moisture_9_to_27cm"
        soil_values = hourly.get(soil_key, [])
        weather_soil_pct = next((float(value) * 100 for value in soil_values if value is not None), None)
        measured_soil_pct = parcel["humidite_sol_surface_pct"] if parcel["profondeur_sol"] == "3-9cm" else parcel["humidite_sol_profond_pct"]
        soil_pct = float(measured_soil_pct) if measured_soil_pct is not None else None
        soil_display_pct = soil_pct if soil_pct is not None else weather_soil_pct
        soil_source = "capteur" if soil_pct is not None else "modèle météo Open-Meteo" if weather_soil_pct is not None else None
        current_temp = current_weather.get("temperature_2m")
        measured_temp = parcel["temp_max"]
        temperature = current_temp if current_temp is not None else float(measured_temp) if measured_temp is not None else None
        temperature_source = "Open-Meteo" if current_temp is not None else "mesure enregistrée" if measured_temp is not None else None
        heat_alert = temperature is not None and float(temperature) >= float(parcel["seuil_temp_canicule"])
        dry_alert = soil_pct is not None and soil_pct < float(parcel["seuil_reserve_min_pct"])
        precipitation_today = (daily.get("precipitation_sum") or [None])[0]
        et0_today = (daily.get("et0_fao_evapotranspiration") or [None])[0]
        kc = float(parcel["coef_kc"])
        irrigation_need = max(float(et0_today or 0) * kc - float(precipitation_today or 0), 0)
        if soil_pct is None:
            recommendation = {"status": "unknown", "message": "Aucune mesure capteur du sol. La météo est disponible, mais il faut une mesure de réserve pour appliquer le seuil de culture.", "besoin_mm": None}
        elif dry_alert and irrigation_need > 0.5:
            recommendation = {"status": "irrigate", "message": "Humidité sous le seuil de la culture. Prévoir un apport et vérifier le sol.", "besoin_mm": round(irrigation_need, 1)}
        elif dry_alert:
            recommendation = {"status": "monitor", "message": "Humidité sous le seuil, mais la pluie prévue peut couvrir le besoin estimé. Surveiller la parcelle.", "besoin_mm": round(irrigation_need, 1)}
        else:
            recommendation = {"status": "ok", "message": "Humidité au-dessus du seuil de la culture. Pas d’irrigation recommandée pour le moment.", "besoin_mm": 0}

        parcels.append({
            "id_parcelle": int(parcel["id_parcelle"]),
            "id_exploitation": int(parcel["id_exploitation"]),
            "nom_exploitation": parcel["nom_exploitation"],
            "nom_parcelle": parcel["nom_parcelle"],
            "nom_culture": parcel["nom_culture"],
            "stade_age": parcel["stade_age"],
            "surface_ha": float(parcel["surface_ha"]) if parcel["surface_ha"] is not None else None,
            "latitude": float(parcel["latitude"]),
            "longitude": float(parcel["longitude"]),
            "polygone_geojson": json.loads(parcel["polygone_geojson"]) if parcel["polygone_geojson"] else None,
            "seuil_reserve_min_pct": float(parcel["seuil_reserve_min_pct"]),
            "seuil_temp_canicule": float(parcel["seuil_temp_canicule"]),
            "humidite_sol_pct": round(soil_display_pct, 1) if soil_display_pct is not None else None,
            "humidite_sol_source": soil_source,
            "historique_humidite_7j": soil_history.get(int(parcel["id_parcelle"]), []),
            "temperature_c": float(temperature) if temperature is not None else None,
            "temperature_source": temperature_source,
            "temperature_mesuree_max_c": float(measured_temp) if measured_temp is not None else None,
            "humidite_air_pct": float(parcel["humidite_air_mesuree_pct"]) if parcel["humidite_air_mesuree_pct"] is not None else current_weather.get("relative_humidity_2m"),
            "precipitation_mm": float(parcel["precipitation_mesuree_mm"]) if parcel["precipitation_mesuree_mm"] is not None else current_weather.get("precipitation"),
            "date_mesure": parcel["date_mesure"].isoformat() if parcel["date_mesure"] else None,
            "weather_code": current_weather.get("weather_code"),
            "pluie_3j_mm": [round(float(value or 0), 1) for value in daily.get("precipitation_sum", [])],
            "pluie_probabilite_3j_pct": daily.get("precipitation_probability_max", []),
            "temperature_max_3j_c": daily.get("temperature_2m_max", []),
            "dates_3j": daily.get("time", []),
            "et0_aujourdhui_mm": round(float(et0_today), 2) if et0_today is not None else None,
            "alerte_stress_hydrique": dry_alert,
            "alerte_canicule": heat_alert,
            "recommandation": recommendation,
            "dernier_arrosage": parcel["dernier_arrosage"].isoformat() if parcel["dernier_arrosage"] else None,
            "dernier_arrosage_mm": float(parcel["dernier_arrosage_mm"]) if parcel["dernier_arrosage_mm"] is not None else None,
            "meteo_disponible": weather is not None,
        })
    farms = {parcel["id_exploitation"]: parcel["nom_exploitation"] for parcel in parcels}
    return {"exploitations": [{"id_exploitation": farm_id, "nom_exploitation": name} for farm_id, name in farms.items()], "parcelles": parcels}
