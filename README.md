# NOVI DevOps 2025/11 - Les 3

Een Node.js API applicatie met PostgreSQL database voor het leren van Docker Compose.

## Wat ga je maken?

Een complete multi-container setup met:
- **Node.js Express API** - REST API voor berichten
- **PostgreSQL Database** - Data persistentie
- **Docker Compose** - Orchestratie van beide containers

## Opdracht Deel 1: Dockerfile Schrijven

### Instructies

Open `Dockerfile` en vul de TODO's aan. Je hebt nodig:

1. **Base image**: `node:18-alpine`
2. **Working directory**: `/app`
3. **Dependencies**: Kopieer `package*.json` en run `npm ci`
4. **Application code**: Kopieer alle bestanden
5. **Port**: `3000`
6. **Start command**: `node server.js`


### Testen

```bash
# Build de image
docker build -t novi-devops-2025-11-les-3 .

# Check of image bestaat
docker images | grep novi-devops-2025-11-les-3

# Test run (zonder database - zal falen op DB connectie, dat is OK)
docker run -p 3000:3000 novi-devops-2025-11-les-3

# Stop met Ctrl+C
```

## Opdracht Deel 2: docker-compose.yml Schrijven

### Instructies

Open `docker-compose.yml` en definieer twee services:

### Service 1: Database

```yaml
database:
  image: postgres:15
  environment:
    POSTGRES_PASSWORD: secret
    POSTGRES_DB: appdb
  volumes:
    - db-data:/var/lib/postgresql/data
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U postgres"]
    interval: 5s
    timeout: 5s
    retries: 5
```

### Service 2: App

```yaml
app:
  build: .
  ports:
    - "3000:3000"
  environment:
    DATABASE_URL: postgresql://postgres:secret@database:5432/appdb
    NODE_ENV: production
  depends_on:
    database:
      condition: service_healthy
```

### Volumes

```yaml
volumes:
  db-data:
```


## Opdracht Deel 3: Stack Starten en Testen

### Starten

```bash
# Start alle services
docker compose up -d

# Check status
docker compose ps

# Bekijk logs
docker compose logs

# Follow logs van app
docker compose logs -f app
```

### Testen in Browser

Open http://localhost:3000

Je zou een mooie homepage moeten zien! 🎉

### Test de API

```bash
# Health check
curl http://localhost:3000/health

# Database health
curl http://localhost:3000/health/db

# Alle messages (leeg in het begin)
curl http://localhost:3000/api/messages

# POST een message
curl -X POST http://localhost:3000/api/messages \
  -H "Content-Type: application/json" \
  -d '{"text":"Hallo vanuit Docker!"}'

# Check of het is opgeslagen
curl http://localhost:3000/api/messages

# Database info
curl http://localhost:3000/api/db/info
```

## Opdracht Deel 4: Data Persistentie Testen

### Test of data bewaard blijft

```bash
# POST een paar messages
curl -X POST http://localhost:3000/api/messages \
  -H "Content-Type: application/json" \
  -d '{"text":"Test bericht 1"}'

curl -X POST http://localhost:3000/api/messages \
  -H "Content-Type: application/json" \
  -d '{"text":"Test bericht 2"}'

# Check dat ze er staan
curl http://localhost:3000/api/messages

# Stop de stack
docker compose down

# Start opnieuw
docker compose up -d

# Check of data er nog is!
curl http://localhost:3000/api/messages
```

**Als je de berichten nog ziet dan werkt data persistentie!**

### Complete cleanup (inclusief data!)

```bash
# Stop en verwijder ALLES inclusief volumes
docker compose down -v

# Check volumes
docker volume ls
```

## Opdracht Deel 5: Docker Compose Management

### Nuttige Commands

```bash
# Services herstarten
docker compose restart

# Specifieke service herstarten
docker compose restart app

# Specifieke service stoppen
docker compose stop app

# Specifieke service starten
docker compose start app

# Rebuild zonder cache
docker compose build --no-cache

# Rebuild en restart
docker compose up -d --build

# Logs van specifieke service
docker compose logs database

# Laatste 50 log regels
docker compose logs --tail 50 app

# Container stats
docker compose ps

# Exec into container
docker compose exec app sh

# Exec into database
docker compose exec database psql -U postgres -d appdb
```

