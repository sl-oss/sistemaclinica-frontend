FROM node:22-bookworm-slim

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8787
ENV PUPPETEER_SKIP_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
ENV PDF_CHROME_NO_SANDBOX=true

RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend-dte

COPY backend-dte/package*.json ./

RUN npm ci --omit=dev

COPY --chown=node:node backend-dte/src ./src
COPY --chown=node:node backend-dte/scripts ./scripts
COPY --chown=node:node backend-dte/schemas ./schemas
COPY --chown=node:node backend-dte/fonts ./fonts

COPY --chown=node:node src/shared/documentos /app/src/shared/documentos

RUN mkdir -p generated secrets && chown node:node generated secrets

USER node

RUN node scripts/build-document-pdf.mjs

EXPOSE 8787

CMD ["node", "src/server.mjs"]
