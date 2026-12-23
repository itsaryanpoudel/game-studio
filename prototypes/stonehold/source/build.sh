#!/usr/bin/env bash
# Builds Stonehold into one self-contained HTML file (plus an artifact version).
set -euo pipefail
export LC_ALL=C
cd "$(dirname "$0")"
mkdir -p dist
JS=$(cat parts/js/*.js)
CSS=$(cat parts/style.css)
BODY=$(cat parts/body.html)
SEARCH='Stonehold is an original medieval real-time strategy game for iPad, played with touch. A seeded isometric world of rivers, fords, lakes, forests and hills under a fog of war. Choose one of four original houses, the Highland Clans, River Kingdom, Steppe Riders or Mountain Realm, each with its own roofs, banners, bonuses and elite Castle soldier. Villagers gather food, wood, gold and stone and build houses, mills, camps, farms, a Market to trade for gold, a Barracks, Archery Range, Stable, Blacksmith, Siege Workshop, University, a Monastery whose Monks heal and win enemies over, and a Castle. Advance through four ages that change how every building looks. Research better tools, weapons and armour, promote soldiers, drag out palisades and stone walls with gates you can lock, raise watch towers, and break enemy walls with rams, catapults and trebuchets. Knights, swordsmen and horse archers fight with arrows, javelins and stones under attack-move, patrol, stances and formations. Rival houses on Easy, Normal or Hard play by the same rules: they scout, build up, advance, counter your army, defend, retreat from lost fights and attack. Win by conquest, by keeping a Wonder standing for ten minutes, or by killing every rival King, with the map hidden, explored or fully visible from the start, then see the end screen with resources, kills, losses, villagers and an economy graph.'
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
