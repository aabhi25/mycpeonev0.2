#!/bin/bash
set -e

export API_PORT=${API_PORT:-3000}
export PORT=${PORT:-5000}
export BASE_PATH=${BASE_PATH:-/}
export NODE_ENV=${NODE_ENV:-development}

echo "Building API server..."
cd artifacts/api-server
pnpm run build
echo "Starting API server on port $API_PORT..."
PORT=$API_PORT node --enable-source-maps ./dist/index.mjs &
API_PID=$!

cd ../..

echo "Starting frontend on port $PORT..."
cd artifacts/mycpe-one
PORT=$PORT BASE_PATH=$BASE_PATH pnpm run dev &
FRONTEND_PID=$!

# Wait for both processes
wait $API_PID $FRONTEND_PID
