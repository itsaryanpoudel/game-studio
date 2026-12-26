# Stonehold · Ninja Quest — Real Survival

Status: **agreed design, not built yet.** Nothing goes live until the owner says "merge".
Applies to **Ninja Quest only**. Ninja Survival (the wave mode) and the kingdom game are unchanged.
All plant, animal and illness names are original to this game.

## 1. Overview

Ninja Quest becomes a real survival game. The ninja must eat a balanced diet, drink, sleep, keep warm and
treat wounds and illnesses, all in one life. Food and medicine come from 50 plants and 20 animals that are
hard to get. Cures are made by mixing plants and animal parts with different cooking methods. Which plant
does what is reshuffled in every new journey, so each journey is a fresh, dangerous unknown that the player
learns by tasting, watching animals, asking healers and finding notes.

## 2. Player Fantasy

"I am alone in a wild land with my wits and my ninja arts." Every hunt, every night in the open and every
berry eaten is a choice with weight. The pride comes from knowledge earned the hard way: reading tracks,
approaching against the wind, curing your own fever with a tea you worked out yourself.

## 3. Detailed Rules

### 3.1 Agreed decisions

| Topic | Decision |
|---|---|
| Difficulty | Real survival: neglecting needs kills you |
| Death | **One life.** The journey ends and its save is deleted |
| Team | Partners are extra lives: when your ninja dies a living partner takes over. Every death is permanent |
| Day length | About **12 minutes** per day (today 6 minutes: `QCFG.dayLen` 360 to 720) |
| Speed | Back to normal running speed (half of today's) plus a **sprint** that uses stamina |
| Plant properties | **Reshuffled every new journey**; names and looks always the same |
| Old saves | Asked once: switch to survival rules, or keep the old rules |
| Extras | Skills, morale, carry weight, tool wear, honey and bees, tamed dog or hawk: all in |

### 3.2 Bars

Health, Ki (as now), plus **Hunger, Thirst, Sleep, Warmth, Stamina, Morale**.

- Low Hunger or Thirst: slower movement, Ki stops refilling. Empty: health drains.
- Low Sleep: blurred edges and slower mini-games. Empty: you collapse where you stand.
- Low Warmth: shivering view, stamina drains. Empty: health drains (hypothermia).
- Morale: falls when alone at night, hungry or hurt; rises with fire, good food, a flute tune at camp,
  company. Low morale weakens strikes and arts.

### 3.3 Nutrition

| Nutrient | Sources | Lacking for 1 to 2 days |
|---|---|---|
| Protein | meat, fish, eggs, nuts, insects | weaker strikes, slow healing |
| Fat | fatty meat, nuts, fish oil | cold quickly, low energy |
| Energy | roots, grains, fruit, honey | stamina drains fast |
| Vitamins | fruit, greens, herbs | pale sickness: bleeding gums, more infections |
| Minerals | salt licks, seaweed, liver, bone broth | cramps, slow Ki |

A balanced day gives **Well Fed** (faster healing, more Ki). Days of meat only cause sickness.

### 3.4 Plants (50)

Every plant has a land, a place, a season or time, and a difficulty. Lands: Green Valley (GV),
Misty Swamp (MS), Red Canyon (RC), Snowy Peaks (SP), Shadow Lands (SL).

**Food (15)**

| Plant | Land | Where / when | Why it is hard |
|---|---|---|---|
| Moonpear | GV | tall trees | climbing mini-game |
| Sunfig | GV | high branches | birds strip it by noon |
| Valley Cress | GV | stream banks | grows among Wolfcress |
| Bitter Yam | GV | underground | dig with a tool; raw it gives stomach ache |
| Rain Morel | GV, MS | forest floor, after rain only | gone in hours; Gravecap twin |
| Bog Lotus Root | MS | in the water | leeches while digging |
| Honeyreed | MS | reed beds | bees nest in it |
| Wild Rice Grass | MS | shallows | slow harvest, little each time |
| Ember Plum | RC | thorn shrubs | thorns cut hands |
| Stonenut | RC | cliff trees | crack mini-game; Bloodplum twin nearby |
| Pine Kernel | SP | tall pines | climbing in the cold |
| Snowberry | SP | under snow | dig; Shadeberry twin |
| Frostcap | SP | after snowfall | only for one day |
| Duskmelon | SL | vines | ripe only at dusk |
| Glowgrape | SL | night, glows | monsters roam at night; Witchgrape twin |

**Medicine (15)** — what each does is reshuffled every journey (see 3.7).
Silverleaf, Redvein Moss, Ghostbell, Cloudroot, Ironbark, Bearpaw Fern, Stillwater Reed, Spiritmint,
Ashflower, Dragonscale Lichen, Tigerclaw Vine, Dreamcup, Kingsalt Weed, Featherwort, Cranecrest.
Rare ones grow on cliff edges, deep in the swamp, or only in one season.

**Poison look-alikes (10)** — each looks almost like a safe plant. Which of each pair is the poisonous one
is also reshuffled every journey.
False Moonpear (Moonpear), Gravecap (Rain Morel), Bloodplum (Ember Plum), Wolfcress (Valley Cress),
Mire Lotus (Bog Lotus Root), Snakefig (Sunfig), Shadeberry (Snowberry), Hollowroot (Cloudroot),
Mourningbell (Ghostbell), Witchgrape (Glowgrape).

**Useful (10)**

| Plant | Use |
|---|---|
| Hempvine | fibre: rope, bandages, snares |
| Pitch Pine | resin: torches, glue, waterproofing |
| Lathergrass | soap: cleans wounds, lowers infection |
| Bluedye Shrub | dye, trade goods |
| Flintgrass | dry tinder for fire |
| Paper Reed | journal pages, bandage wraps |
| Waxberry | wax: candles, salve base |
| Iron Thorn | fish hooks, needles for stitching |
| Bamboo | water containers, arrows, building |
| Cotton Puff | warm lining, soft bandages |

### 3.5 Animals (20)

Animals sense the ninja by **scent** (approach against the wind), **sound** (crouch to move quietly) and
**sight**. A wounded animal flees, leaving a **blood trail** to track. Predators hunt the ninja.
Cooking meat attracts them.

| Animal | Land | Behaviour | Parts |
|---|---|---|---|
| Rabbit | GV | flees fast, zig-zags | lean meat, fur |
| Pheasant | GV | bursts into flight | meat, feathers (arrows), eggs |
| Squirrel | GV, SP | climbs out of reach | small meat, fur |
| River Fish (3 kinds) | rivers, lakes | fishing mini-game | meat, oil, bones |
| Frog | MS | hides in water | lean meat, skin (medicine) |
| Marsh Snake | MS | bites when stepped near | meat, venom (antivenom), skin |
| Deer | GV | herd, alert, keen nose | meat, hide, antler, sinew, liver |
| Crane | MS | wary, flies off | meat, feathers |
| Wild Boar | GV, MS | charges when hurt | fatty meat, hide, tusks |
| Badger | GV | fights fiercely if cornered | fatty meat, fur |
| Wild Goat | RC, SP | cliffs, kicks | meat, milk, hide, horn |
| Wild Dog | RC | packs of 3, chases | meat, hide |
| Wolf | SP | packs at night, hunts you | meat, warm fur, fangs |
| Mountain Bear | SP | guards caves, very strong | lots of fatty meat, bear fat (salve), bile, fur |
| Giant Elk | SP | rare, huge, gores | huge meat yield, hide, antler |
| Mountain Tiger | RC, SP | ambush from cover | meat, pelt, claws |
| Cave Lizard | RC | hides in rocks, tail breaks off | meat, scales |
| Giant Salamander | MS | river bottom, slippery | meat, slime (medicine) |
| Spirit Stag | SL | appears once a season, glows | rare meat (big Ki), spirit antler |
| Thunder Bird | SL, RC | storms only, dives | meat, storm feathers (arrows) |

Hunting methods: spear, bow and arrows, snares, pit traps, fish traps, fishing rod.

### 3.6 Body chart

A **Body** button opens a full-body chart (front and back) with 10 areas: head, eyes, neck, chest, stomach,
left arm and hand, right arm and hand, left leg and foot, right leg and foot. Problems show on the chart
and are felt in play. Untreated problems get worse.

| # | Problem | Area | Felt in play | If untreated |
|---|---|---|---|---|
| 1 | Cut | any | slow health loss | infection |
| 2 | Deep bleeding wound | any | fast health loss, blood drops | collapse |
| 3 | Broken arm | arm | weak strike, no bow | stays broken |
| 4 | Broken leg | leg | limping, no sprint | stays broken |
| 5 | Sprained ankle | foot | slower run | heals slowly |
| 6 | Burn | any | pain, slow healing | infection |
| 7 | Frostbite | hands, feet | clumsy mini-games | lost toes or fingers (permanent weakness) |
| 8 | Fever | whole body | shaking view | delirium, health loss |
| 9 | Infected wound | any | pain, fever starts | fever, then blood poisoning |
| 10 | Stomach ache | stomach | food fills less | food poisoning |
| 11 | Food poisoning | stomach | vomiting, thirst drops fast | dehydration |
| 12 | Snake venom | bitten area | swelling, slow movement | paralysis, death |
| 13 | Spider bite | bitten area | numb area | fever |
| 14 | Head injury | head | dizzy, stumbling | blackouts |
| 15 | Eye injury | eyes | blurred screen | partial blindness |
| 16 | Chest cough | chest | stamina capped | chest sickness |
| 17 | Chill (hypothermia) | whole body | shivering, slow | death |
| 18 | Heatstroke | head | blurred, thirst drops | collapse |
| 19 | Worms (raw meat) | stomach | food fills less | weakness |
| 20 | Poison-leaf rash | arms, legs | itching, slow mini-games | infection |

### 3.7 Cures: mixing

**Properties** (hidden): Binding (stops bleeding), Cooling, Warming, Cleansing, Numbing, Soothing,
Strengthening, Toxic.

- Medicine plants carry 1 to 2 properties, **reshuffled every journey** (from the world seed).
- Animal parts have **fixed** properties: fat is a salve base and Warming; bone broth is Strengthening;
  bile is strongly Cleansing but Toxic; snake venom, dried and mixed, makes antivenom; liver gives vitamins
  and minerals.
- **Methods (8):** raw, crushed (paste put on the body part), boiled (tea or broth), roasted, smoked,
  dried (powder), fermented, salve (herbs plus fat). The method changes strength and how it is used
  (eaten or put on the area).
- Each problem needs a certain mix of properties. Any recipe that reaches the mix works, so cures can be
  found in many ways. Too much Toxic, or the wrong property (Warming on a fever), makes it worse.

**Finding out what plants do**
1. **Taste a tiny bit:** reveals one property; small risk with poisons.
2. **Watch animals:** deer eat it, so it is safe; a sick animal rubbing on it is a hint of medicine.
3. **Village healer:** trade meat or coins for a hint or a whole recipe.
4. **Notes** in chests and abandoned camps: one plant's secret for this journey.

Everything learned goes into the **survival journal**, with the player's own notes.

### 3.8 Camp, tools, fire

- Chop trees (rhythm mini-game) for wood. Build **lean-to, then hut, then cabin**, plus fire pit,
  bed, storage box, drying rack, smoking rack, garden and beehive.
- **Tools** (stone, then iron): axe, knife, spear, bow, digging stick, fishing rod, gourd, torch, needle.
  Better tools make mini-games easier. Tools **wear out** and need repairing.
- A **lit campfire keeps monsters away** at night but needs wood to stay lit. Sleeping in a shelter is safe;
  sleeping in the open risks an attack.

### 3.9 Food handling

- Raw meat rots in about 2 days. Drying, smoking and salting preserve it. Honey keeps food fresh.
- **Cooking mini-game:** take it off the fire at the right moment: raw, perfect or burnt.
  Perfect gives a bonus.
- **Water:** rivers and lakes can make you sick unless you boil the water; wells are safe; rain can be
  collected. The gourd carries 3 drinks.

### 3.10 More systems (all agreed)

- **Skills** that improve with practice: Hunting, Herbalism, Cooking, Medicine, Crafting.
- **Carry weight:** a heavy bag slows you.
- **Honey and bees:** honey heals wounds and preserves food; stings hurt.
- **Tamed companion:** a hunting dog (tracks prey) or a hawk (spots animals and plants).
- **Seasons:** spring, summer, autumn, winter, a few days each. Winter has little food and harsh cold.
- **Trading** in villages: sell meat, hides, honey and dye; buy salt, seeds, cloth and iron tools.
- **Animal tracks** on the ground lead to prey and danger.
- **Partners eat** from your bag; a hungry partner fights worse.
- **Ninja arts help survive:** Fire lights fires, Water fills the gourd, Wind dries meat, Stone Wall builds
  shelter walls, the Spirit Fox hunts for you.
- **First-night tutorial:** the old teacher shows chopping, building, fire and cooking.

### 3.11 Mini-games

All are **one-thumb tap-timing** games, playable while holding the run stick: throw, chop, climb, dig,
crack, cook, fish, stitch (wounds).

### 3.12 How to Play library (so the player never gets stuck)

A large in-game library opened from a **Book** button (and from the pause menu), readable at any time.

- **Chapters:** First steps; Bars and needs; Food and nutrition; Water; Plants (all 50 with pictures,
  where they grow, how to get them, their poisonous twin); Animals (all 20 with pictures, land, behaviour,
  how to hunt them, what they give); Body and illnesses (all 20 problems: signs, what happens if untreated,
  which *properties* cure them); Mixing and the 8 methods; Camp and building; Tools; Fire and sleep;
  Mini-games (how each works, with a short animation); Seasons and weather; Trading; Skills; Partners;
  Ninja arts (all 27); Story and lands; One-life rules.
- **Search box** and an A to Z index.
- Pages use plain words, a picture, and a "Try this" tip.
- **"I'm stuck" button:** looks at the current situation (hungry, no food in the bag, night, a wound, lost)
  and opens the right page with the next step, e.g. "You are bleeding: you need a Binding cure. Plants you
  know that bind: Silverleaf."
- **Context tips:** the first time something happens (first wound, first rot, first night), a small tip
  appears with a link to its page.
- The library teaches *how to find out* what plants do; it never reveals this journey's shuffled
  properties, except those the player has already learned (shown from the journal).
- Built up in every phase: each phase adds its own pages.

## 4. Formulas

- Need drain per second = `1 / (dayLen × daysToEmpty)`. Starting values: Hunger empties in 1 day,
  Thirst in 0.6 days, Sleep in 1.5 days, at `dayLen = 720` s.
- Speed = `base × (sprint ? 1.6 : 1) × (1 − 0.4 × lowNeeds) × (1 − weightOver × 0.5) × injuryFactor`.
- Nutrient stores: each 0 to 100, fall 50 per day; `deficient` when below 20 for 12 in-game hours.
- Cure: each problem lists needed properties, e.g. Infected wound = Cleansing ≥ 2 and Cooling ≥ 1.
  Recipe strength = sum of ingredient properties × method factor (crushed 1.0 on the area, boiled 1.2
  eaten, salve 1.5 on the area, dried 0.8). Toxic ≥ 2 harms.
- Plant shuffle: `properties = shuffle(PROPERTY_SETS, hash(worldSeed, 'herbs'))`.

## 5. Edge Cases

- Ninja dies while partners live: the next partner takes over at the same spot; the dead one is gone for good.
- Last team member dies: journey over screen, save deleted, return to the menu.
- Old journey loaded: ask once (survival rules or old rules); survival starts with full bars and a basic bag.
- Asleep when attacked: wake instantly with a short stun.
- Food in the bag keeps rotting while the ninja sleeps or fast-travels.
- Mixing with an unknown plant is allowed (that is how you learn), with the risk.
- iPad page reload: the autosave keeps everything; one-life is not lost by reloading (no save scumming:
  the save is written before any risky result shows).

## 6. Dependencies

Quest world (`03m_quest.js`, `02b_quest_map.js`): lands, villages, day and night. Party (`03n_quest_party.js`):
takeover on death. Arts (`03l_ninja_skills.js`). Drawing (`05b`, `05c`). UI (`07b`, `07d`, `07e`).
Save (`Quest.save` / `apply`, versioned to v3). 3D figures for new animals (`04f`, `04g`).

## 7. Tuning Knobs

`dayLen`; days-to-empty for each need; nutrient fall rate; rot time; sprint multiplier and stamina cost;
animal sense ranges; plant respawn times; mini-game sweet-spot sizes (per tool tier); trading prices;
season length; carry limit.

## 8. Acceptance Criteria

- A new journey starts with one life, 12-minute days, normal speed and all six survival bars shown.
- Ignoring food or water kills the ninja within about 2 in-game days; a partner takes over; the last death
  deletes the save.
- Two journeys from different seeds give different plant properties; names and looks stay the same.
- All 50 plants and 20 animals can be found, and each has a difficulty described above.
- The Body button shows all 20 problems in their areas; each changes play as listed and worsens if untreated.
- At least one valid cure exists for every problem in every journey (checked by test over 100 seeds).
- All mini-games can be played with one thumb while the run stick is held.
- The library has a page for every plant, animal, problem, method, tool, building, mini-game and art; search finds each; "I'm stuck" gives a useful next step in every test situation.
- Ninja Survival and the kingdom game behave exactly as before.

## Build phases

1. Body: speed and sprint, the bars, one life and partner rules, old-save choice, 12-minute day.
2. Water and foraging: drinking, gourd, boiling; the 50 plants; tasting; journal; sickness and poison.
3. Hunting: 20 animals with senses, tracks and blood trails; spear, bow, traps; parts; rotting.
4. Camp: chopping, tools and wear, shelters and camp buildings, fire, safe sleep, carry weight.
5. Medicine and kitchen: body chart, 20 problems, mixing and 8 methods, cooking and fishing mini-games.
Every phase also adds its pages to the How to Play library (3.12).

6. World: the "I'm stuck" button and library search, nutrition balance, seasons, trading, healer, notes, honey, companion, arts for survival,
   skills, morale, tutorial; balance; tests; then merge when the owner says so.
