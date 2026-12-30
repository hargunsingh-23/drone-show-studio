# Google Cloud Production Setup & Least-Privilege IAM Checklist

## 1. GCS Bucket (Direct 100 MB+ Signed Uploads)
```bash
export PROJECT_ID="proverbial-ship-r4flp"
export REGION="asia-south1"
export BUCKET="${PROJECT_ID}-drone-uploads"

gcloud storage buckets create "gs://${BUCKET}" \
  --project="${PROJECT_ID}" \
  --location="${REGION}" \
  --uniform-bucket-level-access

gcloud storage buckets update "gs://${BUCKET}" \
  --cors-file=infra/gcp/cors.json \
  --lifecycle-file=infra/gcp/lifecycle.json
```

## 2. Least-Privilege Service Account & IAM Roles
```bash
export SA_NAME="drone-studio-api"
export SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud iam service-accounts create "${SA_NAME}" \
  --project="${PROJECT_ID}" \
  --display-name="Drone Show Studio API"

# Scoped bucket object admin (temp uploads + cutouts)
gcloud storage buckets add-iam-policy-binding "gs://${BUCKET}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/storage.objectAdmin"

# Allow V4 signed URL generation via IAM Credentials signBlob
gcloud iam service-accounts add-iam-policy-binding "${SA_EMAIL}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/iam.serviceAccountTokenCreator"

# Cloud SQL client (when attaching PostgreSQL)
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/cloudsql.client"

# Secret Manager access for DATABASE_URL / API secrets
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/secretmanager.secretAccessor"
```

## 3. Cloud Run Deploy (High-Memory CV Mode)
```bash
gcloud run deploy drone-show \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --source=./backend \
  --service-account="${SA_EMAIL}" \
  --memory=2Gi \
  --cpu=2 \
  --timeout=300 \
  --allow-unauthenticated \
  --set-env-vars="MAX_UPLOAD_MB=100,GCP_PROJECT_ID=${PROJECT_ID},GCS_UPLOAD_BUCKET=${BUCKET}"
```

## 4. Database Schema
Apply `backend/db/schema.sql` against your Cloud SQL PostgreSQL instance to create `templates`, `drone_shows`, `generation_jobs`, and `export_history`.
