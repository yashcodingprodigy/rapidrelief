# Rapid Relief – ML-Powered Disaster Resource Allocation System

A full-stack web application for coordinating emergency resources after natural disasters, featuring an ML pipeline (SVM, KNN, K-Means) for intelligent resource prioritization and allocation.

---

## Architecture

```
rapid-relief/
├── frontend/          React 18 + Tailwind CSS + Leaflet + Recharts
├── backend/           Node.js + Express + SQLite + Socket.io
└── ml-service/        Python + Flask + scikit-learn
```

**ML Pipeline (per request):**
1. **SVM (RBF kernel)** → priority classification: critical / high / medium / low
2. **KNN (k=7, distance-weighted)** → resource-need prediction (food, water, medical, rescue, shelter)
3. **K-Means (k=5)** → geographic zone assignment for supply-center routing

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 18 |
| npm | ≥ 9 |
| Python | ≥ 3.10 |
| pip | ≥ 23 |

---

## Quick Start

### 1. ML Service

```bash
cd ml-service

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Generate training data and train models (one-time)
python data/seed_training_data.py
python train_models.py

# Start the Flask service
python app.py
# → http://localhost:5001
```

### 2. Backend API

```bash
cd backend

# Install dependencies
npm install

# Seed the database (creates SQLite DB + sample data)
node utils/seed.js

# Start the server
npm run dev
# → http://localhost:4000
```

### 3. Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm start
# → http://localhost:3000
```

---

## Default Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@relief.org | password123 |
| Coordinator | priya@relief.org | password123 |
| Field Worker | field1@relief.org | password123 |

---

## API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login → JWT token |
| POST | `/api/auth/register` | Register new user |

### Disasters
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/disasters` | List disasters (filter: `?status=active&type=flood`) |
| POST | `/api/disasters` | Create disaster |
| PUT | `/api/disasters/:id` | Update disaster |

### Requests
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/requests` | List requests (filter: `?status=submitted&priority=critical`) |
| POST | `/api/requests` | Submit request → triggers ML pipeline |
| PATCH | `/api/requests/:id/status` | Advance status |
| GET | `/api/requests/stats` | Aggregate stats |

### Resources
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/resources` | List inventory (filter: `?center_id=&type=`) |
| GET | `/api/resources/summary` | Totals by type |
| PUT | `/api/resources/:id` | Update quantity |
| GET | `/api/resources/centers/list` | List supply centers |

### Allocations
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/allocations` | List allocations |
| POST | `/api/allocations` | Create allocation |
| PATCH | `/api/allocations/:id/status` | Update status (→ triggers inventory deduction on delivery) |
| POST | `/api/allocations/ml-optimize` | Run K-Means batch zone optimizer |

### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/overview` | Key metrics |
| GET | `/api/analytics/requests-by-day` | 30-day timeline |
| GET | `/api/analytics/priority-distribution` | Priority breakdown |
| GET | `/api/analytics/status-funnel` | Status conversion funnel |
| GET | `/api/analytics/resource-utilization` | Per-center, per-type utilization |

### ML Service (port 5001)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/predict` | Run full ML pipeline for a single request |
| POST | `/batch-optimize` | K-Means zone assignment for multiple requests |
| GET | `/model-stats` | Model metadata |
| GET | `/health` | Liveness probe |

---

## ML Model Details

### SVM Priority Classifier
- **Algorithm:** Support Vector Machine with RBF kernel
- **Features:** disaster_type_enc, population, damage_severity, accessibility, current_resources, days_since_disaster
- **Output:** critical / high / medium / low (with probability scores)
- **Training:** 300 synthetic records, 80/20 train-test split

### KNN Resource Predictor
- **Algorithm:** K-Nearest Neighbors (k=7, distance-weighted)
- **Wrapper:** MultiOutputRegressor (one KNN per resource type)
- **Outputs:** food_units, water_units, medical_kits, rescue_teams, shelter_units
- **Scaling:** StandardScaler on all features

### K-Means Zone Clusterer
- **Algorithm:** K-Means (k=5 clusters)
- **Features:** lat, lon (StandardScaler normalized)
- **Output:** Zone ID (0–4) + cluster centroid coordinates
- **Use:** Assigns pending requests to nearest supply zone for batch routing

---

## Real-time Events (Socket.io)

| Event | Payload | Trigger |
|-------|---------|---------|
| `request:created` | request object | New request submitted |
| `request:statusUpdated` | request object | Status changed |
| `disaster:created` | disaster object | New disaster added |
| `disaster:updated` | disaster object | Disaster updated |
| `resource:updated` | resource object | Inventory changed |
| `allocation:created` | allocation object | New allocation |
| `allocation:updated` | allocation object | Allocation status changed |

---

## Sample Data

The seed script creates:
- **5 users** (1 admin, 2 coordinators, 2 field workers)
- **5 active/recovering disasters** (floods, earthquake, cyclone)
- **5 supply centers** across major Indian cities
- **25 resource inventory records** (5 types × 5 centers)
- **55 resource requests** with realistic urgency scores
- **~90 allocation records** covering all status stages
- **300 ML training records** with synthetic feature-label pairs

---

## Environment Variables

### backend/.env
```
PORT=4000
JWT_SECRET=change-this-in-production
ML_SERVICE_URL=http://localhost:5001
NODE_ENV=development
```

### frontend/.env
```
REACT_APP_API_URL=http://localhost:4000/api
REACT_APP_SOCKET_URL=http://localhost:4000
```

### ml-service/.env
```
FLASK_APP=app.py
FLASK_ENV=development
PORT=5001
```

---

## Feature Highlights

- **Live updates** via Socket.io – new requests, status changes, inventory updates propagate instantly
- **Dark mode** – toggle via header; persists in localStorage
- **Role-based access** – field workers can submit, coordinators can allocate, admins have full control
- **ML pipeline fallback** – if the ML service is offline, requests still get reasonable default priority scores
- **Interactive map** – Leaflet map with disaster severity circles and request priority dots
- **Resource stock alerts** – visual warning when inventory drops below minimum threshold
