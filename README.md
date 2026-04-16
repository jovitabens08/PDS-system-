# PDS Intelligence Hub
### Food Distribution & Public Distribution System Analysis Platform

A Django + MongoDB web application for analyzing India's Public Distribution System (PDS) — identifying inefficiencies, leakage, and regional disparities in food grain distribution.

**SDG Alignment:** SDG 2 (Zero Hunger) · SDG 1 (No Poverty)

---

## Features

- **Dashboard** — KPI summary, state-wise allocation vs offtake, grain distribution, multi-year trends
- **Reports** — FCI stock analysis, beneficiary coverage, ePoS adoption, ONORC transactions
- **Correlation** — Scatter plots + Pearson r for poverty/literacy vs PDS efficiency
- **Alerts** — Ranked inefficiency alerts with actionable policy recommendations
- **REST API** — All chart data served via clean JSON endpoints

---

## Tech Stack

| Layer      | Technology                          |
|------------|-------------------------------------|
| Backend    | Python 3.11 · Django 4.2            |
| Database   | MongoDB (via djongo)                |
| Frontend   | HTML5 · CSS3 · Vanilla JS           |
| Charts     | Chart.js 4.4                        |
| Fonts      | Google Fonts (DM Sans, DM Mono)     |
| Static     | WhiteNoise                          |
| Server     | Gunicorn                            |

---

## Local Setup

### 1. Clone the repository
```bash
git clone https://github.com/your-username/pds-hub.git
cd pds-hub
```

### 2. Create and activate virtual environment
```bash
python -m venv venv

# Linux / macOS
source venv/bin/activate

# Windows
venv\Scripts\activate
```

### 3. Install dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure environment variables
```bash
cp .env.example .env
# Edit .env with your MongoDB URI and Django secret key
```

Generate a Django secret key:
```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

### 5. Start MongoDB
```bash
# Local MongoDB
mongod --dbpath /data/db

# Or use MongoDB Atlas — set MONGODB_URI in .env
```

### 6. Apply migrations
```bash
python manage.py migrate
```

### 7. Seed the database with PDS data
```bash
python manage.py seed_data
```
This inserts ~13,500 realistic records covering 15 states × 5 years × 12 months × 3 grain types.

### 8. Collect static files
```bash
python manage.py collectstatic --noinput
```

### 9. Run development server
```bash
python manage.py runserver
```

Visit: **http://127.0.0.1:8000**

---

## Project Structure

```
pds_project/
├── pds_project/
│   ├── settings.py         # Django settings
│   ├── urls.py             # Root URL config
│   └── wsgi.py             # WSGI entrypoint
│
├── dashboard/
│   ├── models.py           # MongoDB models (StateDistribution, FCIStock, BeneficiaryData)
│   ├── views.py            # Page views + REST API endpoints
│   ├── urls.py             # App URL routing
│   ├── apps.py
│   ├── management/
│   │   └── commands/
│   │       └── seed_data.py   # Database seeder
│   │
│   ├── templates/dashboard/
│   │   ├── base.html          # Sidebar + topbar layout
│   │   ├── index.html         # Main dashboard
│   │   ├── reports.html       # Analytical reports
│   │   ├── correlation.html   # Correlation analysis
│   │   └── alerts.html        # Inefficiency alerts
│   │
│   └── static/dashboard/
│       ├── css/main.css        # Full UI stylesheet
│       └── js/
│           ├── main.js         # Shared utilities (API, formatting, Pearson r)
│           ├── dashboard.js    # Dashboard charts
│           ├── reports.js      # Reports charts
│           ├── correlation.js  # Scatter + radar charts
│           └── alerts.js       # Alert cards + charts
│
├── requirements.txt
├── Procfile                # Gunicorn (Heroku/Railway)
├── runtime.txt             # Python version
├── .env.example            # Environment template
├── .gitignore
└── README.md
```

---

## API Endpoints

| Endpoint                       | Description                          |
|-------------------------------|--------------------------------------|
| `GET /api/kpi/`               | Overall KPI summary                  |
| `GET /api/state-distribution/`| Per-state allocation vs offtake      |
| `GET /api/trend/`             | Multi-year trend data                |
| `GET /api/grain-breakup/`     | Rice/wheat/coarse breakdown          |
| `GET /api/leakage/`           | State-wise leakage rates             |
| `GET /api/correlation/`       | Poverty/literacy vs efficiency       |
| `GET /api/fci-stock/`         | FCI central stock data               |
| `GET /api/beneficiary/`       | Beneficiary + SDG stats              |
| `GET /api/alerts/`            | Inefficiency alerts with recs        |
| `GET /api/entitlement/`       | Per-capita entitlement vs receipt    |

**Query params** (all endpoints):
- `year` — e.g. `2023-24` (default)
- `grain` — `all` | `rice` | `wheat` | `coarse`

---

## MongoDB Models

### StateDistribution
Stores monthly grain distribution data per state:
- `state`, `district`, `fiscal_year`, `month`, `grain_type`
- `allocation_mt`, `offtake_mt` (metric tonnes)
- `population`, `beneficiaries`, `fps_count`
- `poverty_rate`, `literacy_rate`

### FCIStock
FCI central stock levels:
- `fiscal_year`, `month`, `grain_type`
- `opening_stock_mt`, `procurement_mt`, `pds_release_mt`
- `closing_stock_mt`, `buffer_norm_mt`

### BeneficiaryData
Beneficiary census per state:
- `aay_households`, `phh_households`, `nfsa_coverage_pct`
- `epos_enabled_fps`, `total_fps`, `onorc_transactions`
- `sdg1_index`, `sdg2_index`

---

## Deployment

### Railway (recommended — free tier)

```bash
# Install Railway CLI
npm install -g @railway/cli

