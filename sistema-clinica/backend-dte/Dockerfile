FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir secrets && chown node:node secrets
COPY --chown=node:node src ./src
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node schemas ./schemas
COPY --chown=node:node fonts ./fonts
USER node
EXPOSE 8787
CMD ["node","src/server.mjs"]
