#!/usr/bin/env bash
# Generates the game's sound effects with the ElevenLabs Sound Effects API.
# Needs ELEVENLABS_API_KEY in .env. Run from the repo root: bash scripts/make-sounds.sh
set -euo pipefail
cd "$(dirname "$0")/.."
KEY=$(grep -E '^ELEVENLABS_API_KEY=' .env | cut -d= -f2-)
[ -n "$KEY" ] || { echo "Put ELEVENLABS_API_KEY=... in .env first"; exit 1; }
mkdir -p public/sounds

make() { # name, seconds, prompt
  echo "generating $1..."
  curl -sS -f -X POST "https://api.elevenlabs.io/v1/sound-generation" \
    -H "xi-api-key: $KEY" -H "Content-Type: application/json" \
    -d "{\"text\": \"$3\", \"duration_seconds\": $2, \"prompt_influence\": 0.6}" \
    --output "public/sounds/$1.mp3"
}

make start 3 "Formula One cars launching off the start line, engines screaming at full revs, roaring past"
make cheer 2.5 "Grandstand crowd at a motor race erupting in a loud cheer"
make screech 1.5 "Race car tires screeching and skidding onto gravel and grass"
make finish 4 "Huge race crowd cheering and air horns as the winner crosses the finish line"
ls -la public/sounds
