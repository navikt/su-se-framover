# Node.js 24.22.3
FROM gcr.io/distroless/nodejs24-debian13:nonroot@sha256:675c532423b908f9e56f9d60a4e62309b63cd2a3175acb90a46b96f7ee68e121

ENV NODE_ENV=production
ENV PORT=8080
ENV FRONTEND_DIR=/app/frontend

COPY dist ${FRONTEND_DIR}
COPY server/dist /app/server
COPY server/package.json /app/server/package.json
COPY server/node_modules /app/server/node_modules

WORKDIR /app/server

EXPOSE ${PORT}

CMD ["index.js"]
