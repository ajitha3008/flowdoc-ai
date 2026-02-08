# FlowDoc AI - AWS App Runner Deployment Guide

## Prerequisites

- AWS Account with App Runner access
- AWS CLI configured locally
- Docker Desktop installed
- ECR repository created

## Architecture

- **Framework:** Next.js 14 (App Router, standalone output)
- **Database:** Supabase (PostgreSQL + Auth + Storage)
- **AI:** Anthropic Claude API
- **Container:** Node.js 20 Alpine, multi-stage Docker build
- **Port:** 8080

## Environment Variables

| Variable | Type | Required At |
|----------|------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Plain text | Build + Runtime |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Plain text | Build + Runtime |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Runtime |
| `ANTHROPIC_API_KEY` | Secret | Runtime |

> `NEXT_PUBLIC_*` variables are baked into the client-side JS at build time via Docker build args AND must be set as runtime env vars in App Runner.

## Build & Push

### 1. Build the Docker Image

**Important:** Always use `--platform linux/amd64` (see [Troubleshooting - ARM64 Architecture](#1-arm64-architecture-mismatch)).

```bash
source .env && docker build \
  --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="$NEXT_PUBLIC_SUPABASE_URL" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="$NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  -t flowdoc-ai .
```

### 2. Test Locally

```bash
docker run -p 8080:8080 --env-file .env flowdoc-ai
# Visit http://localhost:8080/api/health
```

### 3. Push to ECR

```bash
# Authenticate
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com

# Tag and push (use a version tag, not just latest)
docker tag flowdoc-ai:latest <account-id>.dkr.ecr.us-east-1.amazonaws.com/flowdoc-ai:v3
docker push <account-id>.dkr.ecr.us-east-1.amazonaws.com/flowdoc-ai:v3
```

## App Runner Configuration

| Setting | Value |
|---------|-------|
| **Source** | Amazon ECR |
| **Image Tag** | Use a specific version tag (e.g. `v3`) |
| **Port** | 8080 |
| **vCPU** | 1 vCPU |
| **Memory** | 2 GB |
| **Health check protocol** | HTTP |
| **Health check path** | `/api/health` |
| **Health check interval** | 10-12 seconds |
| **Health check timeout** | 5-10 seconds |
| **Healthy threshold** | 1 |
| **Unhealthy threshold** | 5 |
| **Start command** | Leave blank (defined in Dockerfile) |

## Post-Deployment

1. Update Supabase Auth settings with your App Runner URL
2. Test authentication flow (signup/login)
3. Verify API endpoints (`/api/generate`, `/api/upload`)
4. Configure custom domain if needed

---

## Troubleshooting

### 1. ARM64 Architecture Mismatch

**Symptom:** Health check fails. No application logs appear in CloudWatch at all. Container crashes instantly.

**Cause:** Docker on Apple Silicon Macs (M1/M2/M3/M4) builds `linux/arm64` images by default. AWS App Runner only runs `linux/amd64` (x86_64). The container crashes immediately before writing any logs.

**How to verify:**
```bash
docker inspect flowdoc-ai:latest --format '{{.Architecture}}'
# If output is "arm64", this is the problem
```

**Fix:** Always build with the `--platform` flag:
```bash
docker build --platform linux/amd64 ...
```

---

### 2. HOSTNAME Override by App Runner

**Symptom:** Application logs show the app starts successfully (`Ready in 78ms`) but health check still fails. The `Local` URL shows an internal hostname like `http://ip-10-1-56-132.ec2.internal:8080` instead of `http://0.0.0.0:8080`.

**Cause:** App Runner injects its own `HOSTNAME` environment variable (set to the EC2 instance's internal hostname). Next.js standalone server reads `process.env.HOSTNAME` to determine the bind address. Setting `ENV HOSTNAME="0.0.0.0"` in the Dockerfile gets overridden by App Runner at runtime, so the server binds to a specific internal IP instead of all interfaces.

**Fix:** Use shell form in the Dockerfile CMD to set HOSTNAME at runtime, which overrides App Runner's injected value:

```dockerfile
# DON'T do this (gets overridden by App Runner):
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]

# DO this instead (sets HOSTNAME at runtime, overriding App Runner):
CMD HOSTNAME=0.0.0.0 node server.js
```

---

### 3. Missing Supabase Environment Variables at Build Time

**Symptom:** Docker build fails during `next build` with error:
```
Error: Missing Supabase environment variables.
Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
```

**Cause:** Next.js pre-renders pages at build time. Pages using the Supabase client throw an error when `NEXT_PUBLIC_*` variables are not available during the build.

**Fix:** Pass them as Docker build arguments:
```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL="your-url" \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY="your-key" \
  ...
```

The Dockerfile converts these to env vars in the builder stage:
```dockerfile
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
```

---

### 4. Insufficient Memory (OOM Kill)

**Symptom:** Health check fails. No application logs in CloudWatch. Container appears to crash silently.

**Cause:** Next.js requires at least ~500MB to start. The default App Runner tier of 0.25 vCPU / 0.5 GB is not enough.

**Fix:** Set resources to at least **1 vCPU / 2 GB** in App Runner service configuration.

---

### 5. Missing `public/` Directory

**Symptom:** Docker build fails with:
```
COPY --from=builder /app/public ./public: not found
```

**Cause:** The `public/` directory doesn't exist in the project, but the Dockerfile tries to copy it.

**Fix:** Create the directory:
```bash
mkdir -p public && touch public/.gitkeep
```

---

### 6. Finding Application Logs

App Runner has three types of logs in CloudWatch:

| Log Stream | What It Shows |
|-----------|---------------|
| `events` | Service lifecycle events (deploy, health check status) |
| `deployment/...` | Image pull/push operations |
| **Application logs** (separate section in App Runner console) | Actual Node.js stdout/stderr |

To find application logs:
1. Go to App Runner console > your service > **Logs** tab
2. Scroll down past "Event logs" and "Deployment logs"
3. Look for the **"Application logs"** section
4. Or in CloudWatch: `/aws/apprunner/<service-name>/<id>/application`

> If no application logs exist at all, the container is crashing before Node.js starts. Check for architecture mismatch (#1) or OOM (#4).
