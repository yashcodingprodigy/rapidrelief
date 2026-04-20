"""
Rapid Relief – ML microservice
Endpoints:
  POST /predict          → run full ML pipeline on a single request
  POST /batch-optimize   → K-Means zone assignment for multiple requests
  GET  /model-stats      → training metrics / model info
  GET  /health           → liveness probe
"""
import os
import numpy as np
import joblib
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")

PRIORITY_MAP   = {0: "low", 1: "medium", 2: "high", 3: "critical"}
DISASTER_ENC   = {"earthquake": 0, "flood": 1, "cyclone": 2, "wildfire": 3, "tsunami": 4}
RESOURCE_KEYS  = ["food_units", "water_units", "medical_kits", "rescue_teams", "shelter_units"]
FEATURE_COLS   = [
    "disaster_type_enc", "population", "damage_severity",
    "accessibility", "current_resources", "days_since_disaster",
]

_models = {}

def load_models():
    required = {
        "scaler":       "feature_scaler.pkl",
        "svm":          "svm_classifier.pkl",
        "knn":          "knn_regressor.pkl",
        "kmeans":       "kmeans_zones.pkl",
        "coord_scaler": "coord_scaler.pkl",
    }
    for key, fname in required.items():
        path = os.path.join(MODELS_DIR, fname)
        if not os.path.exists(path):
            raise FileNotFoundError(
                f"Model file not found: {path}. Run `python train_models.py` first."
            )
        _models[key] = joblib.load(path)
    print("All ML models loaded.")

def build_feature_vector(data: dict) -> np.ndarray:
    """Convert a request payload dict into a model feature vector."""
    disaster_type = data.get("disaster_type", "flood").lower()
    enc = DISASTER_ENC.get(disaster_type, 1)
    vec = [
        enc,
        float(data.get("population", 10_000)),
        float(data.get("damage_severity", 0.5)),
        float(data.get("accessibility", 0.7)),
        float(data.get("current_resources", 0.3)),
        float(data.get("days_since_disaster", 0)),
    ]
    return np.array(vec).reshape(1, -1)


@app.route("/health")
def health():
    return jsonify({"status": "ok", "models_loaded": bool(_models)})


@app.route("/predict", methods=["POST"])
def predict():
    """
    Full ML pipeline for a single disaster-relief request.
    Expected JSON body:
      {
        "disaster_type": "flood",
        "population": 50000,
        "damage_severity": 0.8,
        "accessibility": 0.4,
        "current_resources": 0.1,
        "days_since_disaster": 2,
        "lat": 19.07,
        "lon": 72.87
      }
    """
    if not _models:
        return jsonify({"error": "Models not loaded"}), 503

    data = request.get_json(force=True) or {}

    # --- Feature vector ---
    X_raw = build_feature_vector(data)
    X = _models["scaler"].transform(X_raw)

    # --- SVM: priority classification ---
    priority_idx  = int(_models["svm"].predict(X)[0])
    priority_proba = _models["svm"].predict_proba(X)[0].tolist()
    priority_label = PRIORITY_MAP[priority_idx]

    # --- KNN: resource quantity prediction ---
    resource_preds = _models["knn"].predict(X)[0]
    resources = {k: max(0, int(round(v))) for k, v in zip(RESOURCE_KEYS, resource_preds)}

    # --- K-Means: zone assignment ---
    lat = float(data.get("lat", 20.0))
    lon = float(data.get("lon", 78.0))
    coord_scaled = _models["coord_scaler"].transform([[lat, lon]])
    zone = int(_models["kmeans"].predict(coord_scaled)[0])

    # --- Urgency score (0-1) ---
    damage   = float(data.get("damage_severity", 0.5))
    pop_norm = min(float(data.get("population", 10_000)) / 500_000, 1.0)
    access   = float(data.get("accessibility", 0.7))
    res_met  = float(data.get("current_resources", 0.3))
    days_norm = min(float(data.get("days_since_disaster", 0)) / 30, 1.0)
    urgency_score = round(
        0.35 * damage + 0.25 * pop_norm + 0.20 * (1 - access)
        + 0.15 * (1 - res_met) + 0.05 * (1 - days_norm),
        4,
    )

    return jsonify({
        "priority":        priority_label,
        "priority_index":  priority_idx,
        "priority_proba":  {PRIORITY_MAP[i]: round(p, 4) for i, p in enumerate(priority_proba)},
        "urgency_score":   urgency_score,
        "zone":            zone,
        "resources":       resources,
        "model_version":   "1.0.0",
    })


@app.route("/batch-optimize", methods=["POST"])
def batch_optimize():
    """
    Assign zone clusters to a list of pending requests.
    Body: { "requests": [ { "id": ..., "lat": ..., "lon": ... }, ... ] }
    """
    if not _models:
        return jsonify({"error": "Models not loaded"}), 503

    payload = request.get_json(force=True) or {}
    requests_list = payload.get("requests", [])

    if not requests_list:
        return jsonify({"assignments": []})

    coords = np.array([[r.get("lat", 20.0), r.get("lon", 78.0)] for r in requests_list])
    scaled = _models["coord_scaler"].transform(coords)
    zones  = _models["kmeans"].predict(scaled).tolist()

    # Cluster centroids in original coord space
    centers_scaled = _models["kmeans"].cluster_centers_
    centers = _models["coord_scaler"].inverse_transform(centers_scaled)

    assignments = []
    for req, zone in zip(requests_list, zones):
        assignments.append({
            "id":              req.get("id"),
            "zone":            int(zone),
            "zone_center_lat": round(float(centers[zone][0]), 4),
            "zone_center_lon": round(float(centers[zone][1]), 4),
        })

    return jsonify({"assignments": assignments, "n_zones": int(_models["kmeans"].n_clusters)})


@app.route("/model-stats")
def model_stats():
    """Return basic model metadata."""
    if not _models:
        return jsonify({"error": "Models not loaded"}), 503

    km = _models["kmeans"]
    unique, counts = np.unique(
        km.labels_ if hasattr(km, "labels_") else [], return_counts=True
    )

    return jsonify({
        "svm":    {"kernel": "rbf", "C": 10, "classes": list(PRIORITY_MAP.values())},
        "knn":    {"n_neighbors": 7, "weights": "distance", "outputs": RESOURCE_KEYS},
        "kmeans": {"n_clusters": int(km.n_clusters), "inertia": round(float(km.inertia_), 2)},
        "features": FEATURE_COLS,
    })


if __name__ == "__main__":
    load_models()
    app.run(host="0.0.0.0", port=5001, debug=False)
else:
    # When served by gunicorn
    load_models()
