# Node.js 26.13.1
FROM gcr.io/distroless/nodejs26-debian13:nonroot@sha256:1999add58ac3e8267655ac284abb7a518edd4bc39c2d41fa77beb50844421661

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
