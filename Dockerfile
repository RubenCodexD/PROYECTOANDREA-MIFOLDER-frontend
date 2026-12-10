# Imagen del frontend de Mi Folder: construye la página y la entrega con nginx.
# Variable obligatoria al ejecutar: BACKEND_URL (por ejemplo https://mifolder-api.onrender.com, sin "/" al final).

# Paso 1: construir la página (carpeta dist).
FROM node:24-slim AS construir
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Paso 2: nginx entrega dist y reenvía /api al backend.
FROM nginx:stable-alpine
# NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 le da a nginx el DNS del contenedor (para "resolver").
ENV PORT=8080 NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=construir /app/dist /usr/share/nginx/html
