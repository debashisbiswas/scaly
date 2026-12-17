# syntax = docker/dockerfile:1

# Built from the repo root so the workspace lockfile is available:
#   fly deploy . --config apps/server/fly.toml --dockerfile apps/server/Dockerfile

ARG NODE_VERSION=24.21.0
FROM node:${NODE_VERSION}-slim

LABEL fly_launch_runtime="Node.js"

WORKDIR /app
ENV NODE_ENV="production"

# npm needs every workspace's package.json to validate the lockfile, but only
# the server's dependencies are installed.
COPY package.json package-lock.json ./
COPY apps/mobile/package.json apps/mobile/
COPY apps/server/package.json apps/server/
RUN npm ci --workspace @scaly/server --omit=dev

COPY apps/server/src apps/server/src
COPY apps/server/drizzle apps/server/drizzle

WORKDIR /app/apps/server
EXPOSE 3000
CMD [ "npm", "run", "start" ]