## Opdracht Deel 6: Networking Testen

### Test container networking

```bash
# Ga in de app container
docker compose exec app sh

# Test DNS resolution
ping database
# Dit werkt! Service naam = hostname

# Check environment variables
env | grep DATABASE

# Exit
exit

# Ga in database container
docker compose exec database psql -U postgres -d appdb

# Zie connecties
SELECT * FROM pg_stat_activity;

# Exit
\q
```

### Bekijk netwerk info

```bash
# Bekijk networks
docker network ls

# Inspect compose network
docker network inspect <project-name>_default

# Zie welke containers erin zitten + IP addresses
```

## Bonus Opdrachten

### 1. Environment Variabelen via .env file

```bash
# Kopieer .env.example naar .env
cp .env.example .env

# Pas docker-compose.yml aan
services:
  database:
    env_file: .env
  app:
    env_file: .env
```

### 2. Scaling (zonder port mapping)

```bash
# Verwijder port mapping van app service
# Voeg nginx toe als load balancer

# Scale app
docker compose up -d --scale app=3
```

### 3. Development met Hot Reload

Voeg bind mount toe voor development:

```yaml
app:
  build: .
  volumes:
    - ./server.js:/app/server.js  # Hot reload
  command: npm run dev  # Gebruikt nodemon
```

### 4. Multi-stage Dockerfile

Maak een geoptimaliseerde Dockerfile:

```dockerfile
# Stage 1: Dependencies
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

# Stage 2: Runtime
FROM node:18-alpine
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

### 5. Health Checks in Compose

```yaml
app:
  healthcheck:
    test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000/health"]
    interval: 30s
    timeout: 10s
    retries: 3
    start_period: 40s
```

## Troubleshooting

### Database connectie faalt

```bash
# Check of database healthy is
docker compose ps

# Check database logs
docker compose logs database

# Check DATABASE_URL environment variable
docker compose exec app env | grep DATABASE
```

### Port already in use

```bash
# Check welke containers draaien
docker ps

# Stop andere containers
docker stop <container-id>

# Of gebruik andere port
ports:
  - "3001:3000"
```

### Compose file errors

```bash
# Validate YAML syntax
docker compose config

# Check indentation (gebruik 2 spaces, geen tabs!)
```

### Build faalt

```bash
# Rebuild zonder cache
docker compose build --no-cache

# Check Dockerfile syntax
docker compose build --progress=plain
```

### Volume permission errors (Linux)

```bash
# Check user/group
docker compose exec app id

# Fix permissions
sudo chown -R $USER:$USER ./
```

## API Endpoints

### Health

- `GET /health` - Application health check
- `GET /health/db` - Database health check

### Messages

- `GET /api/messages` - Haal alle berichten op
- `POST /api/messages` - Maak nieuw bericht
    - Body: `{"text": "Je bericht"}`
- `GET /api/messages/:id` - Haal specifiek bericht op
- `DELETE /api/messages/:id` - Verwijder bericht

### Database

- `GET /api/db/info` - Database informatie


## Volgende Stappen

- Probeer eigen project met Docker Compose
- Experimenteer met meer services (Redis, nginx, etc)
- Lees Docker Compose docs: https://docs.docker.com/compose/
- Bekijk awesome-compose examples: https://github.com/docker/awesome-compose

## Tips

1. **Gebruik altijd named volumes** voor data persistentie
2. **Service names = DNS hostnames** in compose
3. **Health checks** voorkomen connectie problemen
4. **YAML is gevoelig voor indentation** - gebruik 2 spaces
5. **docker compose logs -f** is je beste vriend voor debugging

## Hulp Nodig?

- Tag de docent in breakout room
- Check de troubleshooting sectie hierboven
- Vraag medestudenten in chat vragen
