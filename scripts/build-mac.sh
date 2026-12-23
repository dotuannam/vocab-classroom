#!/usr/bin/env bash
set -euo pipefail

echo "=== Vocab Classroom â€” macOS Build Script ==="

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Lá»—i: Script nÃ y pháº£i cháº¡y trÃªn mÃ¡y macOS (Apple Silicon hoáº·c Intel)."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "Lá»—i: ChÆ°a cÃ i Node.js. CÃ i Ä‘áº·t tá»« https://nodejs.org hoáº·c: brew install node"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
cd "$PROJECT_DIR"

echo "1/3 Äang cÃ i Ä‘áº·t thÆ° viá»‡n..."
npm install

echo "2/3 Äang kiá»ƒm tra & biÃªn dá»‹ch á»©ng dá»¥ng..."
npm test

echo "3/3 Äang Ä‘Ã³ng gÃ³i Vocab Classroom cho macOS (.dmg & .zip)..."
npm run electron:build:mac

echo ""
echo "HoÃ n táº¥t! Tá»‡p cÃ i Ä‘áº·t macOS náº±m trong thÆ° má»¥c: $PROJECT_DIR/release/"
ls -lh "$PROJECT_DIR/release/"*.dmg "$PROJECT_DIR/release/"*.zip 2>/dev/null || true
