#!/usr/bin/env bash
set -euo pipefail

PB_VERSION="0.25.9"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
mkdir -p "$BACKEND_DIR"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"

case "$ARCH" in
  x86_64|amd64) PB_ARCH="amd64" ;;
  arm64|aarch64) PB_ARCH="arm64" ;;
  *)
    echo "Unsupported architecture: $ARCH"
    exit 1
    ;;
esac

if [ "$OS" = "darwin" ]; then
  PB_OS="darwin"
elif [ "$OS" = "linux" ]; then
  PB_OS="linux"
else
  echo "Please download PocketBase manually for $OS from https://pocketbase.io/docs/"
  exit 1
fi

ZIP_NAME="pocketbase_${PB_VERSION}_${PB_OS}_${PB_ARCH}.zip"
URL="https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/${ZIP_NAME}"

if [ -x "$BACKEND_DIR/pocketbase" ]; then
  echo "PocketBase binary already exists at $BACKEND_DIR/pocketbase"
else
  echo "Downloading PocketBase v${PB_VERSION} (${PB_OS}/${PB_ARCH})..."
  curl -fsSL "$URL" -o "/tmp/$ZIP_NAME"
  unzip -o "/tmp/$ZIP_NAME" pocketbase -d "$BACKEND_DIR"
  rm -f "/tmp/$ZIP_NAME"
  chmod +x "$BACKEND_DIR/pocketbase"
  echo "Downloaded to $BACKEND_DIR/pocketbase"
fi

echo "Applying PocketBase migrations..."
"$BACKEND_DIR/pocketbase" migrate up --dir="$BACKEND_DIR/pb_data" --migrationsDir="$BACKEND_DIR/pb_migrations"

echo ""
echo "Setup complete! Start PocketBase with:"
echo "  npm run dev:backend"
