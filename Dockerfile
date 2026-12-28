# 1. Build the pages
FROM node:22-slim AS pages
WORKDIR /pages
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend .
RUN npm run build

# 2. The backend, with the programs that convert Office files and audio
FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-writer-nogui libreoffice-calc-nogui libreoffice-impress-nogui ffmpeg \
      fonts-liberation fonts-crosextra-carlito fonts-crosextra-caladea fonts-dejavu-core fonts-noto-core \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app app
COPY backend/samples samples
COPY --from=pages /pages/dist pages
RUN install -d -o nobody -g nogroup /data
ENV PAGES_DIR=/srv/pages DATA_DIR=/data LOG_DIR=/data/logs
USER nobody
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
