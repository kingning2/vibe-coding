FROM node:22-alpine AS build
WORKDIR /app/admin
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app/admin
COPY --from=build --chown=node:node /app/admin/package.json /app/admin/package-lock.json ./
COPY --from=build --chown=node:node /app/admin/node_modules ./node_modules
COPY --from=build --chown=node:node /app/admin/dist ./dist
COPY --chown=node:node server ./server
COPY --chown=node:node vite.config.mjs ./vite.config.mjs
EXPOSE 5178
USER node
CMD ["npm", "run", "preview"]
