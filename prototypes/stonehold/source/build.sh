#!/usr/bin/env bash
# Builds Stonehold into one self-contained HTML file (plus an artifact version).
set -euo pipefail
export LC_ALL=C
cd "$(dirname "$0")"
mkdir -p dist
JS=$(cat parts/js/*.js)
CSS=$(cat parts/style.css)
BODY=$(cat parts/body.html)
SEARCH='Stonehold is an original medieval real-time strategy game for iPad, played with touch. A seeded isometric world of rivers, fords, lakes, forests and hills under a fog of war. Villagers gather food, wood, gold and stone, build houses, mills, camps, farms, a Barracks, an Archery Range and a Stable, and repair what is damaged. Train militia, spearmen, archers, skirmishers and scouts; fight with arrows and javelins, attack-move, patrol, stances, formations and four army buttons. Buildings burn, smoke and collapse; villagers shelter in the Town Hall, which shoots arrows.'
{
  printf '%s\n' '<!doctype html>' '<html lang="en">' '<head>' '<meta charset="utf-8">'
  printf '%s\n' '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'
  printf '%s\n' '<meta name="apple-mobile-web-app-capable" content="yes">' '<meta name="mobile-web-app-capable" content="yes">'
  printf '%s\n' '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">' '<meta name="apple-mobile-web-app-title" content="Stonehold">'
  printf '%s\n' '<meta name="format-detection" content="telephone=no">' '<meta name="theme-color" content="#1a110a">'
  printf '%s\n' '<title>Stonehold</title>' '<style>' "$CSS" '</style>' '</head>' '<body>' "$BODY" '<script>' "$JS" '</script>' '</body>' '</html>'
} > dist/index.html
{
  printf '%s\n' '<title>Stonehold</title>' '<meta name="claude:viewport-fit-sides" content="cover">'
  printf '<meta name="claude:search" content="%s">\n' "$SEARCH"
  printf '%s\n' '<style>' "$CSS" '</style>' "$BODY" '<script>' "$JS" '</script>'
} > dist/stonehold.html
wc -c dist/index.html dist/stonehold.html
