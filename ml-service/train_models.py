"""
Train and persist all ML models:
  - SVM  → priority classification (critical / high / medium / low)
  - KNN  → resource-need prediction (food, water, medical, rescue, shelter)
  - K-Means → zone clustering for supply-center assignment
"""
import os
import sys
import numpy as np
import pandas as pd
import joblib
from sklearn.svm import SVC
from sklearn.neighbors import KNeighborsRegressor
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, mean_absolute_error
from sklearn.multioutput import MultiOutputRegressor

DATA_PATH   = os.path.join(os.path.dirname(__file__), "data", "historical_allocations.csv")
MODELS_DIR  = os.path.join(os.path.dirname(__file__), "models")

FEATURE_COLS = [
    "disaster_type_enc", "population", "damage_severity",
    "accessibility", "current_resources", "days_since_disaster",
]
RESOURCE_TARGETS = ["food_units", "water_units", "medical_kits", "rescue_teams", "shelter_units"]


def load_or_generate_data():
    if not os.path.exists(DATA_PATH):
        print("Training data not found – generating …")
        sys.path.insert(0, os.path.dirname(__file__))
        from data.seed_training_data import generate_historical_allocations
        df = generate_historical_allocations(300)
        os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
        df.to_csv(DATA_PATH, index=False)
    return pd.read_csv(DATA_PATH)


def train_svm(df, scaler):
    """SVM for priority classification."""
    X = scaler.transform(df[FEATURE_COLS])
    y = df["priority"]

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    clf = SVC(kernel="rbf", C=10, gamma="scale", probability=True, random_state=42)
    clf.fit(X_train, y_train)

    preds = clf.predict(X_test)
    print("\n=== SVM Priority Classifier ===")
    print(classification_report(y_test, preds,
          target_names=["low", "medium", "high", "critical"]))
    return clf


def train_knn(df, scaler):
    """KNN multi-output regressor for resource-need prediction."""
    X = scaler.transform(df[FEATURE_COLS])
    y = df[RESOURCE_TARGETS].values

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    knn = MultiOutputRegressor(KNeighborsRegressor(n_neighbors=7, weights="distance"))
    knn.fit(X_train, y_train)

    preds = knn.predict(X_test)
    print("\n=== KNN Resource Need Predictor ===")
    for i, col in enumerate(RESOURCE_TARGETS):
        mae = mean_absolute_error(y_test[:, i], preds[:, i])
        print(f"  {col:20s}  MAE = {mae:.1f}")
    return knn


def train_kmeans(df, n_clusters=5):
    """K-Means clustering on (lat, lon) for zone assignment."""
    coords = df[["lat", "lon"]].values
    coord_scaler = StandardScaler()
    coords_scaled = coord_scaler.fit_transform(coords)

    km = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
    km.fit(coords_scaled)
    print(f"\n=== K-Means Zone Clustering (k={n_clusters}) ===")
    unique, counts = np.unique(km.labels_, return_counts=True)
    for z, c in zip(unique, counts):
        print(f"  Zone {z}: {c} samples")
    return km, coord_scaler


def main():
    os.makedirs(MODELS_DIR, exist_ok=True)
    df = load_or_generate_data()
    print(f"Loaded {len(df)} training records.")

    # Shared feature scaler
    scaler = StandardScaler()
    scaler.fit(df[FEATURE_COLS])
    joblib.dump(scaler, os.path.join(MODELS_DIR, "feature_scaler.pkl"))

    svm_model = train_svm(df, scaler)
    joblib.dump(svm_model, os.path.join(MODELS_DIR, "svm_classifier.pkl"))

    knn_model = train_knn(df, scaler)
    joblib.dump(knn_model, os.path.join(MODELS_DIR, "knn_regressor.pkl"))

    km_model, coord_scaler = train_kmeans(df)
    joblib.dump(km_model,     os.path.join(MODELS_DIR, "kmeans_zones.pkl"))
    joblib.dump(coord_scaler, os.path.join(MODELS_DIR, "coord_scaler.pkl"))

    print("\nAll models saved to", MODELS_DIR)


if __name__ == "__main__":
    main()
