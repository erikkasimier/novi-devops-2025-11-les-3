FROM node:18-alpine AS dependencies
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

# Stage 2: Runtime
FROM node:18-alpine
WORKDIR /app

# Kopieer node_modules van dependencies stage
COPY --from=dependencies /app/node_modules ./node_modules

# Kopieer package files en applicatie code
COPY package*.json ./
COPY server.js ./

EXPOSE 3000

CMD ["node", "server.js"]