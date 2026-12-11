FROM node:24-alpine
WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server/ ./server/
RUN cd server && npm run build
ENV PORT=3001 DATABASE_PATH=/data/mutirao.db
EXPOSE 3001
CMD ["node", "server/dist/index.js"]
