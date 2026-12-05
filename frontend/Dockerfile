# syntax=docker/dockerfile:1
# Frontend — Next.js + React + TypeScript sobre Node 22 LTS (D-13)
# NEXT_PUBLIC_* se inyecta en tiempo de BUILD (Next los incrusta en el bundle del navegador).

FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG NEXT_PUBLIC_API_URL=http://localhost:3000
ARG NEXT_PUBLIC_JWT_SECRET=cambia-este-secreto
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_JWT_SECRET=$NEXT_PUBLIC_JWT_SECRET

RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
# Next standalone escucha por defecto en HOSTNAME: sin esto se engancha a la
# IP del contenedor y ni el healthcheck (127.0.0.1) ni el navegador funcionan
ENV HOSTNAME=0.0.0.0

COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static

EXPOSE 3001
CMD ["node", "server.js"]
