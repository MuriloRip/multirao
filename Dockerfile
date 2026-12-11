# Mutirão — uma só imagem: backend (Fastify + SQLite) servindo o
# frontend compilado na mesma porta (3001). Sem chave de IA, o app usa
# o gerador local de rascunhos. Nada aqui custa nada: a imagem roda
# localmente, num PC, ou em qualquer host Docker gratuito.

# --- 1. Frontend (React + Vite) ---
FROM node:24-alpine AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# --- 2. Backend (TypeScript -> dist) ---
FROM node:24-alpine AS server-build
WORKDIR /app/server
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/ ./
RUN npm run build

# --- 3. Imagem final (só dependências de produção) ---
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_PATH=/data/mutirao.db
ENV CLIENT_DIST=/app/client/dist
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force
COPY --from=server-build /app/server/dist ./server/dist
COPY --from=client-build /app/client/dist ./client/dist
EXPOSE 3001
CMD ["node", "server/dist/index.js"]