railway login
railway init
railway add mongodb

# Set environment variables in Railway dashboard:
# SECRET_KEY, DEBUG=False, ALLOWED_HOSTS, MONGODB_URI

railway up
```

### Heroku

```bash
heroku create pds-hub
heroku addons:create mongolab  # or use Atlas

heroku config:set SECRET_KEY=your-secret-key
heroku config:set DEBUG=False
heroku config:set ALLOWED_HOSTS=pds-hub.herokuapp.com

git push heroku main
heroku run python manage.py migrate
heroku run python manage.py seed_data
heroku run python manage.py collectstatic --noinput
```

### VPS / Ubuntu Server

```bash
# Install system deps
sudo apt update && sudo apt install python3-pip python3-venv nginx -y

# Clone and setup
git clone https://github.com/your-username/pds-hub.git /var/www/pds-hub
cd /var/www/pds-hub
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Configure .env, run migrations, seed, collectstatic (see Local Setup)

# Gunicorn systemd service
sudo nano /etc/systemd/system/pds-hub.service
# [paste service config below]

sudo systemctl enable pds-hub && sudo systemctl start pds-hub
```

**Gunicorn systemd service** (`/etc/systemd/system/pds-hub.service`):
```ini
[Unit]
Description=PDS Hub Django Application
After=network.target

[Service]
User=www-data
Group=www-data
WorkingDirectory=/var/www/pds-hub
EnvironmentFile=/var/www/pds-hub/.env
ExecStart=/var/www/pds-hub/venv/bin/gunicorn pds_project.wsgi --workers 3 --bind unix:/run/pds-hub.sock --log-file -
Restart=always

[Install]
WantedBy=multi-user.target
```

**Nginx config** (`/etc/nginx/sites-available/pds-hub`):
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location /static/ {
        alias /var/www/pds-hub/staticfiles/;
    }

    location / {
        include proxy_params;
        proxy_pass http://unix:/run/pds-hub.sock;
    }
}
```

---

## Git Workflow

```bash
# Initial setup
git init
git add .
git commit -m "Initial commit: PDS Intelligence Hub"

# Create GitHub repo and push
git remote add origin https://github.com/your-username/pds-hub.git
git branch -M main
git push -u origin main

# Feature development
git checkout -b feature/new-analysis
# ... make changes ...
git add .
git commit -m "feat: add district-level drill-down analysis"
git push origin feature/new-analysis
# Open Pull Request on GitHub

# Deployment update
git checkout main
git pull origin main
python manage.py migrate
python manage.py collectstatic --noinput
sudo systemctl restart pds-hub
```

---

## Data Sources

| Source | Description |
|--------|-------------|
| [OGD India](https://data.gov.in) | Open Government Data — PDS statistics |
| [FCI](https://fci.gov.in) | Food Corporation of India — stock & procurement data |
| [Census of India](https://censusindia.gov.in) | Population, poverty, literacy |
| [NFSA Portal](https://nfsa.gov.in) | Beneficiary and FPS data |

---

## License

MIT License — free to use, modify, and distribute.
