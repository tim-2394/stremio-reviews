FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=7100
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js handler.js letterboxd.js trakt.js ./
USER node
EXPOSE 7100
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:7100/manifest.json >/dev/null || exit 1
CMD ["node", "server.js"]
