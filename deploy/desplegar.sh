#!/usr/bin/env bash
# Despliega (o redespliega) la API de TACO en el VPS. Idempotente.
#   Copiar el código:  git archive HEAD | ssh vps 'mkdir -p ~/taco && tar -x -C ~/taco'
#   En el servidor:    cd ~/taco && bash deploy/desplegar.sh [--semilla]
# --semilla: además carga permisos y los datos del entorno de pruebas (sin mesas).
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f deploy/.env ]; then
  echo "Falta deploy/.env (copiar deploy/.env.ejemplo y completar)." >&2
  exit 1
fi
set -a; . ./deploy/.env; set +a

export TAG="$(date +%Y%m%d%H%M%S)"
echo "== Construyendo taco-api:$TAG"
docker build -f deploy/Dockerfile.api -t "taco-api:$TAG" .

echo "== Desplegando stack taco"
docker stack deploy -c deploy/stack.yml taco --with-registry-auth=false

echo "== Esperando la API"
for i in $(seq 1 60); do
  if docker service ps taco_taco-api --filter desired-state=running --format '{{.CurrentState}}' | grep -q Running; then
    CONT="$(docker ps -q -f name=taco_taco-api -f ancestor=taco-api:$TAG | head -1)"
    if [ -n "$CONT" ] && docker exec "$CONT" node -e "fetch('http://localhost:3020/api/v1/salud').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"; then
      echo "API lista ($CONT)"; break
    fi
  fi
  sleep 5
done

if [ "${1:-}" = "--semilla" ]; then
  CONT="$(docker ps -q -f name=taco_taco-api -f ancestor=taco-api:$TAG | head -1)"
  echo "== Semilla (permisos) y datos de pruebas en $CONT"
  docker exec "$CONT" npx tsx prisma/semilla.ts
  docker exec -e ADMIN_CLAVE_PRUEBAS="${ADMIN_CLAVE_PRUEBAS:-}" "$CONT" npx tsx prisma/pruebas.ts
fi

# Imágenes viejas (deja las 2 últimas)
docker images taco-api --format '{{.Tag}}' | sort -r | tail -n +3 | xargs -r -I{} docker rmi "taco-api:{}" >/dev/null 2>&1 || true
echo "== Listo: https://${DOMINIO_API}/api/v1/salud"
