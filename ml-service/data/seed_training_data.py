"""
Generate synthetic training data for ML models.
Run once to create training datasets.
"""
import numpy as np
import pandas as pd
import os

np.random.seed(42)

DISASTER_TYPES = {"earthquake": 0, "flood": 1, "cyclone": 2, "wildfire": 3, "tsunami": 4}
PRIORITY_LABELS = {0: "low", 1: "medium", 2: "high", 3: "critical"}

def generate_historical_allocations(n=300):
    """Generate historical disaster request + allocation records."""
    records = []
    for _ in range(n):
        disaster_type = np.random.choice(list(DISASTER_TYPES.keys()))
        population = np.random.randint(500, 500_000)
        damage_severity = np.random.uniform(0.1, 1.0)          # 0-1 scale
        accessibility = np.random.uniform(0.1, 1.0)            # 1=fully accessible
        current_resources = np.random.uniform(0.0, 0.8)        # fraction of need met
        lat = np.random.uniform(8.0, 37.0)                     # India bounding box
        lon = np.random.uniform(68.0, 97.0)
        days_since_disaster = np.random.randint(0, 30)

        # Derive priority score deterministically so the model has a real signal
        urgency = (
            0.35 * damage_severity
            + 0.25 * (population / 500_000)
            + 0.20 * (1 - accessibility)
            + 0.15 * (1 - current_resources)
            + 0.05 * (1 - days_since_disaster / 30)
        )
        noise = np.random.normal(0, 0.05)
        urgency = np.clip(urgency + noise, 0, 1)

        if urgency >= 0.75:
            priority = 3   # critical
        elif urgency >= 0.50:
            priority = 2   # high
        elif urgency >= 0.25:
            priority = 1   # medium
        else:
            priority = 0   # low

        # Resource needs (units) – scale with population and severity
        food_units    = int(population * damage_severity * 0.8 * np.random.uniform(0.8, 1.2))
        water_units   = int(population * damage_severity * 1.2 * np.random.uniform(0.8, 1.2))
        medical_kits  = int(population * damage_severity * 0.05 * np.random.uniform(0.8, 1.2))
        rescue_teams  = max(1, int(population * damage_severity * 0.0001 * np.random.uniform(0.8, 1.2)))
        shelter_units = int(population * damage_severity * 0.3 * np.random.uniform(0.8, 1.2))

        records.append({
            "disaster_type":     disaster_type,
            "disaster_type_enc": DISASTER_TYPES[disaster_type],
            "population":        population,
            "damage_severity":   round(damage_severity, 3),
            "accessibility":     round(accessibility, 3),
            "current_resources": round(current_resources, 3),
            "days_since_disaster": days_since_disaster,
            "lat":               round(lat, 4),
            "lon":               round(lon, 4),
            "priority":          priority,
            "priority_label":    PRIORITY_LABELS[priority],
            "urgency_score":     round(urgency, 4),
            "food_units":        food_units,
            "water_units":       water_units,
            "medical_kits":      medical_kits,
            "rescue_teams":      rescue_teams,
            "shelter_units":     shelter_units,
        })
    return pd.DataFrame(records)


if __name__ == "__main__":
    os.makedirs(os.path.dirname(__file__) or ".", exist_ok=True)
    df = generate_historical_allocations(300)
    out_path = os.path.join(os.path.dirname(__file__), "historical_allocations.csv")
    df.to_csv(out_path, index=False)
    print(f"Saved {len(df)} records to {out_path}")
    print(df["priority_label"].value_counts())
