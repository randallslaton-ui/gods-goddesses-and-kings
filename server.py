#!/usr/bin/env python3
"""
Gods, Goddesses & Kings — Official Chicago Superhero Streaming, 5-Game Arcade,
Live Community Chat & Paid VIP Membership Portal Server.
Zero external pip dependencies required (Python 3.10+ stdlib only).
"""
import base64
import hashlib
import hmac
import http.cookies
import json
import mimetypes
import os
import queue
import re
import secrets
import sqlite3
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
DATA_DIR = os.environ.get("GGK_DATA_DIR") or ("/var/data" if os.path.isdir("/var/data") else BASE_DIR)
DB_PATH = os.environ.get("GGK_DB_PATH", os.path.join(DATA_DIR, "ggk_portal.db"))
UPLOADS_HERO_DIR = os.path.join(DATA_DIR, "uploads", "heroes") if DATA_DIR != BASE_DIR else os.path.join(PUBLIC_DIR, "uploads", "heroes")
UPLOADS_SOCIAL_DIR = os.path.join(DATA_DIR, "uploads", "social") if DATA_DIR != BASE_DIR else os.path.join(PUBLIC_DIR, "uploads", "social")

# Existing Franchise Asset Roots (prefers bundled public/games/* when deployed to 24/7 cloud!)
PREP_ROOT = os.environ.get("GGK_ASSET_ROOT", r"C:\Users\randa\.gemini\antigravity\scratch\superhero-comic-prep")
CARTOON_DIR = os.path.join(BASE_DIR, "episodes") if os.path.isdir(os.path.join(BASE_DIR, "episodes")) else os.path.join(PREP_ROOT, "cartoon-studio")
SKY_HERO_DIR = os.path.join(PUBLIC_DIR, "games", "sky-hero-3d") if os.path.isdir(os.path.join(PUBLIC_DIR, "games", "sky-hero-3d")) else os.path.join(PREP_ROOT, "chicago-sky-hero-3d")
KOMBAT_DIR = os.path.join(PUBLIC_DIR, "games", "kombat-arena") if os.path.isdir(os.path.join(PUBLIC_DIR, "games", "kombat-arena")) else os.path.join(PREP_ROOT, "fighting-game")

# Optional external cloud video URLs (e.g. Cloudflare R2 / S3 / direct MP4 URLs when deployed 24/7)
EPISODE_CLOUD_URLS = {}
_ep_cfg = os.path.join(BASE_DIR, "episodes_config.json")
if os.path.isfile(_ep_cfg):
    try:
        with open(_ep_cfg, "r", encoding="utf-8") as _ef:
            EPISODE_CLOUD_URLS = json.load(_ef)
    except Exception:
        EPISODE_CLOUD_URLS = {}

# Load optional .env file
env_path = os.path.join(BASE_DIR, ".env")
if os.path.exists(env_path):
    with open(env_path, "r", encoding="utf-8") as ef:
        for line in ef:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

PORT = int(os.environ.get("PORT", "8080"))
HOST = os.environ.get("HOST", "0.0.0.0")
SITE_URL = os.environ.get("SITE_URL", f"http://localhost:{PORT}").rstrip("/")
PUBLIC_CANONICAL_URL = os.environ.get("SITE_URL", "https://godsgoddessesandkings.com").rstrip("/")
INDEXNOW_KEY = "ggkchicago2026indexnow7777"
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "").strip()
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "").strip()
PRINTFUL_API_TOKEN = os.environ.get("PRINTFUL_API_TOKEN", "").strip()
PRINTFUL_STORE_ID = os.environ.get("PRINTFUL_STORE_ID", "19313295").strip()
PRINTFUL_AUTO_CONFIRM = os.environ.get("PRINTFUL_AUTO_CONFIRM", "1").strip().lower() not in ("0", "false", "no")
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "").strip()
FACEBOOK_APP_ID = os.environ.get("FACEBOOK_APP_ID", "").strip()
FACEBOOK_APP_SECRET = os.environ.get("FACEBOOK_APP_SECRET", "").strip()
OAUTH_STATES = {}  # state_token -> (provider, expires_at)
OAUTH_LOCK = threading.Lock()
ADMIN_PIN = os.environ.get("ADMIN_PIN", "7777").strip()
ADMIN_TOKENS = set()

VALID_HERO_AVATARS = {
    "king": {"name": "The King Jr.", "img": "/assets/heroes/king.jpg", "color": "#fbbf24"},
    "rakesha": {"name": "Rakesha", "img": "/assets/heroes/rakesha.jpg", "color": "#22d3ee"},
    "goddess_tt": {"name": "The Goddess TT", "img": "/assets/heroes/goddess_tt.jpg", "color": "#c084fc"},
    "ice_eli": {"name": "Kid Ice God Eli", "img": "/assets/heroes/ice_eli.jpg", "color": "#38bdf8"},
    "super_elias": {"name": "Super God Elias", "img": "/assets/heroes/super_elias.jpg", "color": "#8b5cf6"},
    "lucky7": {"name": "Baby God Lucky #7", "img": "/assets/heroes/lucky7.jpg", "color": "#10b981"},
}

CHAT_CHANNELS = [
    {"id": "chicago-heroes", "name": "#chicago-heroes", "desc": "General fan chat & Chicago hero talk", "vip_only": False},
    {"id": "co-op-squad", "name": "#co-op-squad", "desc": "Share CHI-XXXX room codes for 6-Player Co-Op!", "vip_only": False},
    {"id": "episode-watch-party", "name": "#episode-watch-party", "desc": "React to Season 1 & upcoming 3D episodes!", "vip_only": False},
    {"id": "royal-vip-lounge", "name": "#royal-vip-lounge", "desc": "Exclusive Royal VIP & Founding King lounge 👑", "vip_only": True},
]

# Official VIP Unlock Codes (work immediately with itch.io receipts or promo grants)
VIP_CODES = {
    "CHITOWN-GOLDGODS": ("founder", "Founding King Lifetime VIP"),
    "GGK-FOUNDINGKING": ("founder", "Founding King Lifetime VIP"),
    "CHITOWN-ALLHEROES": ("vip_lifetime", "Royal Lifetime VIP"),
    "GGK-ROYALVIP": ("vip_monthly", "Royal VIP Member"),
    "CHITOWN-COINS2500": ("vip_monthly", "Royal VIP Member (Starter)"),
}

MEMBERSHIP_PLANS = {
    "vip_monthly": {
        "id": "vip_monthly",
        "name": "Royal VIP Monthly",
        "price_cents": 499,
        "price_display": "$4.99 / mo",
        "mode": "subscription",
        "interval": "month",
        "perks": [
            "Stream ALL Full Season 1 Episodes (Ep 1–6) + Early 3D Episode Drops",
            "Exclusive Gold Crown 👑 VIP Badge & #royal-vip-lounge Chat Access",
            "Instant In-Game VIP Codes for Windy City Heroes 3D",
            "Priority Leaderboard Gold Highlight across all 5 Games",
        ],
    },
    "vip_lifetime": {
        "id": "vip_lifetime",
        "name": "Lifetime Hero VIP Pass",
        "price_cents": 999,
        "price_display": "$9.99 once",
        "mode": "payment",
        "interval": None,
        "perks": [
            "Pay ONCE — Forever VIP Access (No Monthly Bill!)",
            "All Full Episodes + Future 3D CGI Episodes 5–50 Early Access",
            "All 3 Windy City Heroes 3D VIP Unlock Codes Included",
            "Gold Crown 👑 Badge + #royal-vip-lounge Access",
        ],
    },
    "founder": {
        "id": "founder",
        "name": "Founding King Pass",
        "price_cents": 1499,
        "price_display": "$14.99 once",
        "mode": "payment",
        "interval": None,
        "perks": [
            "Everything in Lifetime Hero VIP Pass Forever",
            "Your Name Listed in Upcoming Episode End Credits!",
            "Exclusive Purple-Gold FOUNDING KING Chat Crown",
            "Direct Support for the Chicago Family Superhero Studio",
        ],
    },
}

EPISODES = [
    {
        "ep": 1, "season": 1, "title": "An Epic Turn of Events", "free": True,
        "duration": "2:15", "accent": "#167DF0", "badge": "FREE EPISODE",
        "synopsis": "Lord Umbra tears open a rift over downtown Chicago; the family heroes awaken their powers and unite to save the city.",
        "thumb": "/assets/cover_hero.jpg?v=wc1",
    },
    {
        "ep": 2, "season": 1, "title": "The Crown of Stars", "free": True,
        "duration": "2:10", "accent": "#7A28C8", "badge": "FREE EPISODE",
        "synopsis": "The family flies into orbit on Rakesha's prism wings to battle Lord Umbra's Shadow Titan—and the legendary Crown of Stars chooses Baby God Lucky #7!",
        "thumb": "/assets/heroes/lucky7.jpg",
    },
    {
        "ep": 3, "season": 1, "title": "The Crystal Citadel", "free": False,
        "duration": "2:55", "accent": "#2588B8", "badge": "ROYAL VIP",
        "synopsis": "The Silver Empress traps the heroes inside a blinding Mirror Labyrinth for Relic #2: The Gauntlet of Storms—until Lucky #7 shatters the illusion!",
        "thumb": "/assets/heroes/rakesha.jpg",
    },
    {
        "ep": 4, "season": 1, "title": "The Volcano of Thunder", "free": False,
        "duration": "3:05", "accent": "#D44818", "badge": "ROYAL VIP",
        "synopsis": "On Mount Pyre, Kid Ice God Eli freezes an entire lava waterfall while Super God Elias blasts the Magma Dragon to claim Relic #3: The Boots of Starlight.",
        "thumb": "/assets/heroes/ice_eli.jpg",
    },
    {
        "ep": 5, "season": 1, "title": "The Shadow Fortress (3D Edition!)", "free": False,
        "duration": "2:59", "accent": "#981C38", "badge": "NEW 3D EDITION • VIP",
        "synopsis": "NOW IN 3D! Lord Umbra invades downtown Chicago with Relic #4 and steals the Crown—until The King Jr. unlocks his True Royal Awakening alongside The Goddess TT & all six heroes!",
        "thumb": "/assets/ep5_3d_thumb.jpg",
    },
    {
        "ep": 6, "season": 1, "title": "The Five Relics Unite — Season 1 Finale", "free": False,
        "duration": "3:15", "accent": "#C88A14", "badge": "SEASON FINALE • VIP",
        "synopsis": "All five relics unite over Chicago in an explosive finale against the Eclipse Colossus—while the Golden Dragon Sovereign awakens for Season 2!",
        "thumb": "/assets/heroes/king.jpg",
    },
]

GAMES = [
    {
        "id": "sky-hero-3d",
        "title": "Windy City Heroes 3D: Rise of the Heroes",
        "genre": "3D WebGL Flight Shooter • 6-Player Co-Op",
        "badge": "FLAGSHIP 3D",
        "url": "/games/sky-hero-3d/",
        "thumb": "/assets/cover_hero.jpg?v=wc1",
        "desc": "Soar in full 3D over Chicago's Willis Tower & Lake Michigan! 6 playable heroes, 6-player online co-op, 3D Space Warship bosses & 21 embedded movie scenes.",
    },
    {
        "id": "lakefront-runner",
        "title": "Chicago Lake Shore Turbo 3D: Police Chase",
        "genre": "3D Street Racing & Police Chase",
        "badge": "STREET CHASE 3D",
        "url": "/games/lakefront-runner/",
        "thumb": "/assets/heroes/ice_eli.jpg",
        "desc": "PURE STREET RACING — NO OBSTACLE MINES! Battle 5 rival drivers wheel-to-wheel, turn on 🚓 Police Chase mode (flashing sirens, Heat levels & Takedowns), or drive the Chicago PD Interceptor yourself!",
    },
    {
        "id": "kombat-arena",
        "title": "Gods, Goddesses & Kings: Champions Arena HD",
        "genre": "UPGRADED! Next-Gen Arena Spotlights & Bloom FX",
        "badge": "HD FIGHTING",
        "url": "/games/kombat-arena/",
        "thumb": "/assets/heroes/king.jpg",
        "desc": "UPGRADED with volumetric stadium spotlights, glossy floor reflections, fighter glow auras, bloom hit-sparks & embedded movie cutscenes!",
    },
    {
        "id": "bean-defense",
        "title": "Chicago Tower Blitz 3D: Millennium Park TD",
        "genre": "3D Card-Draft & Road-Maze Tower Defense",
        "badge": "TOWER BLITZ 3D",
        "url": "/games/bean-defense/",
        "thumb": "/assets/heroes/lucky7.jpg",
        "desc": "Build & extend your own 3D road maze, draft 3 Power Cards after every wave, deploy & merge rotating 3D hero turrets (★ to ★★★★), battle Air Drones & call Orbital Airstrikes!",
    },
    {
        "id": "starlight-match",
        "title": "Shadow Titan Gem Blast",
        "genre": "30-Board Match-3 Boss Puzzle Campaign",
        "badge": "30 BOARDS",
        "url": "/games/starlight-match/",
        "thumb": "/assets/heroes/goddess_tt.jpg",
        "desc": "30 handcrafted Match-3 boss boards! Beat the Hero Rescue Countdown Timer before your trapped Chicago Hero falls — break Shadow Ice, dodge Boss Freezes & build Striped, Nova & Prism combos!",
    },
    {
        "id": "lucky-sky-jump",
        "title": "Lucky #7's Windy City Jump",
        "genre": "NEW! Vertical Rooftop Platform Jumper",
        "badge": "NEW JUMPER",
        "url": "/games/lucky-sky-jump/",
        "thumb": "/assets/heroes/lucky7.jpg",
        "desc": "Bounce Baby God Lucky #7 past Willis Tower to the stars! Grab Golden 7 Stars, bounce off Super-Springs & stomp Shadow Drones!",
    },
    {
        "id": "prism-wing-dash",
        "title": "Rakesha's Prism Wing Dash",
        "genre": "NEW! High-Speed Aerial Wing Runner",
        "badge": "NEW FLYER",
        "url": "/games/prism-wing-dash/",
        "thumb": "/assets/heroes/rakesha.jpg",
        "desc": "Soar over Lake Michigan with Rakesha's prism wings! Collect crystals and unleash Prism Wind Bursts to smash Shadow Rift Towers!",
    },
    {
        "id": "hero-memory-match",
        "title": "Chicago Superhero Memory Match",
        "genre": "3-Level Family Card Challenge",
        "badge": "BRAIN GAME",
        "url": "/games/hero-memory-match/",
        "thumb": "/assets/logos/logo_ggk_chicago.jpg",
        "desc": "Match all 6 Chicago Family Heroes & 5 Villains across Easy (12), Hero (16), and Cosmic (24) decks with combo streak multipliers!",
    },
    {
        "id": "super-elias-3d-brawler",
        "title": "Super God Elias: 3D Rooftop Smash",
        "genre": "NEW! Full 3D Next-Gen Arena Brawler",
        "badge": "NEW 3D BRAWLER",
        "url": "/games/super-elias-3d-brawler/",
        "thumb": "/assets/heroes/super_elias.jpg",
        "desc": "Full 3D Chicago skyscraper helipad arena! Smash 3D Shadow Bots & Boss Mechs off the roof with Violet Star-Shields & Cosmic Nova shockwaves!",
    },
    {
        "id": "ice-eli-3d-freeze-run",
        "title": "Kid Ice God Eli: 3D Cryo-Speedway",
        "genre": "NEW! Full 3D Cryo Race Car Runner",
        "badge": "NEW 3D RUNNER",
        "url": "/games/ice-eli-3d-freeze-run/",
        "thumb": "/assets/heroes/ice_eli.jpg",
        "desc": "Sprint down a frozen 3D neon Chicago tunnel! Switch 3 lanes, leap laser gates, shatter Shadow Drones with Cryo-Lightning & grab Ice Orbs!",
    },
    {
        "id": "king-jr-brick-breaker",
        "title": "The King Jr.'s Golden Gauntlet Breaker",
        "genre": "NEW! HD Neon Arcade Brick Smasher",
        "badge": "NEW ARCADE",
        "url": "/games/king-jr-brick-breaker/",
        "thumb": "/assets/heroes/king.jpg",
        "desc": "Shatter Lord Umbra's glowing Shadow Fortress with The King Jr.'s Golden Gauntlet paddle, Multi-Ball power-ups & Mega-Paddle boosts!",
    },
    {
        "id": "chicago-hero-wheel",
        "title": "Chicago Superhero Mega Wheel 777",
        "genre": "UPGRADED! 16-Slice Vegas LED Wheel + 7 & 777 Bonus Round",
        "badge": "MEGA WHEEL 777",
        "url": "/games/chicago-hero-wheel/",
        "thumb": "/assets/logos/logo_king_jr.jpg",
        "desc": "REBUILT BIGGER & MORE DETAILED! 16-slice gold LED wheel with Power Meter, hero portrait wedges, 7-7-7 Bonus Meter & +7,777 Triple Seven Jackpot Round!",
    },
    {
        "id": "umbra-space-invaders",
        "title": "Defense of Lake Michigan: Shadow Fleet",
        "genre": "HD Neon Wave Shooter",
        "badge": "SHOOTER",
        "url": "/games/umbra-space-invaders/",
        "thumb": "/assets/heroes/goddess_tt.jpg",
        "desc": "Blast descending waves of Lord Umbra's Shadow Fleet over Lake Michigan with Starlight Lasers & screen-clearing Nova Blasts!",
    },
    {
        "id": "chicago-obby-3d",
        "title": "Chicago Hero Mega Obby 3D",
        "genre": "NEW! Blocky 12-Stage 3D Obstacle Course",
        "badge": "BLOCKY 3D OBBY",
        "url": "/games/chicago-obby-3d/",
        "thumb": "/assets/heroes/king.jpg",
        "desc": "Pick your 3D Blocky Hero Avatar and leap across 12 colorful studded-brick Obby stages with Green Checkpoints, Bounce Pads & Red Laser Spinners!",
    },
    {
        "id": "hero-tycoon-3d",
        "title": "Chicago Superhero Store Tycoon 3D",
        "genre": "3D Store Builder & Manager Simulator",
        "badge": "STORE TYCOON 3D",
        "url": "/games/hero-tycoon-3d/",
        "thumb": "/assets/heroes/rakesha.jpg",
        "desc": "Build shelves, checkout registers & parking stalls, dispatch Delivery Vans for stock, ring up 3D shoppers & hire Cashiers and Restockers!",
    },
    {
        "id": "blocky-survival-3d",
        "title": "Chicago Floor Is Lava & Disaster Survival 3D",
        "genre": "Blocky 3D Disaster Survival",
        "badge": "BLOCKY 3D LAVA",
        "url": "/games/blocky-survival-3d/",
        "thumb": "/assets/heroes/lucky7.jpg",
        "desc": "Climb the colorful 3D Blocky Chicago Tower before Rising Lava floods the map, dodge blazing Meteor Showers & survive Mega Tornado Winds!",
    },
    {
        "id": "chicago-fps-3d",
        "title": "The King Jr. 3D: Chicago Alien Siege",
        "genre": "NEW! Retro 3D First-Person Shooter (FPS)",
        "badge": "NEW 3D FPS",
        "url": "/games/chicago-fps-3d/",
        "thumb": "/assets/heroes/king.jpg",
        "desc": "Retro 3D First-Person Shooter! Blast waves of Shadow Aliens & Lord Umbra with Plasma Blaster, Star-Shotgun, Cryo-Rockets, Live Radar & Hero One-Liners!",
    },
    # === 23 NEW CLASSIC CASUAL, CARD, TILE, BOARD, PUZZLE, SPORTS & ARCADE GAMES (TOTAL 40 GAMES!) ===
    {
        "id": "chicago-bubble-pop",
        "title": "Chicago Starlight Bubble Pop",
        "genre": "Classic Bubble Shooter & Orb Blaster",
        "badge": "BUBBLE POP",
        "url": "/games/chicago-bubble-pop/",
        "thumb": "/assets/heroes/goddess_tt.jpg",
        "desc": "Neon Cosmic Bubble Shooter! Aim bank-shots off the walls to pop clusters of 3+ Cosmic Orbs and drop entire rows for mega combos!",
    },
    {
        "id": "chicago-solitaire-tripeaks",
        "title": "Willis Tower Tri-Peaks Solitaire",
        "genre": "Classic Tri-Peaks Card Solitaire",
        "badge": "SOLITAIRE",
        "url": "/games/chicago-solitaire-tripeaks/",
        "thumb": "/assets/heroes/king.jpg",
        "desc": "Classic Tri-Peaks Card Solitaire! Clear 3 glowing Chicago card peaks with +1/-1 streaks, combo multipliers & a Wild Lucky #7 card!",
    },
    {
        "id": "chicago-mahjong-relics",
        "title": "Chicago Relic Mahjong Garden",
        "genre": "Classic Shanghai Mahjong Tile Match",
        "badge": "MAHJONG",
        "url": "/games/chicago-mahjong-relics/",
        "thumb": "/assets/heroes/rakesha.jpg",
        "desc": "Classic Mahjong Tile Garden! Match identical free-edge Cosmic Relic tiles with built-in Hint & Shuffle to clear all 48 tiles!",
    },
    {
        "id": "chicago-bingo-777",
        "title": "Chicago Hero Mega Bingo 777",
        "genre": "Classic B-I-N-G-O + Lucky 777 Bonus Ball",
        "badge": "BINGO 777",
        "url": "/games/chicago-bingo-777/",
        "thumb": "/assets/heroes/lucky7.jpg",
        "desc": "Classic Mega Bingo! Auto-call or manual B-I-N-G-O balls, daub rows/columns/diagonals & score +777 Bonus Points on Lucky 7 balls!",
    },
    {
        "id": "chicago-card-war",
        "title": "Royal Heroes Card War & 777 Blitz",
        "genre": "Classic Card Battle vs Lord Umbra",
        "badge": "CARD WAR",
        "url": "/games/chicago-card-war/",
        "thumb": "/assets/heroes/super_elias.jpg",
        "desc": "Fast classic Card War against Lord Umbra! High card wins the pot, ties trigger Double Card War & any winning 7 pays +777 Bonus!",
    },
    {
        "id": "chicago-word-scramble",
        "title": "Chicago Superhero Word Blitz",
        "genre": "Word Scramble & Anagram Challenge",
        "badge": "WORD BLITZ",
        "url": "/games/chicago-word-scramble/",
        "thumb": "/assets/logos/logo_ggk_chicago.jpg",
        "desc": "60-second superhero word unscrambler! Solve Chicago & hero anagrams fast to build unstoppable streak bonuses!",
    },
    {
        "id": "chicago-pinball-777",
        "title": "Chicago Heroes 777 Neon Pinball",
        "genre": "NEW! Arcade Flipper Pinball + 777 Bumpers",
        "badge": "PINBALL 777",
        "url": "/games/chicago-pinball-777/",
        "thumb": "/assets/heroes/lucky7.jpg",
        "desc": "Classic neon arcade Pinball with left/right flippers, glowing 7 & 777 Mega Bumpers, and 3-ball high-score battles!",
    },
    {
        "id": "chicago-hero-2048",
        "title": "Chicago Hero Relic 2048",
        "genre": "Classic Sliding Tile Merge Puzzle",
        "badge": "PUZZLE 2048",
        "url": "/games/chicago-hero-2048/",
        "thumb": "/assets/logos/logo_king_jr.jpg",
        "desc": "Slide and merge glowing Chicago Relic tiles from 2 all the way to the 2048 Sovereign Crown!",
    },
    {
        "id": "chicago-tetris-blitz",
        "title": "Willis Tower Block Drop",
        "genre": "Classic Falling Block Puzzle",
        "badge": "BLOCK DROP",
        "url": "/games/chicago-tetris-blitz/",
        "thumb": "/assets/logos/logo_sky_hero_3d.jpg?v=wc1",
        "desc": "Stack and rotate neon skyscraper blocks with Ghost Piece preview & Hard Drop — clear 4 lines at once for a 4-Line Skyscraper Clear!",
    },
    {
        "id": "chicago-snake-neon",
        "title": "The Goddess TT's Starlight Snake",
        "genre": "Neon Arcade Snake + Shadow Mines",
        "badge": "NEON ARCADE",
        "url": "/games/chicago-snake-neon/",
        "thumb": "/assets/heroes/goddess_tt.jpg",
        "desc": "Guide The Goddess TT's glowing violet starlight trail to collect Golden Orbs while dodging crimson Shadow Mines!",
    },
    {
        "id": "chicago-pac-maze",
        "title": "Lucky #7's Loop Maze Chase",
        "genre": "Classic Arcade Maze & Power-Orb Chase",
        "badge": "MAZE CHASE",
        "url": "/games/chicago-pac-maze/",
        "thumb": "/assets/heroes/lucky7.jpg",
        "desc": "Chomp every Golden 7 Orb across the neon Chicago Loop maze and grab Power Relics to turn chasing Shadow Ghosts blue!",
    },
    {
        "id": "chicago-asteroids-360",
        "title": "Cosmic Asteroid Defense 360",
        "genre": "360° Space Thrust & Plasma Shooter",
        "badge": "SPACE 360",
        "url": "/games/chicago-asteroids-360/",
        "thumb": "/assets/heroes/rakesha.jpg",
        "desc": "Pilot your 360-degree Chicago Starfighter in orbit! Shatter splitting Obsidian Meteors across escalating waves!",
    },
    {
        "id": "chicago-hoops-arcade",
        "title": "Chicago Hero Slam Dunk Hoops",
        "genre": "60-Second Arcade Basketball Shootout",
        "badge": "SPORTS HOOPS",
        "url": "/games/chicago-hoops-arcade/",
        "thumb": "/assets/heroes/king.jpg",
        "desc": "Aim and shoot swishes on the Chicago court! Chain 3+ makes in a row to ignite Fireball Mode for double points!",
    },
    {
        "id": "chicago-air-hockey",
        "title": "Cryo-Ice Neon Air Hockey",
        "genre": "60fps Neon Table Air Hockey vs AI",
        "badge": "AIR HOCKEY",
        "url": "/games/chicago-air-hockey/",
        "thumb": "/assets/heroes/ice_eli.jpg",
        "desc": "Kid Ice God Eli vs Lord Umbra on a glowing Cryo-Ice rink! Ricochet high-speed shots — First to 7 Goals wins!",
    },
    {
        "id": "chicago-chess-royals",
        "title": "Royal Gods & Kings Chess",
        "genre": "Classic Full Board Chess vs AI",
        "badge": "BOARD CHESS",
        "url": "/games/chicago-chess-royals/",
        "thumb": "/assets/logos/logo_king_jr.jpg",
        "desc": "Command the Golden Chicago Royals in classic Chess vs Shadow Legion AI with legal-move highlights & captures!",
    },
    {
        "id": "chicago-checkers-battle",
        "title": "Chicago Crown Checkers",
        "genre": "Classic Board Checkers vs AI",
        "badge": "BOARD CHECKERS",
        "url": "/games/chicago-checkers-battle/",
        "thumb": "/assets/heroes/super_elias.jpg",
        "desc": "Jump and capture Lord Umbra's Purple Shadow Checkers across the neon board and crown your Golden Kings!",
    },
    {
        "id": "chicago-connect-four",
        "title": "Cosmic Four-in-a-Row",
        "genre": "Classic Strategy Drop-4 vs AI",
        "badge": "FOUR IN A ROW",
        "url": "/games/chicago-connect-four/",
        "thumb": "/assets/logos/logo_eli_elias.jpg",
        "desc": "Drop Golden Hero Tokens to line up 4 horizontally, vertically, or diagonally before the Crimson AI blocks you!",
    },
    {
        "id": "chicago-mines-vault",
        "title": "Shadow Mine Sweeper Vault",
        "genre": "Classic Mine Logic Grid Puzzle",
        "badge": "MINE VAULT",
        "url": "/games/chicago-mines-vault/",
        "thumb": "/assets/heroes/ice_eli.jpg",
        "desc": "Use logic and Flag Mode to clear all 69 safe Chicago Vault tiles without detonating Lord Umbra's 12 Shadow Mines!",
    },
    {
        "id": "chicago-simon-relics",
        "title": "Goddess TT's Starlight Memory Beat",
        "genre": "Musical Memory Sequence Challenge",
        "badge": "MEMORY MUSIC",
        "url": "/games/chicago-simon-relics/",
        "thumb": "/assets/heroes/goddess_tt.jpg",
        "desc": "Watch and listen to the 4 glowing Cosmic Relic pads and repeat the growing musical melody!",
    },
    {
        "id": "chicago-trivia-showdown",
        "title": "Gods, Goddesses & Kings Quiz Show",
        "genre": "Classic 10-Round Trivia Game Show",
        "badge": "TRIVIA SHOW",
        "url": "/games/chicago-trivia-showdown/",
        "thumb": "/assets/logos/logo_ggk_chicago.jpg",
        "desc": "Step into the Chicago Quiz spotlight! Answer 10 franchise & Chicago trivia questions with a 50/50 Lifeline & Streak Bonus!",
    },
    {
        "id": "chicago-rhythm-beats",
        "title": "Chicago Hero DJ Beat Drop",
        "genre": "4-Lane Neon Music Rhythm Game",
        "badge": "MUSIC RHYTHM",
        "url": "/games/chicago-rhythm-beats/",
        "thumb": "/assets/heroes/rakesha.jpg",
        "desc": "Hit D / F / J / K or tap the 4 neon DJ pads right on the beat to rack up Perfect musical combos!",
    },
    {
        "id": "chicago-golf-lakefront",
        "title": "Lakefront Mini-Golf Championship",
        "genre": "Classic 9-Hole Physics Mini-Golf",
        "badge": "MINI-GOLF",
        "url": "/games/chicago-golf-lakefront/",
        "thumb": "/assets/heroes/king.jpg",
        "desc": "Drag back and putt across 9 custom Lakefront Mini-Golf courses packed with golden bank-shot bumpers!",
    },
    {
        "id": "chicago-bowling-strike",
        "title": "Chicago Starlight Pro Bowling",
        "genre": "Classic 10-Frame Arcade Bowling",
        "badge": "PRO BOWLING",
        "url": "/games/chicago-bowling-strike/",
        "thumb": "/assets/heroes/lucky7.jpg",
        "desc": "Line up your glowing neon hero ball and roll Strikes & Spares across a full 10-frame Chicago Bowling League match!",
    },
]

OFFICIAL_LOGOS = [
    {"id": "logo_ggk_chicago", "name": "Gods, Goddesses & Kings — Official Movie Crest", "tag": "Main Movie Logo", "img": "/assets/logos/logo_ggk_chicago.jpg", "png": "/assets/logos/logo_ggk_chicago_transparent.png"},
    {"id": "logo_king_jr", "name": "The King Jr. — Sovereign Crown Crest", "tag": "The King Jr.", "img": "/assets/logos/logo_king_jr.jpg", "png": "/assets/logos/logo_king_jr_transparent.png"},
    {"id": "logo_rakesha", "name": "Rakesha — Goddess of Wind & Wings", "tag": "Rakesha", "img": "/assets/logos/logo_rakesha.jpg", "png": "/assets/logos/logo_rakesha_transparent.png"},
    {"id": "logo_goddess_tt", "name": "The Goddess TT — Chicago Starlight Halo", "tag": "The Goddess TT", "img": "/assets/logos/logo_goddess_tt.jpg", "png": "/assets/logos/logo_goddess_tt_transparent.png"},
    {"id": "logo_eli_elias", "name": "Eli & Elias — Ice God & Super God Duo", "tag": "Eli & Elias", "img": "/assets/logos/logo_eli_elias.jpg", "png": "/assets/logos/logo_eli_elias_transparent.png"},
    {"id": "logo_lucky7", "name": "Baby God Lucky #7 — Emerald Crown of Stars", "tag": "Baby God Lucky #7", "img": "/assets/logos/logo_lucky7.jpg", "png": "/assets/logos/logo_lucky7_transparent.png"},
    {"id": "logo_sky_hero_3d", "name": "Windy City Heroes 3D — Rise of the Heroes Shield", "tag": "3D Game Crest", "img": "/assets/logos/logo_sky_hero_3d.jpg?v=wc1", "png": "/assets/logos/logo_sky_hero_3d_transparent.png"},
]

MERCH_PRODUCTS = [
    {
        "id": "fig-king-jr",
        "name": "The King Jr. 6\" Collectible Action Figure",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_king_jr",
        "price_cents": 2999,
        "badge": "COMING SOON • HERO #1",
        "img": "/assets/merch/fig_solo_king.jpg",
        "sizes": ["6-Inch Collector Box", "Signed Creator Edition (+$10)"],
        "colors": ["Gold & Matte Black Armor"],
        "desc": "Articulated 6-inch figure of The King Jr. with removable cape, translucent golden Gauntlets of Storms & black-and-gold collector window display box!",
    },
    {
        "id": "fig-rakesha",
        "name": "Rakesha 6\" Prism Wings Action Figure",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_rakesha",
        "price_cents": 2999,
        "badge": "COMING SOON • HERO #2",
        "img": "/assets/merch/fig_solo_rakesha.jpg",
        "sizes": ["6-Inch Collector Box", "Signed Creator Edition (+$10)"],
        "colors": ["White, Cyan & Magenta Prism"],
        "desc": "Articulated 6-inch figure of Rakesha (Goddess of Wind & Wings) featuring blonde box braids top bun, dark shades & huge poseable translucent crystal wings!",
    },
    {
        "id": "fig-goddess-tt",
        "name": "The Goddess TT 6\" Starlight Action Figure",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_goddess_tt",
        "price_cents": 2999,
        "badge": "COMING SOON • HERO #3",
        "img": "/assets/merch/fig_solo_goddess_tt.jpg",
        "sizes": ["6-Inch Collector Box", "Signed Creator Edition (+$10)"],
        "colors": ["Royal Purple & Silver Armor"],
        "desc": "Articulated 6-inch collectible figure of The Goddess TT with stylish glasses, royal-purple star armor & snap-on translucent violet starlight energy hands!",
    },
    {
        "id": "fig-ice-eli",
        "name": "Kid Ice God Eli 6\" Cryo-Lightning Action Figure",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_eli_elias",
        "price_cents": 2499,
        "badge": "COMING SOON • HERO #4",
        "img": "/assets/merch/fig_solo_ice_eli.jpg",
        "sizes": ["6-Inch Collector Box"],
        "colors": ["Royal Blue & Cryo-Ice"],
        "desc": "Super-poseable figure of Kid Ice God Eli with neat locs, electric speedster suit & snap-on translucent ice-blue lightning bolt FX!",
    },
    {
        "id": "fig-super-elias",
        "name": "Super God Elias 6\" Star-Shield Action Figure",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_eli_elias",
        "price_cents": 2499,
        "badge": "COMING SOON • HERO #5",
        "img": "/assets/merch/fig_solo_super_elias.jpg",
        "sizes": ["6-Inch Collector Box"],
        "colors": ["Cosmic Purple & Silver"],
        "desc": "Articulated figure of Super God Elias featuring his royal-purple & silver star-shield armor + attachable glowing violet cosmic star-blast accessory!",
    },
    {
        "id": "fig-lucky-seven",
        "name": "Baby God Lucky #7 Collectible Action Figure",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_lucky7",
        "price_cents": 2499,
        "badge": "COMING SOON • HERO #6",
        "img": "/assets/merch/fig_solo_lucky7.jpg",
        "sizes": ["Collector Box + Crown Stand"],
        "colors": ["Emerald Green & Bright Gold"],
        "desc": "Adorable articulated figure of Baby God Lucky #7 with neat dark box braids, emerald-gold '7' suit, satin gold cape & floating Crown of Stars on clear stand!",
    },
    {
        "id": "fig-lord-umbra",
        "name": "Lord Umbra 9\" Deluxe Supervillain Boss Figure",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_sky_hero_3d",
        "price_cents": 3499,
        "badge": "COMING SOON • VILLAIN",
        "img": "/assets/merch/fig_solo_lord_umbra.jpg",
        "sizes": ["9-Inch Deluxe Boss Box"],
        "colors": ["Obsidian Black & Crimson"],
        "desc": "Towering 9-inch articulated Lord Umbra supervillain boss figure with glowing translucent crimson energy sword & Chicago battle display base!",
    },
    {
        "id": "fig-ultimate-collector",
        "name": "Chicago Ultimate 6-Hero + 9\" Lord Umbra Collector Box Set",
        "category": "figures",
        "coming_soon": True,
        "default_logo": "logo_ggk_chicago",
        "price_cents": 11999,
        "badge": "COMING SOON • ALL 7",
        "img": "/assets/merch/fig_ultimate_collector_set.jpg",
        "sizes": ["Deluxe 7-Figure Diorama Box", "Signed Creator Edition (+$20)"],
        "colors": ["Collector Window Box"],
        "desc": "Complete 7-figure collector set: ALL 6 family heroes on a sculpted Chicago Willis Tower diorama base + towering 9\" Lord Umbra boss figure!",
    },
    {
        "id": "hoodie-chicago",
        "name": "Official Movie Logo Heavyweight Hoodie",
        "category": "clothing",
        "default_logo": "logo_ggk_chicago",
        "price_cents": 4499,
        "badge": "BESTSELLER",
        "img": "/assets/merch/hoodie_chicago.jpg",
        "sizes": ["Youth S", "Youth M", "Youth L", "Adult S", "Adult M", "Adult L", "Adult XL", "Adult 2XL", "Adult 3XL"],
        "colors": ["Midnight Black", "Chicago Navy", "Royal Purple"],
        "desc": "Ultra-soft heavyweight fleece pullover featuring your choice of any of our 7 Official Movie & Hero Logos.",
    },
    {
        "id": "tshirt-skyline",
        "name": "Neon Windy City Movie Graphic Tee",
        "category": "clothing",
        "default_logo": "logo_ggk_chicago",
        "price_cents": 2699,
        "badge": "STREETWEAR",
        "img": "/assets/merch/tshirt_skyline.jpg",
        "sizes": ["Youth S", "Youth M", "Youth L", "Adult S", "Adult M", "Adult L", "Adult XL", "Adult 2XL", "Adult 3XL"],
        "colors": ["Midnight Black", "Royal Purple", "Charcoal"],
        "desc": "100% ring-spun cotton streetwear t-shirt printed with glowing Windy City towers & your choice of movie logo.",
    },
    {
        "id": "mug-gold-rim",
        "name": "Royal Gold-Rim Ceramic Coffee Mug",
        "category": "cups",
        "default_logo": "logo_ggk_chicago",
        "price_cents": 1699,
        "badge": "FAN FAVORITE",
        "img": "/assets/merch/coffee_mugs.jpg",
        "sizes": ["11oz Classic", "15oz Giant (+$3)"],
        "colors": ["Glossy Black & Gold"],
        "desc": "Sleek glossy black ceramic coffee cup with gleaming metallic gold rim & handle, printed with any of our 7 official logos.",
    },
    {
        "id": "tumbler-royal",
        "name": "Insulated Chicago Travel Coffee Tumbler (20oz)",
        "category": "cups",
        "default_logo": "logo_ggk_chicago",
        "price_cents": 2499,
        "badge": "HOT & COLD",
        "img": "/assets/merch/tumbler_cap.jpg",
        "sizes": ["20oz Insulated"],
        "colors": ["Royal Purple & Matte Black", "Midnight Black & Gold"],
        "desc": "Double-wall vacuum insulated stainless steel travel mug with spill-proof lid & your selected superhero crest.",
    },
    {
        "id": "cap-snapback",
        "name": "Embroidered Movie Logo Snapback Cap",
        "category": "clothing",
        "default_logo": "logo_ggk_chicago",
        "price_cents": 2899,
        "badge": "LIMITED DROP",
        "img": "/assets/merch/tumbler_cap.jpg",
        "sizes": ["One Size (Adjustable)"],
        "colors": ["Black & Gold Embroidery", "Royal Purple & Gold"],
        "desc": "Structured flat-brim snapback featuring 3D raised embroidery of the Royal Crown, Windy City towers, or your favorite hero emblem.",
    },
    {
        "id": "hoodie-king-jr",
        "name": "The King Jr. Sovereign Crown Edition Hoodie",
        "category": "clothing",
        "default_logo": "logo_king_jr",
        "price_cents": 4699,
        "badge": "KING EDITION",
        "img": "/assets/logos/logo_king_jr.jpg",
        "sizes": ["Adult S", "Adult M", "Adult L", "Adult XL", "Adult 2XL", "Adult 3XL"],
        "colors": ["Matte Black & Gold", "Deep Navy & Gold"],
        "desc": "Signature heavyweight pullover featuring The King Jr. metallic gold crown, kinetic lightning bolts & Willis Tower city view.",
    },
    {
        "id": "tee-rakesha",
        "name": "Rakesha Prism Wings Streetwear Tee",
        "category": "clothing",
        "default_logo": "logo_rakesha",
        "price_cents": 2899,
        "badge": "WIND & WINGS",
        "img": "/assets/logos/logo_rakesha.jpg",
        "sizes": ["Youth M", "Youth L", "Adult S", "Adult M", "Adult L", "Adult XL", "Adult 2XL"],
        "colors": ["Midnight Black", "Prism White"],
        "desc": "Vibrant cyan & neon magenta outstretched 3D prism angel wings celebrating Rakesha — Goddess of Wind & Wings!",
    },
    {
        "id": "set-goddess-tt",
        "name": "The Goddess TT Starlight Hoodie + Coffee Mug Set",
        "category": "bundles",
        "default_logo": "logo_goddess_tt",
        "price_cents": 5499,
        "badge": "SIGNATURE SET",
        "img": "/assets/logos/logo_goddess_tt.jpg",
        "sizes": ["Adult S", "Adult M", "Adult L", "Adult XL", "Adult 2XL"],
        "colors": ["Royal Purple & Silver", "Midnight Black & Violet"],
        "desc": "Matching Royal-Purple & Silver 5-Point Cosmic Star Halo Hoodie + 15oz Glossy Coffee Mug featuring The Goddess TT!",
    },
    {
        "id": "tee-eli-elias",
        "name": "Eli & Elias 'Ice God & Super God' Hero Tee",
        "category": "clothing",
        "default_logo": "logo_eli_elias",
        "price_cents": 2499,
        "badge": "KIDS & ADULT",
        "img": "/assets/logos/logo_eli_elias.jpg",
        "sizes": ["Youth XS", "Youth S", "Youth M", "Youth L", "Adult S", "Adult M", "Adult L", "Adult XL"],
        "colors": ["Electric Black", "Ice Navy"],
        "desc": "Split Cryo-Blue Lightning Bolt & Violet Star-Shield graphic tee starring Kid Ice God Eli & Super God Elias!",
    },
    {
        "id": "hoodie-lucky7",
        "name": "Baby God Lucky #7 Emerald Crown Youth Hoodie & Cup",
        "category": "bundles",
        "default_logo": "logo_lucky7",
        "price_cents": 3499,
        "badge": "FAMILY HIT",
        "img": "/assets/logos/logo_lucky7.jpg",
        "sizes": ["Toddler 3T", "Toddler 4T", "Youth S", "Youth M", "Youth L", "Adult S", "Adult M", "Adult L"],
        "colors": ["Emerald Black & Gold", "Forest Green & Gold"],
        "desc": "Gleaming emerald & gold Lucky #7 crowned with the floating Crown of Stars — cozy pullover + matching 11oz hot cocoa/coffee mug!",
    },
    {
        "id": "mug-sky-hero-3d",
        "name": "Windy City Heroes 3D Shield Collector Coffee Mug",
        "category": "cups",
        "default_logo": "logo_sky_hero_3d",
        "price_cents": 1799,
        "badge": "GAMER MUG",
        "img": "/assets/logos/logo_sky_hero_3d.jpg",
        "sizes": ["11oz Classic", "15oz Giant (+$3)"],
        "colors": ["Midnight Black & Gold Rim", "Cobalt Blue"],
        "desc": "Official 3D game collector coffee mug featuring the golden Willis Tower hexagon crest & 6 radiant hero beams!",
    },
    {
        "id": "bundle-collector",
        "name": "Ultimate Chicago Collector Box (Hoodie + Mug + Cap)",
        "category": "bundles",
        "default_logo": "logo_ggk_chicago",
        "price_cents": 7499,
        "badge": "SAVE $16!",
        "img": "/assets/merch/official_logo_black.jpg",
        "sizes": ["Adult S", "Adult M", "Adult L", "Adult XL", "Adult 2XL"],
        "colors": ["Midnight Black & Gold"],
        "desc": "The ultimate fan box: Heavyweight Hoodie + 15oz Gold-Rim Coffee Mug + Embroidered Snapback Cap + Bonus VIP Game Code!",
    },
]

# SSE Real-Time Chat & Private DM Subscribers
sse_lock = threading.Lock()
sse_clients = []  # list of (queue.Queue, channel_id)
dm_clients = []   # list of (queue.Queue, user_id)


def broadcast_dm(user_id, msg_dict):
    payload = f"data: {json.dumps(msg_dict)}\n\n".encode("utf-8")
    with sse_lock:
        dead = []
        for q, uid in dm_clients:
            if uid == user_id:
                try:
                    q.put_nowait(payload)
                except queue.Full:
                    dead.append((q, uid))
        for item in dead:
            if item in dm_clients:
                dm_clients.remove(item)


def broadcast_chat(msg_dict):
    payload = f"data: {json.dumps(msg_dict)}\n\n".encode("utf-8")
    with sse_lock:
        dead = []
        for q, ch in sse_clients:
            if ch == msg_dict["channel"] or ch == "*":
                try:
                    q.put_nowait(payload)
                except queue.Full:
                    dead.append((q, ch))
        for item in dead:
            if item in sse_clients:
                sse_clients.remove(item)


def db_conn():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def hash_pw(password, salt=None):
    salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000)
    return f"{salt}${dk.hex()}"


def verify_pw(password, stored):
    try:
        salt, hexhash = stored.split("$", 1)
        return secrets.compare_digest(hash_pw(password, salt), stored)
    except Exception:
        return False


def init_db():
    conn = db_conn()
    cur = conn.cursor()
    cur.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        hero_avatar TEXT DEFAULT 'king',
        tier TEXT DEFAULT 'free',
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel TEXT NOT NULL,
        user_id INTEGER,
        username TEXT NOT NULL,
        hero_avatar TEXT NOT NULL,
        tier TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id TEXT NOT NULL,
        username TEXT NOT NULL,
        hero TEXT NOT NULL,
        tier TEXT DEFAULT 'free',
        score INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS memberships (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        plan_id TEXT NOT NULL,
        source TEXT NOT NULL,
        ref_code TEXT,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_code TEXT UNIQUE NOT NULL,
        user_id INTEGER,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        shipping_address TEXT NOT NULL,
        items_json TEXT NOT NULL,
        subtotal_cents INTEGER NOT NULL,
        discount_cents INTEGER NOT NULL,
        total_cents INTEGER NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS friendships (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        friend_id INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at INTEGER NOT NULL,
        UNIQUE(user_id, friend_id)
    );
    CREATE TABLE IF NOT EXISTS direct_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_id INTEGER NOT NULL,
        receiver_id INTEGER NOT NULL,
        text TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS custom_heroes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        username TEXT NOT NULL,
        hero_name TEXT NOT NULL,
        power_theme TEXT NOT NULL,
        tagline TEXT DEFAULT '',
        image_url TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS visits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        visitor_key TEXT NOT NULL,
        path TEXT NOT NULL,
        device TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS waitlist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        email TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS news_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT DEFAULT 'Announcement',
        author TEXT DEFAULT 'The King Jr. • Founder',
        image_url TEXT DEFAULT '/assets/cover_hero.jpg',
        body TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS polls (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question TEXT NOT NULL,
        options_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS poll_votes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        poll_id INTEGER NOT NULL,
        voter_key TEXT NOT NULL,
        option_idx INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(poll_id, voter_key)
    );
    CREATE TABLE IF NOT EXISTS missions_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        mission_id TEXT NOT NULL,
        day_key TEXT NOT NULL,
        xp_earned INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(user_id, mission_id, day_key)
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
        token TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ip_geo_cache (
        ip TEXT PRIMARY KEY,
        city TEXT DEFAULT '',
        region TEXT DEFAULT '',
        country TEXT DEFAULT '',
        country_code TEXT DEFAULT '',
        updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS founder_player_chats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        game_id TEXT NOT NULL,
        peer_id TEXT NOT NULL,
        player_name TEXT DEFAULT 'Player',
        sender TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS site_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        visitor_key TEXT DEFAULT '',
        reviewer_name TEXT NOT NULL,
        rating INTEGER NOT NULL,
        comment TEXT DEFAULT '',
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS social_posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        hero_avatar TEXT DEFAULT 'king',
        custom_avatar TEXT DEFAULT '',
        tier TEXT DEFAULT 'free',
        category TEXT DEFAULT 'General',
        body TEXT NOT NULL,
        image_url TEXT DEFAULT '',
        pinned INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS social_reactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_key TEXT NOT NULL,
        reaction TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(post_id, user_key, reaction)
    );
    CREATE TABLE IF NOT EXISTS social_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        hero_avatar TEXT DEFAULT 'king',
        custom_avatar TEXT DEFAULT '',
        tier TEXT DEFAULT 'free',
        body TEXT NOT NULL,
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS social_follows (
        follower_id INTEGER NOT NULL,
        following_id INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (follower_id, following_id)
    );
    """)
    # Safe column migrations for existing DBs
    for col_sql in [
        "ALTER TABLE users ADD COLUMN custom_avatar TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN hero_title TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN superpower TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN bio TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN xp INTEGER DEFAULT 0",
        "ALTER TABLE chat_messages ADD COLUMN custom_avatar TEXT DEFAULT ''",
        "ALTER TABLE visits ADD COLUMN referrer TEXT DEFAULT ''",
        "ALTER TABLE visits ADD COLUMN source TEXT DEFAULT 'Direct'",
        "ALTER TABLE visits ADD COLUMN keyword TEXT DEFAULT ''",
        "ALTER TABLE visits ADD COLUMN city TEXT DEFAULT ''",
        "ALTER TABLE visits ADD COLUMN region TEXT DEFAULT ''",
        "ALTER TABLE visits ADD COLUMN country TEXT DEFAULT ''",
        "ALTER TABLE visits ADD COLUMN country_code TEXT DEFAULT ''",
        "ALTER TABLE custom_heroes ADD COLUMN in_game_roster INTEGER DEFAULT 1",
        "ALTER TABLE custom_heroes ADD COLUMN movie_opt_in INTEGER DEFAULT 0",
        "ALTER TABLE custom_heroes ADD COLUMN movie_role_note TEXT DEFAULT ''",
        "ALTER TABLE custom_heroes ADD COLUMN consent_accepted INTEGER DEFAULT 0",
        "ALTER TABLE custom_heroes ADD COLUMN consent_at INTEGER DEFAULT 0",
        "ALTER TABLE orders ADD COLUMN stripe_session_id TEXT DEFAULT ''",
        "ALTER TABLE orders ADD COLUMN printful_order_id TEXT DEFAULT ''",
        "ALTER TABLE orders ADD COLUMN printful_status TEXT DEFAULT ''",
        "ALTER TABLE orders ADD COLUMN printful_error TEXT DEFAULT ''",
    ]:
        try:
            cur.execute(col_sql)
        except sqlite3.OperationalError:
            pass
    os.makedirs(UPLOADS_HERO_DIR, exist_ok=True)
    os.makedirs(UPLOADS_SOCIAL_DIR, exist_ok=True)
    # Seed welcome messages & sample leaderboard if empty
    if cur.execute("SELECT COUNT(*) FROM chat_messages").fetchone()[0] == 0:
        now = int(time.time())
        seeds = [
            ("chicago-heroes", None, "TheKingJr_CHI", "king", "founder", "Welcome to the official Gods, Goddesses & Kings Chicago HQ! Watch episodes, play all 5 games & drop your high scores! 👑🏙️", now - 300),
            ("chicago-heroes", None, "GoddessTT_Star", "goddess_tt", "founder", "Try the brand-new Chicago Lake Shore Turbo racing game and Cosmic Relic Blitz! Who's taking #1 on the leaderboard tonight? ⭐🏎️", now - 180),
            ("co-op-squad", None, "IceGodEli", "ice_eli", "vip_lifetime", "Drop your CHI-XXXX room codes here so up to 6 heroes can team up against Lord Umbra's Space Warship! ⚡🎮", now - 120),
            ("episode-watch-party", None, "RakeshaPrism", "rakesha", "founder", "Episode 1 & 2 are FREE for everyone — Royal VIP unlocks all 6 Season 1 episodes + early 3D Episode drops! 🦋🎬", now - 90),
            ("royal-vip-lounge", None, "LuckySeven7", "lucky7", "founder", "Welcome to the Royal VIP Lounge! Grab your exclusive in-game unlock codes in the VIP Dashboard! 🍀👑", now - 60),
        ]
        cur.executemany(
            "INSERT INTO chat_messages (channel, user_id, username, hero_avatar, tier, text, created_at) VALUES (?,?,?,?,?,?,?)",
            seeds,
        )
    if cur.execute("SELECT COUNT(*) FROM scores").fetchone()[0] == 0:
        now = int(time.time())
        seed_scores = [
            ("sky-hero-3d", "KING_JR", "The King Jr.", "founder", 28500, now - 600),
            ("lakefront-runner", "ICE_ELI", "Kid Ice God Eli", "vip_lifetime", 24200, now - 500),
            ("kombat-arena", "RAKESHA", "Rakesha", "founder", 19800, now - 400),
            ("bean-defense", "LUCKY_7", "Chicago Family Squad", "founder", 16400, now - 300),
            ("starlight-match", "GODDESS_TT", "The Goddess TT", "founder", 21900, now - 200),
        ]
        cur.executemany(
            "INSERT INTO scores (game_id, username, hero, tier, score, created_at) VALUES (?,?,?,?,?,?)",
            seed_scores,
        )
    if cur.execute("SELECT COUNT(*) FROM news_posts").fetchone()[0] == 0:
        now = int(time.time())
        seed_news = [
            (
                "Mega Expansion LIVE: 8 Playable Games, Digital Comics, Lore Codex & Daily XP Missions!",
                "Site Update",
                "Gods, Goddesses & Kings HQ",
                "/assets/cover_hero.jpg",
                "Welcome to the biggest upgrade yet at Gods, Goddesses & Kings Chicago HQ! Our arcade just expanded with Lucky #7's Windy City Jump, Rakesha's Prism Wing Dash, and Chicago Superhero Memory Match. Plus, explore our brand-new Digital Comic Book Reader, full Hero & Villain Lore Encyclopedia, Free Downloads & Coloring Zone, Live Fan Polls, and Daily Hero XP Missions saved right to your Player Profile!",
                now - 300,
            ),
            (
                "Meet The Goddess TT: Chicago's Cosmic Starlight Sentinel Joins Episodes 5 & 6!",
                "Character Spotlight",
                "Chicago Story Studio",
                "/assets/heroes/goddess_tt.jpg",
                "With her royal-purple and silver star-armor suit, flowing cosmic cape, stylish black-framed glasses, and radiant 5-point Star Halo, The Goddess TT brings cosmic starlight shields and orbital vision to the family team! Catch her starring role in Cosmic Relic Blitz right now and stay tuned for the upcoming 3D CGI Editions of Episodes 5 & 6!",
                now - 86400,
            ),
            (
                "Behind the Scenes in Chicago: How Our Real Family Inspired a Superhero Universe",
                "Behind the Scenes",
                "Randall Slaton • Creator",
                "/assets/heroes/king.jpg",
                "From Millennium Park's Cloud Gate to Lake Shore Drive and the Willis Tower city lights, Gods, Goddesses & Kings was born right here in Chicago, Illinois. Every hero in our 6-member squad—The King Jr., Rakesha, The Goddess TT, Kid Ice God Eli, Super God Elias, and Baby God Lucky Number Seven—represents real family love, courage, and teamwork.",
                now - 172800,
            ),
            (
                "Official 6-Inch Collectible Action Figures: Coming Soon Waitlist Now Open!",
                "Merchandise",
                "GGK Toy Vault",
                "/assets/merch/fig_ultimate_collector_set.jpg",
                "All 8 collectible action figures—including solo blister-card figures for all 6 family heroes, the 9-inch Lord Umbra Boss Figure, and the Ultimate 7-Figure Collector Box Set—are in development! Meanwhile, official Chicago Hoodies, Streetwear Tees, Gold-Rim Coffee Mugs, and Snapbacks featuring all 7 official logos are shipping now (with 15% OFF automatically for Royal VIPs!).",
                now - 259200,
            ),
        ]
        cur.executemany(
            "INSERT INTO news_posts (title, category, author, image_url, body, created_at) VALUES (?,?,?,?,?,?)",
            seed_news,
        )
    if not cur.execute("SELECT 1 FROM news_posts WHERE title LIKE '%Episode 5: The Shadow Fortress (3D Edition)%' LIMIT 1").fetchone():
        cur.execute(
            "INSERT INTO news_posts (title, category, author, image_url, body, created_at) VALUES (?,?,?,?,?,?)",
            (
                "NOW STREAMING: Episode 5: The Shadow Fortress (3D Edition!) Starring The Goddess TT!",
                "3D Episode Premiere",
                "Randall Slaton • Chicago HQ",
                "/assets/ep5_3d_thumb.jpg",
                "Episode 5: The Shadow Fortress (3D Edition!) is officially LIVE at https://godsgoddessesandkings.com/episodes/5! Watch all six Chicago family heroes — The King Jr., Rakesha, The Goddess TT, Kid Ice God Eli, Super God Elias & Baby God Lucky #7 — unite above downtown Chicago against Lord Umbra's Shadow Fortress in full 3D! Stream it now and play all 17 free browser games at godsgoddessesandkings.com!",
                int(time.time()),
            ),
        )
    if cur.execute("SELECT COUNT(*) FROM polls").fetchone()[0] == 0:
        now = int(time.time())
        seed_polls = [
            (
                "Which Chicago Hero should lead Season 2 Episode 7?",
                json.dumps(["The King Jr.", "Rakesha (Wind & Wings)", "The Goddess TT", "Kid Ice God Eli & Super God Elias", "Baby God Lucky #7"]),
                now - 3600,
            ),
            (
                "Which brand-new game is your favorite in the 8-Game Arcade?",
                json.dumps(["Windy City Heroes 3D (6P Co-Op)", "Chicago Lake Shore Turbo Racing", "Lucky #7's Windy City Jump", "Rakesha's Prism Wing Dash", "Champions Arena / Tower Defense"]),
                now - 1800,
            ),
            (
                "Which Collectible Action Figure are you grabbing FIRST when they drop?",
                json.dumps(["The King Jr.", "The Goddess TT", "Baby God Lucky #7", "Rakesha with Prism Wings", "Ultimate 7-Figure Collector Box"]),
                now - 900,
            ),
        ]
        cur.executemany("INSERT INTO polls (question, options_json, created_at) VALUES (?,?,?)", seed_polls)
    if cur.execute("SELECT COUNT(*) FROM social_posts").fetchone()[0] == 0:
        now = int(time.time())
        f_row = cur.execute("SELECT id, username, hero_avatar, custom_avatar, tier FROM users WHERE tier='founder' ORDER BY id ASC LIMIT 1").fetchone()
        fid = f_row["id"] if f_row else 0
        fname = f_row["username"] if f_row else "TheKingJr"
        fav = f_row["hero_avatar"] if f_row else "king"
        fcav = (f_row["custom_avatar"] or "") if f_row else ""
        seed_social = [
            (
                fid, fname, fav, fcav, "founder", "Official Drop",
                "Welcome to the brand-new Gods, Goddesses & Kings Social Hub! Share your photos, high scores, superhero cards, Episode 5 3D reactions, and follow fellow heroes from Chicago & worldwide! #GGKSocial #ChicagoHeroes #WindyCityHeroes",
                "/assets/cover_hero.jpg?v=wc1", 1, now - 1800,
            ),
            (
                fid, fname, fav, fcav, "founder", "Episode React",
                "Episode 5: The Shadow Fortress (3D Edition!) is LIVE now! Drop a comment and let us know which Chicago Hero stole the show — The King Jr., Rakesha, The Goddess TT, Kid Ice God Eli, Super God Elias, or Baby God Lucky #7! #Episode5 #3DSeries #ChicagoSuperheroes",
                "/assets/ep5_3d_thumb.jpg", 0, now - 7200,
            ),
            (
                fid, fname, fav, fcav, "founder", "Game Highlight",
                "40-Game Arcade Challenge! Can you beat all 30 boards in Shadow Titan Gem Blast before the Hero Rescue timer runs out, or hit the 7-777 jackpot in the 21+ Casino Lounge? Post your high scores right here! #40Games #ShadowTitan #ChicagoArcade",
                "/assets/heroes/king.jpg", 0, now - 14400,
            ),
        ]
        cur.executemany(
            "INSERT INTO social_posts (user_id, username, hero_avatar, custom_avatar, tier, category, body, image_url, pinned, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
            seed_social,
        )
    conn.commit()
    conn.close()


def calc_hero_rank(xp):
    xp = int(xp or 0)
    tiers = [
        (0, "Rookie Hero", "🌱", 100),
        (100, "Windy City Defender", "🏙️", 250),
        (250, "Lakefront Guardian", "⚡", 500),
        (500, "Starlight Champion", "⭐", 1000),
        (1000, "Cosmic Legend", "🌌", 2000),
        (2000, "Chicago Sovereign", "👑", 5000),
    ]
    cur_t = tiers[0]
    for t in tiers:
        if xp >= t[0]:
            cur_t = t
    lvl = max(1, (xp // 100) + 1)
    return {"level": lvl, "title": cur_t[1], "icon": cur_t[2], "next_xp": cur_t[3]}


def is_vip_tier(tier):
    return tier in ("vip_monthly", "vip_lifetime", "founder")


def clean_text(s, max_len=360):
    s = re.sub(r"\s+", " ", str(s or "")).strip()[:max_len]
    # Light family-friendly filter
    for bad in ("fuck", "shit", "bitch", "asshole"):
        s = re.sub(bad, "****", s, flags=re.I)
    return s


def stripe_api_post(endpoint, form_fields):
    data = urllib.parse.urlencode(form_fields).encode("utf-8")
    req = urllib.request.Request(
        f"https://api.stripe.com/v1/{endpoint}",
        data=data,
        method="POST",
        headers={
            "Authorization": f"Bearer {STRIPE_SECRET_KEY}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def stripe_api_get(endpoint):
    req = urllib.request.Request(
        f"https://api.stripe.com/v1/{endpoint}",
        method="GET",
        headers={"Authorization": f"Bearer {STRIPE_SECRET_KEY}"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


# Verified live Printful Catalog Variant IDs (Gildan 18500 Hoodie, Bella+Canvas 3001 Tee, Black/White Glossy Mug, Yupoong Snapback)
PF_HOODIE = {
    "black":  {"S": 5530, "M": 5531, "L": 5532, "XL": 5533, "2XL": 5534, "3XL": 5535},
    "navy":   {"S": 5594, "M": 5595, "L": 5596, "XL": 5597, "2XL": 5598, "3XL": 5599},
    "purple": {"S": 21627, "M": 21628, "L": 21629, "XL": 21630, "2XL": 21631, "3XL": 21632},
    "green":  {"S": 20570, "M": 20571, "L": 20572, "XL": 20573, "2XL": 20574, "3XL": 20575},
}
PF_TEE = {
    "black":  {"S": 4016, "M": 4017, "L": 4018, "XL": 4019, "2XL": 4020, "3XL": 5295},
    "navy":   {"S": 4111, "M": 4112, "L": 4113, "XL": 4114, "2XL": 4115, "3XL": 12874},
    "purple": {"S": 4166, "M": 4167, "L": 4168, "XL": 4169, "2XL": 4170, "3XL": 21456},
    "white":  {"S": 4011, "M": 4012, "L": 4013, "XL": 4014, "2XL": 4015, "3XL": 5294},
}


def pf_pick_size(size_str):
    s = str(size_str or "").upper()
    for sz in ("3XL", "2XL", "XL", "L", "M", "S"):
        if re.search(rf"\b{sz}\b", s):
            return sz
    return "L"


def pf_pick_color(color_str, allowed):
    c = str(color_str or "").lower()
    if "purple" in c or "violet" in c:
        return "purple" if "purple" in allowed else "black"
    if "navy" in c or "blue" in c or "ice" in c:
        return "navy" if "navy" in allowed else "black"
    if "white" in c or "prism" in c:
        return "white" if "white" in allowed else "black"
    if "green" in c or "emerald" in c or "forest" in c:
        return "green" if "green" in allowed else "black"
    return "black"


def pf_logo_print_url(logo_name, prod_id):
    ln = str(logo_name or "").lower()
    for lg in OFFICIAL_LOGOS:
        if lg["id"].lower() in ln or lg["name"].lower() in ln or lg["tag"].lower() in ln:
            return f"{PUBLIC_CANONICAL_URL}{lg['png']}"
    p = next((x for x in MERCH_PRODUCTS if x["id"] == prod_id), None)
    if p and p.get("default_logo"):
        lg = next((x for x in OFFICIAL_LOGOS if x["id"] == p["default_logo"]), None)
        if lg:
            return f"{PUBLIC_CANONICAL_URL}{lg['png']}"
    return f"{PUBLIC_CANONICAL_URL}/assets/logos/logo_ggk_chicago_transparent.png"


def map_cart_to_printful_items(items_list):
    pf_items = []
    for it in (items_list or []):
        pid = str(it.get("id", ""))
        qty = max(1, min(20, int(it.get("qty", 1) or 1)))
        sz = pf_pick_size(it.get("size", ""))
        logo_url = pf_logo_print_url(it.get("logo", ""), pid)
        file_obj = [{"url": logo_url}]
        if pid in ("hoodie-chicago", "hoodie-king-jr"):
            col = pf_pick_color(it.get("color", ""), PF_HOODIE)
            pf_items.append({"variant_id": PF_HOODIE[col][sz], "quantity": qty, "files": file_obj})
        elif pid in ("tshirt-skyline", "tee-rakesha", "tee-eli-elias"):
            col = pf_pick_color(it.get("color", ""), PF_TEE)
            pf_items.append({"variant_id": PF_TEE[col][sz], "quantity": qty, "files": file_obj})
        elif pid in ("mug-gold-rim", "mug-sky-hero-3d"):
            vid = 9324 if "15oz" in str(it.get("size", "")).lower() else 9323
            pf_items.append({"variant_id": vid, "quantity": qty, "files": file_obj})
        elif pid == "tumbler-royal":
            pf_items.append({"variant_id": 16586, "quantity": qty, "files": file_obj})
        elif pid == "cap-snapback":
            col = pf_pick_color(it.get("color", ""), {"black", "navy", "white"})
            vid = 4802 if col == "navy" else (22453 if col == "white" else 4792)
            pf_items.append({"variant_id": vid, "quantity": qty, "files": [{"type": "embroidery_front", "url": logo_url}]})
        elif pid == "set-goddess-tt":
            col = pf_pick_color(it.get("color", ""), PF_HOODIE)
            pf_items.append({"variant_id": PF_HOODIE[col][sz], "quantity": qty, "files": file_obj})
            pf_items.append({"variant_id": 9324, "quantity": qty, "files": file_obj})
        elif pid == "hoodie-lucky7":
            col = pf_pick_color(it.get("color", ""), PF_HOODIE)
            pf_items.append({"variant_id": PF_HOODIE[col][sz], "quantity": qty, "files": file_obj})
            pf_items.append({"variant_id": 9323, "quantity": qty, "files": file_obj})
    return pf_items


def printful_api_post(endpoint, payload_dict):
    data = json.dumps(payload_dict).encode("utf-8")
    headers = {
        "Authorization": f"Bearer {PRINTFUL_API_TOKEN}",
        "Content-Type": "application/json",
        "User-Agent": "GodsGoddessesAndKings/1.0",
    }
    if PRINTFUL_STORE_ID:
        headers["X-PF-Store-Id"] = PRINTFUL_STORE_ID
    req = urllib.request.Request(f"https://api.printful.com/{endpoint.lstrip('/')}", data=data, method="POST", headers=headers)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def verify_stripe_webhook_sig(raw_body, sig_header):
    if not STRIPE_WEBHOOK_SECRET:
        return True
    if not sig_header:
        return False
    parts = {}
    for kv in sig_header.split(","):
        if "=" in kv:
            k, v = kv.split("=", 1)
            parts.setdefault(k.strip(), []).append(v.strip())
    ts = (parts.get("t") or [""])[0]
    sigs = parts.get("v1") or []
    if not ts or not sigs:
        return False
    signed = f"{ts}.".encode("utf-8") + raw_body
    expected = hmac.new(STRIPE_WEBHOOK_SECRET.encode("utf-8"), signed, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(expected, s) for s in sigs)


def fulfill_order_to_printful(order_code, recipient_dict=None):
    conn = db_conn()
    row = conn.execute("SELECT * FROM orders WHERE order_code = ?", (order_code,)).fetchone()
    if not row:
        conn.close()
        return {"ok": False, "error": "Order not found"}
    if row["printful_order_id"]:
        conn.close()
        return {"ok": True, "already_sent": True, "printful_order_id": row["printful_order_id"]}
    if not PRINTFUL_API_TOKEN:
        conn.execute("UPDATE orders SET printful_status = ?, printful_error = ? WHERE id = ?", ("awaiting_token", "PRINTFUL_API_TOKEN not configured on server yet", row["id"]))
        conn.commit()
        conn.close()
        return {"ok": False, "error": "PRINTFUL_API_TOKEN not configured"}
    try:
        items_list = json.loads(row["items_json"] or "[]")
    except Exception:
        items_list = []
    pf_items = map_cart_to_printful_items(items_list)
    if not pf_items:
        conn.execute("UPDATE orders SET printful_status = ?, printful_error = ? WHERE id = ?", ("no_pf_items", "No Printful-mapped items in order", row["id"]))
        conn.commit()
        conn.close()
        return {"ok": False, "error": "No Printful-mapped items"}
    if not recipient_dict:
        # Fallback parse from stored shipping_address ("line1, city, ST zip, US")
        parts = [p.strip() for p in str(row["shipping_address"] or "").split(",") if p.strip()]
        st_zip = (parts[2] if len(parts) > 2 else "IL 60601").split()
        recipient_dict = {
            "name": row["customer_name"] or "Chicago Fan",
            "address1": parts[0] if len(parts) > 0 else "100 N State St",
            "city": parts[1] if len(parts) > 1 else "Chicago",
            "state_code": st_zip[0] if len(st_zip) > 0 else "IL",
            "zip": st_zip[1] if len(st_zip) > 1 else "60601",
            "country_code": parts[3] if len(parts) > 3 else "US",
            "email": row["customer_email"] or "",
        }
    pf_payload = {
        "external_id": order_code,
        "recipient": recipient_dict,
        "items": pf_items,
    }
    ep = "orders?confirm=true" if PRINTFUL_AUTO_CONFIRM else "orders"
    try:
        pf_resp = printful_api_post(ep, pf_payload)
        res = pf_resp.get("result") or {}
        pf_id = str(res.get("id", ""))
        pf_st = str(res.get("status", "submitted"))
        conn.execute(
            "UPDATE orders SET status = ?, printful_order_id = ?, printful_status = ?, printful_error = '' WHERE id = ?",
            ("sent_to_printful", pf_id, pf_st, row["id"]),
        )
        conn.commit()
        conn.close()
        return {"ok": True, "printful_order_id": pf_id, "printful_status": pf_st}
    except urllib.error.HTTPError as he:
        err_txt = he.read().decode("utf-8", errors="ignore")[:300]
        conn.execute("UPDATE orders SET printful_status = 'error', printful_error = ? WHERE id = ?", (err_txt, row["id"]))
        conn.commit()
        conn.close()
        return {"ok": False, "error": err_txt}
    except Exception as ex:
        conn.execute("UPDATE orders SET printful_status = 'error', printful_error = ? WHERE id = ?", (str(ex)[:300], row["id"]))
        conn.commit()
        conn.close()
        return {"ok": False, "error": str(ex)}


def process_paid_merch_session(sess):
    meta = sess.get("metadata") or {}
    order_code = meta.get("order_code", "")
    sid = sess.get("id", "")
    if not order_code and sid:
        conn = db_conn()
        r = conn.execute("SELECT order_code FROM orders WHERE stripe_session_id = ?", (sid,)).fetchone()
        conn.close()
        if r:
            order_code = r["order_code"]
    if not order_code:
        return {"ok": False, "error": "Not a merch order session"}
    ship = sess.get("shipping_details") or sess.get("customer_details") or {}
    addr = ship.get("address") or {}
    cust = sess.get("customer_details") or {}
    name = ship.get("name") or cust.get("name") or "Chicago Fan"
    email = cust.get("email") or sess.get("customer_email") or ""
    addr_line = ", ".join(x for x in [
        addr.get("line1"),
        addr.get("line2"),
        addr.get("city"),
        f"{addr.get('state', '')} {addr.get('postal_code', '')}".strip(),
        addr.get("country"),
    ] if x)
    conn = db_conn()
    conn.execute(
        "UPDATE orders SET customer_name = COALESCE(NULLIF(?, ''), customer_name), customer_email = COALESCE(NULLIF(?, ''), customer_email), shipping_address = COALESCE(NULLIF(?, ''), shipping_address), status = CASE WHEN status = 'sent_to_printful' THEN status ELSE 'paid' END WHERE order_code = ?",
        (name, email, addr_line, order_code),
    )
    conn.commit()
    conn.close()
    recipient = None
    if addr.get("line1") and addr.get("city"):
        recipient = {
            "name": name,
            "address1": addr.get("line1", ""),
            "address2": addr.get("line2") or "",
            "city": addr.get("city", ""),
            "state_code": addr.get("state") or "",
            "country_code": addr.get("country") or "US",
            "zip": addr.get("postal_code") or "",
            "email": email,
        }
    pf_res = fulfill_order_to_printful(order_code, recipient)
    return {"ok": True, "order_code": order_code, "printful": pf_res}


# Thread-safe in-memory Global Drop-In Multiplayer Lobbies & Live Spectator Feed (ZERO room creation required!)
MP_LOCK = threading.Lock()
MP_LOBBIES = {}   # game_id -> { peer_id: { ... } }
MP_CHATS = {}     # game_id -> [ { id, name, text, ts } ]
MP_FRAMES = {}    # (game_id, peer_id) -> { frame, status, score, name, ts }
MP_CHAT_SEQ = 0

IP_GEO_LOCK = threading.Lock()
IP_GEO_MEM = {}       # ip -> { city, region, country, country_code, updated_at }
IP_GEO_INFLIGHT = set()
GAME_TITLE_MAP = {g["id"]: g["title"] for g in GAMES}
GAME_TITLE_MAP.update({
    "casino-lounge": "Chicago Superhero Casino Lounge 777",
    "site:home": "🏠 Homepage / Merch Store",
    "site:comics": "📖 Digital Comic Book Reader",
    "site:lore": "📚 Hero & Villain Lore Encyclopedia",
    "site:news": "📰 Chicago HQ News & Fan Polls",
    "site:downloads": "🎨 Free Wallpapers & Coloring",
    "site:about": "✨ About Us Page",
    "site:directions": "📖 How-To Directions",
    "site:privacy": "🔒 Privacy Policy",
})


def _is_public_ip(ip):
    ip = (ip or "").strip()
    if not ip or ip in ("127.0.0.1", "::1", "localhost", "local"):
        return False
    if ip.startswith(("10.", "192.168.", "127.", "169.254.", "fe80:", "fc", "fd")):
        return False
    if ip.startswith("172."):
        try:
            oct2 = int(ip.split(".")[1])
            if 16 <= oct2 <= 31:
                return False
        except Exception:
            pass
    return True


def _geo_lookup_worker(ip, vkey=None):
    city = region = country = cc = ""
    try:
        for url in (f"https://ipwho.is/{urllib.parse.quote(ip)}", f"https://ipapi.co/{urllib.parse.quote(ip)}/json/"):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "GGK-Portal/1.0"})
                with urllib.request.urlopen(req, timeout=4.5) as resp:
                    payload = json.loads(resp.read().decode("utf-8", errors="ignore"))
                if payload.get("success") is False or payload.get("error"):
                    continue
                city = clean_text(payload.get("city", ""), 64)
                region = clean_text(payload.get("region", "") or payload.get("region_name", ""), 64)
                country = clean_text(payload.get("country", "") or payload.get("country_name", ""), 64)
                cc = clean_text(payload.get("country_code", "") or payload.get("country_code_iso3", ""), 8).upper()[:2]
                if city or region or country:
                    break
            except Exception:
                continue
        now_i = int(time.time())
        if city or region or country:
            with IP_GEO_LOCK:
                IP_GEO_MEM[ip] = {"city": city, "region": region, "country": country, "country_code": cc, "updated_at": now_i}
            try:
                conn = db_conn()
                conn.execute(
                    "INSERT OR REPLACE INTO ip_geo_cache (ip, city, region, country, country_code, updated_at) VALUES (?,?,?,?,?,?)",
                    (ip, city, region, country, cc, now_i),
                )
                if vkey:
                    conn.execute(
                        "UPDATE visits SET city=?, region=?, country=?, country_code=? WHERE visitor_key=? AND (city='' OR city IS NULL) AND created_at > ?",
                        (city, region, country, cc, vkey, now_i - 3600),
                    )
                conn.commit()
                conn.close()
            except Exception:
                pass
            # Also enrich any active multiplayer session from this IP
            with MP_LOCK:
                for room in MP_LOBBIES.values():
                    for p in room.values():
                        if p.get("_ip") == ip:
                            p["city"] = city
                            p["region"] = region
                            p["country"] = country
    finally:
        with IP_GEO_LOCK:
            IP_GEO_INFLIGHT.discard(ip)


def get_visitor_geo(ip, headers=None, vkey=None):
    # 1. Instant Cloudflare geo headers if proxied
    if headers:
        cf_city = clean_text(headers.get("CF-IPCity", ""), 64)
        cf_reg = clean_text(headers.get("CF-Region", ""), 64)
        cf_cc = clean_text(headers.get("CF-IPCountry", ""), 8).upper()[:2]
        if cf_city or (cf_cc and cf_cc not in ("XX", "T1")):
            return {"city": cf_city, "region": cf_reg, "country": cf_cc, "country_code": cf_cc}
    if not _is_public_ip(ip):
        return {"city": "Local / Chicago", "region": "Illinois", "country": "United States", "country_code": "US"}
    now_i = int(time.time())
    with IP_GEO_LOCK:
        cached = IP_GEO_MEM.get(ip)
        if cached and now_i - cached.get("updated_at", 0) < 86400 * 30:
            return cached
    try:
        conn = db_conn()
        row = conn.execute("SELECT city, region, country, country_code, updated_at FROM ip_geo_cache WHERE ip=?", (ip,)).fetchone()
        conn.close()
        if row and now_i - int(row["updated_at"] or 0) < 86400 * 30:
            d = {"city": row["city"] or "", "region": row["region"] or "", "country": row["country"] or "", "country_code": row["country_code"] or "", "updated_at": int(row["updated_at"] or 0)}
            with IP_GEO_LOCK:
                IP_GEO_MEM[ip] = d
            return d
    except Exception:
        pass
    # Trigger background non-blocking lookup so page load stays instant!
    with IP_GEO_LOCK:
        if ip not in IP_GEO_INFLIGHT:
            IP_GEO_INFLIGHT.add(ip)
            threading.Thread(target=_geo_lookup_worker, args=(ip, vkey), daemon=True).start()
    return {"city": "", "region": "", "country": "", "country_code": ""}


def mp_prune_locked(game_id, now_ts):
    room = MP_LOBBIES.get(game_id)
    if not room:
        return {}
    stale = [pid for pid, p in room.items() if now_ts - p.get("ts", 0) > 15.0]
    for pid in stale:
        room.pop(pid, None)
        MP_FRAMES.pop((game_id, pid), None)
    return room


def _oauth_make_state(provider):
    st = secrets.token_urlsafe(24)
    now = time.time()
    with OAUTH_LOCK:
        for k in [k for k, v in OAUTH_STATES.items() if v[1] < now]:
            OAUTH_STATES.pop(k, None)
        OAUTH_STATES[st] = (provider, now + 600)
    return st


def _oauth_consume_state(state, provider):
    if not state:
        return False
    now = time.time()
    with OAUTH_LOCK:
        val = OAUTH_STATES.pop(state, None)
    return bool(val and val[0] == provider and val[1] >= now)


def _oauth_upsert_user_and_session(provider, provider_uid, email, display_name, picture_url=""):
    email = (email or "").strip().lower()
    if not email:
        email = f"{provider}_{provider_uid}@oauth.godsgoddessesandkings.com"
    base_name = re.sub(r"[^A-Za-z0-9_ ]+", "", (display_name or "").strip()).replace(" ", "_")[:18] or f"{provider.title()}Hero"
    conn = db_conn()
    row = conn.execute("SELECT * FROM users WHERE lower(email) = lower(?)", (email,)).fetchone()
    now_i = int(time.time())
    if row:
        uid = row["id"]
        if picture_url and not (row["custom_avatar"] or ""):
            conn.execute("UPDATE users SET custom_avatar=? WHERE id=?", (picture_url[:400], uid))
    else:
        uname = base_name
        suffix = 1
        while conn.execute("SELECT 1 FROM users WHERE lower(username)=lower(?)", (uname,)).fetchone():
            uname = f"{base_name[:14]}_{suffix}"
            suffix += 1
        pw_hash = hash_pw(secrets.token_urlsafe(24))
        cur = conn.execute(
            "INSERT INTO users (username, email, password_hash, hero_avatar, custom_avatar, tier, created_at) VALUES (?,?,?,?,?,?,?)",
            (uname, email, pw_hash, "king", picture_url[:400] if picture_url else "", "free", now_i),
        )
        uid = cur.lastrowid
    token = secrets.token_urlsafe(32)
    conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)", (token, uid, now_i))
    conn.commit()
    conn.close()
    return token


def get_site_setting(key, default=""):
    try:
        conn = db_conn()
        row = conn.execute("SELECT value FROM site_settings WHERE key=?", (key,)).fetchone()
        conn.close()
        return row["value"] if row and row["value"] is not None else default
    except Exception:
        return default


def set_site_setting(key, value):
    conn = db_conn()
    conn.execute("INSERT OR REPLACE INTO site_settings (key, value) VALUES (?,?)", (key, str(value or "")))
    conn.commit()
    conn.close()


def get_site_reviews_summary(limit=30):
    conn = db_conn()
    agg = conn.execute("SELECT COUNT(*) as cnt, COALESCE(AVG(rating), 0) as avg_r FROM site_reviews").fetchone()
    rows = [dict(r) for r in conn.execute(
        "SELECT id, reviewer_name, rating, comment, created_at FROM site_reviews ORDER BY id DESC LIMIT ?",
        (limit,),
    ).fetchall()]
    conn.close()
    cnt = int(agg["cnt"] or 0)
    avg = round(float(agg["avg_r"] or 0), 1) if cnt > 0 else 0.0
    return {
        "count": cnt,
        "avg": avg,
        "reviews": rows,
        "google_review_url": get_site_setting("google_review_url", "").strip(),
    }


SOCIAL_REACTIONS_ALLOWED = ("❤️", "🔥", "👑", "⚡")
SOCIAL_CATEGORIES = (
    "General",
    "Official Drop",
    "Game Highlight",
    "Hero Art",
    "Episode React",
    "Chicago Shoutout",
    "Merch Flex",
)


def get_official_social_links():
    raw = get_site_setting("official_social_links", "").strip()
    defaults = {
        "tiktok": "",
        "instagram": "",
        "facebook": "",
        "youtube": "",
        "twitter": "",
        "itchio": "https://jojoicry.itch.io/chicago-sky-hero-3d-rise-of-the-heroes",
        "google_review_url": get_site_setting("google_review_url", "").strip(),
    }
    if raw:
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, dict):
                for k in ("tiktok", "instagram", "facebook", "youtube", "twitter", "itchio"):
                    v = str(parsed.get(k, "") or "").strip()
                    if v and v.startswith(("https://", "http://")):
                        defaults[k] = v
                    elif k in parsed and v == "":
                        defaults[k] = ""
        except Exception:
            pass
    return defaults


def get_social_feed_data(user=None, visitor_key="", tab="all", category="", tag="", author="", limit=30):
    limit = max(1, min(int(limit or 30), 60))
    ukey = f"u:{user['id']}" if user else (f"v:{visitor_key}" if visitor_key else "")
    uid = user["id"] if user else 0
    conn = db_conn()
    where = []
    params = []
    if tab == "official":
        where.append("(tier = 'founder' OR category = 'Official Drop')")
    elif tab == "following" and uid:
        where.append("(user_id IN (SELECT following_id FROM social_follows WHERE follower_id = ?) OR user_id = ?)")
        params.extend([uid, uid])
    if category and category != "All":
        where.append("category = ?")
        params.append(category)
    if tag:
        clean_t = re.sub(r"[^A-Za-z0-9_]", "", tag.lstrip("#"))
        if clean_t:
            where.append("LOWER(body) LIKE ?")
            params.append(f"%#{clean_t.lower()}%")
    if author:
        where.append("LOWER(username) = LOWER(?)")
        params.append(author)
    where_sql = ("WHERE " + " AND ".join(where)) if where else ""
    posts = [dict(r) for r in conn.execute(
        f"SELECT id, user_id, username, hero_avatar, custom_avatar, tier, category, body, image_url, pinned, created_at FROM social_posts {where_sql} ORDER BY pinned DESC, id DESC LIMIT ?",
        tuple(params) + (limit,),
    ).fetchall()]

    following_set = set()
    if uid:
        for fr in conn.execute("SELECT following_id FROM social_follows WHERE follower_id = ?", (uid,)).fetchall():
            following_set.add(fr["following_id"])

    # Aggregate reactions & comments for returned posts
    post_ids = [p["id"] for p in posts]
    react_map = {}
    my_react_map = {}
    comment_map = {}
    follower_counts = {}
    if post_ids:
        ph = ",".join("?" for _ in post_ids)
        for rr in conn.execute(
            f"SELECT post_id, reaction, COUNT(*) as c FROM social_reactions WHERE post_id IN ({ph}) GROUP BY post_id, reaction",
            tuple(post_ids),
        ).fetchall():
            react_map.setdefault(rr["post_id"], {})[rr["reaction"]] = rr["c"]
        if ukey:
            for mr in conn.execute(
                f"SELECT post_id, reaction FROM social_reactions WHERE post_id IN ({ph}) AND user_key = ?",
                tuple(post_ids) + (ukey,),
            ).fetchall():
                my_react_map.setdefault(mr["post_id"], []).append(mr["reaction"])
        for cm in conn.execute(
            f"SELECT id, post_id, user_id, username, hero_avatar, custom_avatar, tier, body, created_at FROM social_comments WHERE post_id IN ({ph}) ORDER BY id ASC",
            tuple(post_ids),
        ).fetchall():
            comment_map.setdefault(cm["post_id"], []).append(dict(cm))
        author_ids = list({p["user_id"] for p in posts if p["user_id"]})
        if author_ids:
            aph = ",".join("?" for _ in author_ids)
            for fc in conn.execute(
                f"SELECT following_id, COUNT(*) as c FROM social_follows WHERE following_id IN ({aph}) GROUP BY following_id",
                tuple(author_ids),
            ).fetchall():
                follower_counts[fc["following_id"]] = fc["c"]

    for p in posts:
        rc = react_map.get(p["id"], {})
        p["reactions"] = {em: int(rc.get(em, 0)) for em in SOCIAL_REACTIONS_ALLOWED}
        p["total_reactions"] = sum(p["reactions"].values())
        p["my_reactions"] = my_react_map.get(p["id"], [])
        c_list = comment_map.get(p["id"], [])
        p["comments_count"] = len(c_list)
        p["comments"] = c_list[-20:]
        p["is_following"] = p["user_id"] in following_set
        p["author_followers"] = follower_counts.get(p["user_id"], 0)
        p["can_delete"] = bool(uid and (p["user_id"] == uid or (user and user.get("tier") == "founder")))

    # Trending hashtags from last 100 posts
    tag_counts = {}
    for br in conn.execute("SELECT body FROM social_posts ORDER BY id DESC LIMIT 100").fetchall():
        for ht in re.findall(r"#([A-Za-z0-9_]{2,28})", br["body"] or ""):
            k = "#" + ht
            tag_counts[k.lower()] = (k, tag_counts.get(k.lower(), (k, 0))[1] + 1)
    trending_tags = [{"tag": v[0], "count": v[1]} for v in sorted(tag_counts.values(), key=lambda x: -x[1])[:10]]

    # Suggested heroes to follow
    sug_rows = conn.execute(
        """SELECT u.id, u.username, u.hero_avatar, u.custom_avatar, u.hero_title, u.tier,
                  (SELECT COUNT(*) FROM social_follows f WHERE f.following_id = u.id) as followers,
                  (SELECT COUNT(*) FROM social_posts sp WHERE sp.user_id = u.id) as posts_cnt
           FROM users u
           ORDER BY (u.tier = 'founder') DESC, posts_cnt DESC, followers DESC, u.id DESC
           LIMIT 10"""
    ).fetchall()
    suggested = []
    for sr in sug_rows:
        d = dict(sr)
        d["is_following"] = sr["id"] in following_set
        d["is_me"] = bool(uid and sr["id"] == uid)
        suggested.append(d)

    total_posts = conn.execute("SELECT COUNT(*) FROM social_posts").fetchone()[0]
    total_comments = conn.execute("SELECT COUNT(*) FROM social_comments").fetchone()[0]
    total_reactions = conn.execute("SELECT COUNT(*) FROM social_reactions").fetchone()[0]
    total_members = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    my_followers = conn.execute("SELECT COUNT(*) FROM social_follows WHERE following_id=?", (uid,)).fetchone()[0] if uid else 0
    my_following = conn.execute("SELECT COUNT(*) FROM social_follows WHERE follower_id=?", (uid,)).fetchone()[0] if uid else 0
    conn.close()

    return {
        "posts": posts,
        "trending_tags": trending_tags,
        "suggested_heroes": suggested,
        "official_links": get_official_social_links(),
        "categories": list(SOCIAL_CATEGORIES),
        "stats": {
            "total_posts": total_posts,
            "total_comments": total_comments,
            "total_reactions": total_reactions,
            "total_members": total_members,
        },
        "me": {
            "logged_in": bool(user),
            "user": user,
            "followers": my_followers,
            "following": my_following,
        },
    }


def get_active_live_players_list():
    now_ts = time.time()
    out = []
    with MP_LOCK:
        for gid in list(MP_LOBBIES.keys()):
            room = mp_prune_locked(gid, now_ts)
            is_site = gid.startswith("site:")
            for pid, p in room.items():
                fr = MP_FRAMES.get((gid, pid))
                has_frame = bool(fr and (now_ts - fr.get("ts", 0) < 25.0))
                out.append({
                    "kind": "site" if is_site else "game",
                    "game_id": gid,
                    "game_title": GAME_TITLE_MAP.get(gid, gid),
                    "peer_id": pid,
                    "name": p.get("name", "Visitor" if is_site else "Player"),
                    "score": int(p.get("score", 0) or 0),
                    "device": p.get("device", "PC"),
                    "city": p.get("city", ""),
                    "region": p.get("region", ""),
                    "country": p.get("country", ""),
                    "status": (fr.get("status", "") if fr else p.get("status", "")),
                    "has_frame": has_frame,
                    "updated_ago": max(0, int(now_ts - p.get("ts", now_ts))),
                })
    out.sort(key=lambda x: (x["kind"] == "site", not x["has_frame"], x["updated_ago"], -x["score"]))
    return out


class GGKHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass  # Keep console clean

    def send_json(self, obj, status=200, extra_headers=None):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_html(self, html_str, status=200):
        body = html_str.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length <= 0 or length > 8_000_000:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def get_current_user(self):
        cookie_hdr = self.headers.get("Cookie", "")
        if not cookie_hdr:
            return None
        c = http.cookies.SimpleCookie()
        try:
            c.load(cookie_hdr)
        except Exception:
            return None
        if "ggk_session" not in c:
            return None
        token = c["ggk_session"].value
        conn = db_conn()
        row = conn.execute(
            "SELECT u.id, u.username, u.email, u.hero_avatar, u.custom_avatar, u.hero_title, u.superpower, u.bio, COALESCE(u.xp,0) as xp, u.tier, u.created_at FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.token = ?",
            (token,),
        ).fetchone()
        conn.close()
        if not row:
            return None
        d = dict(row)
        d["rank"] = calc_hero_rank(d.get("xp", 0))
        return d

    def parse_traffic_source(self, ref_url, qs=None):
        qs = qs or {}
        ref = (ref_url or "").strip()[:400]
        utm_source = (qs.get("utm_source", [""])[0] or "").strip()
        keyword = ""
        for k in ("utm_term", "q", "query", "keyword", "kw", "search", "utm_campaign"):
            val = (qs.get(k, [""])[0] or "").strip()
            if val:
                keyword = val[:120]
                break
        source = "Direct"
        if utm_source:
            source = utm_source[:40].title()
        elif ref:
            try:
                p = urllib.parse.urlparse(ref)
                host = (p.hostname or "").lower()
                if not host or "godsgoddessesandkings.com" in host or "gods-goddesses-and-kings.onrender.com" in host or host in ("localhost", "127.0.0.1"):
                    source = "Direct"
                elif "google." in host:
                    source = "Google Search"
                elif "bing." in host:
                    source = "Bing Search"
                elif "yahoo." in host:
                    source = "Yahoo Search"
                elif "duckduckgo." in host:
                    source = "DuckDuckGo"
                elif "yandex." in host:
                    source = "Yandex Search"
                elif "naver." in host:
                    source = "Naver Search"
                elif "baidu." in host:
                    source = "Baidu Search"
                elif "facebook." in host or host == "fb.com" or host.endswith(".fb.com"):
                    source = "Facebook"
                elif "instagram." in host:
                    source = "Instagram"
                elif "tiktok." in host:
                    source = "TikTok"
                elif host in ("t.co", "x.com", "twitter.com") or "twitter." in host:
                    source = "X / Twitter"
                elif "youtube." in host or host == "youtu.be":
                    source = "YouTube"
                elif "reddit." in host:
                    source = "Reddit"
                elif "itch.io" in host:
                    source = "itch.io"
                else:
                    source = host[:48]
                if not keyword and p.query:
                    rqs = urllib.parse.parse_qs(p.query)
                    for rk in ("q", "p", "query", "text", "wd", "search"):
                        rval = (rqs.get(rk, [""])[0] or "").strip()
                        if rval:
                            keyword = rval[:120]
                            break
            except Exception:
                source = "Direct"
        return ref, source, keyword

    def record_visit(self, path, ref_override=None, qs=None):
        try:
            ua = (self.headers.get("User-Agent") or "").lower()
            device = "Phone" if any(k in ua for k in ("mobile", "android", "iphone", "ipad")) else "PC"
            xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            ip = xff or (self.client_address[0] if self.client_address else "local")
            vkey = hashlib.sha256(f"{ip}|{ua[:80]}".encode("utf-8")).hexdigest()[:16]
            geo = get_visitor_geo(ip, self.headers, vkey=vkey)
            raw_ref = ref_override if ref_override is not None else (self.headers.get("Referer") or "")
            ref, source, keyword = self.parse_traffic_source(raw_ref, qs)
            now = int(time.time())
            conn = db_conn()
            # Avoid double-counting rapid reloads within 15s from same device/path
            recent = conn.execute(
                "SELECT id, source, keyword, COALESCE(city,'') as city FROM visits WHERE visitor_key=? AND path=? AND created_at > ? ORDER BY id DESC LIMIT 1",
                (vkey, path, now - 15),
            ).fetchone()
            if not recent:
                conn.execute(
                    "INSERT INTO visits (visitor_key, path, device, referrer, source, keyword, city, region, country, country_code, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (vkey, path, device, ref, source, keyword, geo["city"], geo["region"], geo["country"], geo["country_code"], now),
                )
                conn.commit()
            elif (source != "Direct" and recent["source"] == "Direct") or (keyword and not recent["keyword"]) or (geo["city"] and not recent["city"]):
                conn.execute(
                    "UPDATE visits SET referrer=?, source=?, keyword=?, city=CASE WHEN city='' THEN ? ELSE city END, region=CASE WHEN region='' THEN ? ELSE region END, country=CASE WHEN country='' THEN ? ELSE country END, country_code=CASE WHEN country_code='' THEN ? ELSE country_code END WHERE id=?",
                    (ref or "", source, keyword, geo["city"], geo["region"], geo["country"], geo["country_code"], recent["id"]),
                )
                conn.commit()
            conn.close()
        except Exception:
            pass

    def get_visit_stats(self):
        now = int(time.time())
        conn = db_conn()
        total = conn.execute("SELECT COUNT(*) FROM visits").fetchone()[0]
        unique = conn.execute("SELECT COUNT(DISTINCT visitor_key) FROM visits").fetchone()[0]
        today = conn.execute("SELECT COUNT(*) FROM visits WHERE created_at >= ?", (now - 86400,)).fetchone()[0]
        online = conn.execute("SELECT COUNT(DISTINCT visitor_key) FROM visits WHERE created_at >= ?", (now - 300,)).fetchone()[0]
        mobile = conn.execute("SELECT COUNT(*) FROM visits WHERE device='Phone'").fetchone()[0]
        pc = conn.execute("SELECT COUNT(*) FROM visits WHERE device='PC'").fetchone()[0]
        conn.close()
        return {"total": total, "unique": unique, "today": today, "online": max(1, online), "mobile": mobile, "pc": pc}

    def _extract_admin_token(self):
        hdr_tok = (self.headers.get("X-Admin-Token") or "").strip()
        if hdr_tok:
            return hdr_tok
        cookie_hdr = self.headers.get("Cookie", "")
        if not cookie_hdr:
            return ""
        c = http.cookies.SimpleCookie()
        try:
            c.load(cookie_hdr)
        except Exception:
            return ""
        return c["ggk_admin"].value.strip() if "ggk_admin" in c else ""

    def is_admin(self):
        tok = self._extract_admin_token()
        if not tok:
            return False
        if tok in ADMIN_TOKENS:
            return True
        try:
            conn = db_conn()
            row = conn.execute("SELECT 1 FROM admin_sessions WHERE token = ?", (tok,)).fetchone()
            conn.close()
            if row:
                ADMIN_TOKENS.add(tok)
                return True
        except Exception:
            pass
        return False

    def serve_file(self, full_path, support_range=False):
        if not os.path.isfile(full_path):
            self.send_json({"error": "Not found"}, 404)
            return
        file_size = os.path.getsize(full_path)
        ctype, _ = mimetypes.guess_type(full_path)
        if not ctype:
            ctype = "application/octet-stream"
        if full_path.endswith(".js"):
            ctype = "application/javascript; charset=utf-8"
        elif full_path.endswith(".css"):
            ctype = "text/css; charset=utf-8"
        elif full_path.endswith(".html"):
            ctype = "text/html; charset=utf-8"
        elif full_path.endswith(".mp4"):
            ctype = "video/mp4"

        range_hdr = self.headers.get("Range") if support_range else None
        if range_hdr and range_hdr.startswith("bytes="):
            m = re.match(r"bytes=(\d*)-(\d*)", range_hdr)
            if m:
                start = int(m.group(1)) if m.group(1) else 0
                req_end = int(m.group(2)) if m.group(2) else (start + 786_432 - 1)
                # Cap each 206 stream chunk at 768 KB so mobile proxies & phones stream smoothly without 1 MB cutoffs
                end = min(req_end, start + 786_432 - 1, file_size - 1)
                if start >= file_size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{file_size}")
                    self.end_headers()
                    return
                chunk_len = end - start + 1
                self.send_response(206)
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
                self.send_header("Content-Length", str(chunk_len))
                self.end_headers()
                with open(full_path, "rb") as f:
                    f.seek(start)
                    remaining = chunk_len
                    while remaining > 0:
                        buf = f.read(min(65536, remaining))
                        if not buf:
                            break
                        try:
                            self.wfile.write(buf)
                        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                            break
                        remaining -= len(buf)
                return

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        if support_range:
            self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(file_size))
        self.end_headers()
        with open(full_path, "rb") as f:
            while True:
                buf = f.read(65536)
                if not buf:
                    break
                try:
                    self.wfile.write(buf)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    break

    def safe_join(self, root_dir, rel_path):
        rel_path = urllib.parse.unquote(rel_path).lstrip("/")
        if not rel_path or rel_path.endswith("/"):
            rel_path = rel_path + "index.html"
        target = os.path.abspath(os.path.join(root_dir, rel_path))
        root_abs = os.path.abspath(root_dir)
        if not target.startswith(root_abs):
            return None
        if os.path.isdir(target):
            target = os.path.join(target, "index.html")
        return target

    def end_headers(self):
        super().end_headers()
        if getattr(self, "_head_only", False) and not getattr(self, "_null_active", False):
            class _NullWriter:
                def write(self, b): return len(b)
                def flush(self): pass
            self._orig_wfile = self.wfile
            self._null_active = True
            self.wfile = _NullWriter()

    def do_HEAD(self):
        self._head_only = True
        self._null_active = False
        self._orig_wfile = self.wfile
        try:
            self.do_GET()
        finally:
            if getattr(self, "_null_active", False):
                self.wfile = self._orig_wfile
            self._head_only = False
            self._null_active = False

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        # Permanent 301 redirect from legacy onrender.com URL -> official godsgoddessesandkings.com (preserves path, query & SEO!)
        req_host = (self.headers.get("Host") or "").split(":")[0].lower()
        if req_host == "gods-goddesses-and-kings.onrender.com" and path != "/api/health" and PUBLIC_CANONICAL_URL.startswith("https://godsgoddessesandkings.com"):
            dest = f"{PUBLIC_CANONICAL_URL}{self.path}"
            self.send_response(301)
            self.send_header("Location", dest)
            self.send_header("Cache-Control", "public, max-age=3600")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        # SEO: robots.txt, sitemap.xml, rss.xml & IndexNow worldwide search engine verification
        if path == "/robots.txt":
            txt = (
                "User-agent: *\n"
                "Allow: /\n"
                "Disallow: /admin\n"
                "Disallow: /api/\n"
                f"Sitemap: {PUBLIC_CANONICAL_URL}/sitemap.xml\n"
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(txt)))
            self.end_headers()
            self.wfile.write(txt)
            return

        if path == f"/{INDEXNOW_KEY}.txt":
            txt = INDEXNOW_KEY.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(txt)))
            self.end_headers()
            self.wfile.write(txt)
            return

        if path == "/sitemap.xml":
            today = time.strftime("%Y-%m-%d", time.gmtime())
            urls = [
                ("/", "daily", "1.0"),
                ("/about", "monthly", "0.8"),
                ("/directions", "weekly", "0.9"),
                ("/comics", "weekly", "0.9"),
                ("/lore", "weekly", "0.9"),
                ("/news", "daily", "0.9"),
                ("/rss.xml", "daily", "0.7"),
                ("/downloads", "weekly", "0.8"),
                ("/casino", "weekly", "0.8"),
                ("/episodes/1", "weekly", "0.9"),
                ("/episodes/2", "weekly", "0.9"),
                ("/episodes/3", "weekly", "0.9"),
                ("/episodes/4", "weekly", "0.9"),
                ("/episodes/5", "daily", "1.0"),
                ("/episodes/6", "weekly", "0.9"),
                ("/social", "daily", "0.95"),
                ("/privacy", "monthly", "0.4"),
                ("/data-deletion", "monthly", "0.4"),
            ] + [(g["url"], "weekly", "0.9") for g in GAMES]
            items = "\n".join(
                f"  <url><loc>{PUBLIC_CANONICAL_URL}{u}</loc><lastmod>{today}</lastmod><changefreq>{cf}</changefreq><priority>{pr}</priority></url>"
                for u, cf, pr in urls
            )
            xml = (
                '<?xml version="1.0" encoding="UTF-8"?>\n'
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                f"{items}\n"
                "</urlset>\n"
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/xml; charset=utf-8")
            self.send_header("Content-Length", str(len(xml)))
            self.end_headers()
            self.wfile.write(xml)
            return

        if path in ("/rss.xml", "/feed.xml", "/feed"):
            conn = db_conn()
            posts = [dict(r) for r in conn.execute("SELECT id, title, category, author, body, created_at FROM news_posts ORDER BY id DESC LIMIT 25").fetchall()]
            conn.close()
            def xesc(v):
                return str(v or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            items_xml = "\n".join(
                f"  <item>\n"
                f"    <title>{xesc(p['title'])}</title>\n"
                f"    <link>{PUBLIC_CANONICAL_URL}/news#post-{p['id']}</link>\n"
                f"    <guid isPermaLink=\"false\">ggk-news-{p['id']}</guid>\n"
                f"    <category>{xesc(p['category'])}</category>\n"
                f"    <pubDate>{time.strftime('%a, %d %b %Y %H:%M:%S +0000', time.gmtime(p['created_at'] or int(time.time())))}</pubDate>\n"
                f"    <description>{xesc(p['body'])}</description>\n"
                f"  </item>"
                for p in posts
            )
            rss = (
                '<?xml version="1.0" encoding="UTF-8"?>\n'
                '<rss version="2.0"><channel>\n'
                f'  <title>Gods, Goddesses &amp; Kings — Chicago Superhero News &amp; Games</title>\n'
                f'  <link>{PUBLIC_CANONICAL_URL}/news</link>\n'
                f'  <description>Official news, 3D animated episodes, 40 free browser games (3D action, racing, cards, tiles &amp; board classics), digital comics, and merch updates from Gods, Goddesses &amp; Kings in Chicago, Illinois.</description>\n'
                f'  <language>en-us</language>\n'
                f'{items_xml}\n'
                '</channel></rss>\n'
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/rss+xml; charset=utf-8")
            self.send_header("Content-Length", str(len(rss)))
            self.end_headers()
            self.wfile.write(rss)
            return

        if path in ("/about", "/about-us"):
            self.record_visit("/about", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "about.html"))

        if path in ("/directions", "/how-to", "/help", "/guide"):
            self.record_visit("/directions", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "directions.html"))

        if path in ("/comics", "/comic"):
            self.record_visit("/comics", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "comics.html"))

        if path in ("/lore", "/heroes", "/encyclopedia"):
            self.record_visit("/lore", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "lore.html"))

        if path in ("/news", "/blog"):
            self.record_visit("/news", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "news.html"))

        if path in ("/downloads", "/wallpapers", "/coloring"):
            self.record_visit("/downloads", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "downloads.html"))

        if path in ("/casino", "/casino-lounge", "/slots", "/blackjack", "/roulette", "/poker"):
            self.record_visit("/casino", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "casino.html"))

        if path in ("/social", "/community", "/social-feed"):
            self.record_visit("/social", qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "social.html"))

        if path == "/admin":
            fpath = os.path.join(PUBLIC_DIR, "admin.html")
            with open(fpath, "rb") as f:
                data = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Pragma", "no-cache")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if path == "/api/admin/live-players":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            return self.send_json({"ok": True, "players": get_active_live_players_list()})

        if path == "/api/admin/spectate":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            gid = clean_text((qs.get("game_id", [""])[0] or ""), 48).lower()
            pid = clean_text((qs.get("peer_id", [""])[0] or ""), 48)
            now_ts = time.time()
            with MP_LOCK:
                p = (MP_LOBBIES.get(gid) or {}).get(pid)
                fr = MP_FRAMES.get((gid, pid))
                if not p and not fr:
                    return self.send_json({"ok": False, "active": False, "error": "Player is no longer in this game"})
                frame_url = fr.get("frame", "") if (fr and now_ts - fr.get("ts", 0) < 30.0) else ""
                p_name = (p.get("name") if p else (fr.get("name") if fr else "Player"))
                p_score = int((p.get("score") if p else (fr.get("score") if fr else 0)) or 0)
                p_dev = (p.get("device", "PC") if p else "PC")
                p_city = (p.get("city", "") if p else "")
                p_reg = (p.get("region", "") if p else "")
                p_ctry = (p.get("country", "") if p else "")
                p_stat = (fr.get("status", "") if fr else (p.get("status", "") if p else ""))
                p_ago = max(0, int(now_ts - (fr.get("ts") if fr else p.get("ts", now_ts))))
            conn = db_conn()
            thread = [dict(r) for r in conn.execute(
                "SELECT id, game_id, peer_id, player_name, sender, text, created_at FROM founder_player_chats WHERE (peer_id=? OR peer_id='all') AND created_at > ? ORDER BY id ASC LIMIT 40",
                (pid, int(now_ts) - 7200),
            ).fetchall()]
            conn.close()
            return self.send_json({
                "ok": True,
                "active": True,
                "kind": "site" if gid.startswith("site:") else "game",
                "game_id": gid,
                "game_title": GAME_TITLE_MAP.get(gid, gid),
                "peer_id": pid,
                "name": p_name,
                "score": p_score,
                "device": p_dev,
                "city": p_city,
                "region": p_reg,
                "country": p_ctry,
                "status": p_stat,
                "frame": frame_url,
                "updated_ago": p_ago,
                "thread": thread,
            })

        if path == "/api/admin/overview":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            conn = db_conn()
            users = [dict(r) for r in conn.execute("SELECT id, username, email, hero_title, tier, created_at FROM users ORDER BY id DESC LIMIT 100").fetchall()]
            orders = [dict(r) for r in conn.execute("SELECT * FROM orders ORDER BY id DESC LIMIT 100").fetchall()]
            msgs = [dict(r) for r in conn.execute("SELECT id, channel, username, text, created_at FROM chat_messages ORDER BY id DESC LIMIT 150").fetchall()]
            dms = [dict(r) for r in conn.execute(
                """SELECT d.id, d.text, d.created_at, s.username as sender_name, r.username as receiver_name
                   FROM direct_messages d
                   LEFT JOIN users s ON d.sender_id = s.id
                   LEFT JOIN users r ON d.receiver_id = r.id
                   ORDER BY d.id DESC LIMIT 120"""
            ).fetchall()]
            heroes = [dict(r) for r in conn.execute("SELECT id, username, hero_name, power_theme, tagline, image_url, COALESCE(in_game_roster, 1) as in_game_roster, COALESCE(movie_opt_in, 0) as movie_opt_in, COALESCE(movie_role_note, '') as movie_role_note, COALESCE(consent_accepted, 0) as consent_accepted, COALESCE(consent_at, 0) as consent_at, created_at FROM custom_heroes ORDER BY id DESC LIMIT 60").fetchall()]
            recent_visits = [dict(r) for r in conn.execute("SELECT visitor_key, path, device, COALESCE(referrer,'') as referrer, COALESCE(NULLIF(source,''),'Direct') as source, COALESCE(keyword,'') as keyword, COALESCE(city,'') as city, COALESCE(region,'') as region, COALESCE(country,'') as country, COALESCE(country_code,'') as country_code, created_at FROM visits ORDER BY id DESC LIMIT 60").fetchall()]
            visitor_locations = [dict(r) for r in conn.execute("SELECT COALESCE(NULLIF(city,''),'Unknown City') as city, COALESCE(region,'') as region, COALESCE(country,'') as country, COALESCE(country_code,'') as country_code, COUNT(*) as visits, COUNT(DISTINCT visitor_key) as unique_visitors, MAX(created_at) as last_seen FROM visits WHERE COALESCE(city,'') != '' OR COALESCE(country,'') != '' GROUP BY city, region, country, country_code ORDER BY visits DESC LIMIT 30").fetchall()]
            traffic_sources = [dict(r) for r in conn.execute("SELECT COALESCE(NULLIF(source,''),'Direct') as source, COUNT(*) as cnt FROM visits GROUP BY COALESCE(NULLIF(source,''),'Direct') ORDER BY cnt DESC LIMIT 20").fetchall()]
            referring_websites = [dict(r) for r in conn.execute("SELECT CASE WHEN referrer IS NULL OR referrer = '' THEN 'Direct (Typed URL / Bookmark / App)' ELSE referrer END as website, COALESCE(NULLIF(source,''),'Direct') as source, COUNT(*) as cnt, MAX(created_at) as last_seen FROM visits GROUP BY website, source ORDER BY cnt DESC LIMIT 25").fetchall()]
            search_keywords = [dict(r) for r in conn.execute("SELECT keyword, COALESCE(NULLIF(source,''),'Direct') as source, COUNT(*) as cnt, MAX(created_at) as last_seen FROM visits WHERE keyword IS NOT NULL AND keyword != '' GROUP BY keyword, COALESCE(NULLIF(source,''),'Direct') ORDER BY cnt DESC LIMIT 30").fetchall()]
            top_pages = [dict(r) for r in conn.execute("SELECT path, COUNT(*) as cnt FROM visits GROUP BY path ORDER BY cnt DESC LIMIT 15").fetchall()]
            news_posts = [dict(r) for r in conn.execute("SELECT id, title, category, author, image_url, body, created_at FROM news_posts ORDER BY id DESC LIMIT 30").fetchall()]
            polls = [dict(r) for r in conn.execute("SELECT id, question, options_json, created_at FROM polls ORDER BY id DESC LIMIT 15").fetchall()]
            recent_scores = [dict(r) for r in conn.execute("SELECT game_id, username, hero, score, created_at FROM scores ORDER BY id DESC LIMIT 30").fetchall()]
            player_feedback = [dict(r) for r in conn.execute("SELECT id, game_id, peer_id, player_name, sender, text, created_at FROM founder_player_chats ORDER BY id DESC LIMIT 50").fetchall()]
            social_posts_admin = [dict(r) for r in conn.execute("SELECT id, user_id, username, category, body, image_url, pinned, created_at FROM social_posts ORDER BY pinned DESC, id DESC LIMIT 40").fetchall()]
            sp_cnt = conn.execute("SELECT COUNT(*) FROM social_posts").fetchone()[0]
            rev_summary = get_site_reviews_summary(40)
            u_cnt = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            v_cnt = conn.execute("SELECT COUNT(*) FROM users WHERE tier IN ('vip_monthly','vip_lifetime','founder')").fetchone()[0]
            o_cnt = conn.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
            o_rev = conn.execute("SELECT COALESCE(SUM(total_cents),0) FROM orders").fetchone()[0]
            m_cnt = conn.execute("SELECT COUNT(*) FROM chat_messages").fetchone()[0] + conn.execute("SELECT COUNT(*) FROM direct_messages").fetchone()[0]
            h_cnt = conn.execute("SELECT COUNT(*) FROM custom_heroes").fetchone()[0]
            conn.close()
            vstats = self.get_visit_stats()
            live_players = get_active_live_players_list()
            return self.send_json({
                "stats": {
                    "users": u_cnt, "vips": v_cnt, "orders": o_cnt, "order_revenue_cents": o_rev,
                    "messages": m_cnt, "custom_heroes": h_cnt, "social_posts": sp_cnt,
                    "visits_total": vstats["total"], "visits_unique": vstats["unique"],
                    "visits_today": vstats["today"], "online_now": vstats["online"],
                    "visits_mobile": vstats["mobile"], "visits_pc": vstats["pc"],
                    "live_players_now": len(live_players),
                },
                "users": users,
                "orders": orders,
                "messages": msgs,
                "direct_messages": dms,
                "custom_heroes": heroes,
                "recent_visits": recent_visits,
                "visitor_locations": visitor_locations,
                "live_players": live_players,
                "traffic_sources": traffic_sources,
                "referring_websites": referring_websites,
                "search_keywords": search_keywords,
                "top_pages": top_pages,
                "news_posts": news_posts,
                "polls": polls,
                "recent_scores": recent_scores,
                "player_feedback": player_feedback,
                "site_reviews": rev_summary["reviews"],
                "review_avg": rev_summary["avg"],
                "review_count": rev_summary["count"],
                "google_review_url": rev_summary["google_review_url"],
                "social_posts": social_posts_admin,
                "official_social_links": get_official_social_links(),
                "episode_urls": EPISODE_CLOUD_URLS,
            })

        if path == "/api/reviews":
            return self.send_json({"ok": True, **get_site_reviews_summary(30)})

        if path == "/api/social/links":
            return self.send_json({"ok": True, "links": get_official_social_links()})

        if path == "/api/social/feed":
            user = self.get_current_user()
            ua = (self.headers.get("User-Agent") or "").lower()
            xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            ip = xff or (self.client_address[0] if self.client_address else "local")
            vkey = hashlib.sha256(f"{ip}|{ua[:60]}".encode("utf-8")).hexdigest()[:16]
            tab = (qs.get("tab", ["all"])[0] or "all").strip().lower()
            cat = clean_text(qs.get("category", [""])[0] or "", 32)
            tag = clean_text(qs.get("tag", [""])[0] or "", 32)
            author = clean_text(qs.get("author", [""])[0] or "", 32)
            try:
                lim = int(qs.get("limit", ["30"])[0] or "30")
            except Exception:
                lim = 30
            feed = get_social_feed_data(user=user, visitor_key=vkey, tab=tab, category=cat, tag=tag, author=author, limit=lim)
            return self.send_json({"ok": True, **feed})

        # === GOOGLE & FACEBOOK OAUTH 2.0 SIGN-IN ===
        if path == "/api/auth/google/start":
            if not (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET):
                self.send_response(302)
                self.send_header("Location", "/?auth_err=google_not_configured")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            st = _oauth_make_state("google")
            redir = f"{PUBLIC_CANONICAL_URL}/api/auth/google/callback"
            params = urllib.parse.urlencode({
                "client_id": GOOGLE_CLIENT_ID,
                "redirect_uri": redir,
                "response_type": "code",
                "scope": "openid email profile",
                "state": st,
                "prompt": "select_account",
            })
            self.send_response(302)
            self.send_header("Location", f"https://accounts.google.com/o/oauth2/v2/auth?{params}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        if path == "/api/auth/google/callback":
            code = (qs.get("code", [""])[0] or "").strip()
            st = (qs.get("state", [""])[0] or "").strip()
            if not code or not _oauth_consume_state(st, "google") or not (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET):
                self.send_response(302)
                self.send_header("Location", "/?auth_err=google_failed")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            try:
                redir = f"{PUBLIC_CANONICAL_URL}/api/auth/google/callback"
                body = urllib.parse.urlencode({
                    "code": code,
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "redirect_uri": redir,
                    "grant_type": "authorization_code",
                }).encode("utf-8")
                req = urllib.request.Request("https://oauth2.googleapis.com/token", data=body, headers={"Content-Type": "application/x-www-form-urlencoded"})
                with urllib.request.urlopen(req, timeout=10) as resp:
                    tok_data = json.loads(resp.read().decode("utf-8", errors="ignore"))
                at = tok_data.get("access_token", "")
                ureq = urllib.request.Request("https://openidconnect.googleapis.com/v1/userinfo", headers={"Authorization": f"Bearer {at}"})
                with urllib.request.urlopen(ureq, timeout=10) as uresp:
                    prof = json.loads(uresp.read().decode("utf-8", errors="ignore"))
                sid = _oauth_upsert_user_and_session("google", prof.get("sub", ""), prof.get("email", ""), prof.get("name", ""), prof.get("picture", ""))
                self.send_response(302)
                self.send_header("Set-Cookie", f"ggk_session={sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000")
                self.send_header("Location", "/?auth=google_ok")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            except Exception:
                self.send_response(302)
                self.send_header("Location", "/?auth_err=google_failed")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return

        if path == "/api/auth/facebook/start":
            if not (FACEBOOK_APP_ID and FACEBOOK_APP_SECRET):
                self.send_response(302)
                self.send_header("Location", "/?auth_err=facebook_not_configured")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            st = _oauth_make_state("facebook")
            redir = f"{PUBLIC_CANONICAL_URL}/api/auth/facebook/callback"
            params = urllib.parse.urlencode({
                "client_id": FACEBOOK_APP_ID,
                "redirect_uri": redir,
                "state": st,
                "scope": "email,public_profile",
            })
            self.send_response(302)
            self.send_header("Location", f"https://www.facebook.com/v19.0/dialog/oauth?{params}")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        if path == "/api/auth/facebook/callback":
            code = (qs.get("code", [""])[0] or "").strip()
            st = (qs.get("state", [""])[0] or "").strip()
            if not code or not _oauth_consume_state(st, "facebook") or not (FACEBOOK_APP_ID and FACEBOOK_APP_SECRET):
                self.send_response(302)
                self.send_header("Location", "/?auth_err=facebook_failed")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            try:
                redir = f"{PUBLIC_CANONICAL_URL}/api/auth/facebook/callback"
                t_qs = urllib.parse.urlencode({
                    "client_id": FACEBOOK_APP_ID,
                    "redirect_uri": redir,
                    "client_secret": FACEBOOK_APP_SECRET,
                    "code": code,
                })
                with urllib.request.urlopen(f"https://graph.facebook.com/v19.0/oauth/access_token?{t_qs}", timeout=10) as resp:
                    tok_data = json.loads(resp.read().decode("utf-8", errors="ignore"))
                at = tok_data.get("access_token", "")
                p_qs = urllib.parse.urlencode({"fields": "id,name,email,picture.type(large)", "access_token": at})
                with urllib.request.urlopen(f"https://graph.facebook.com/v19.0/me?{p_qs}", timeout=10) as uresp:
                    prof = json.loads(uresp.read().decode("utf-8", errors="ignore"))
                pic = ((prof.get("picture") or {}).get("data") or {}).get("url", "")
                sid = _oauth_upsert_user_and_session("facebook", prof.get("id", ""), prof.get("email", ""), prof.get("name", ""), pic)
                self.send_response(302)
                self.send_header("Set-Cookie", f"ggk_session={sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000")
                self.send_header("Location", "/?auth=facebook_ok")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            except Exception:
                self.send_response(302)
                self.send_header("Location", "/?auth_err=facebook_failed")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return

        # Health & Catalog API
        if path == "/api/health":
            return self.send_json({
                "ok": True,
                "stripe_enabled": bool(STRIPE_SECRET_KEY),
                "printful_enabled": bool(PRINTFUL_API_TOKEN),
                "printful_store_id": PRINTFUL_STORE_ID,
                "webhook_enabled": bool(STRIPE_WEBHOOK_SECRET),
                "google_oauth_enabled": bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET),
                "facebook_oauth_enabled": bool(FACEBOOK_APP_ID and FACEBOOK_APP_SECRET),
            })

        if path == "/api/bootstrap":
            ref_param = (qs.get("ref", [""])[0] or "").strip()
            self.record_visit("/", ref_override=ref_param, qs=qs)
            user = self.get_current_user()
            vip = is_vip_tier(user["tier"]) if user else False
            eps = []
            for e in EPISODES:
                mp4 = os.path.join(CARTOON_DIR, f"Gods_Goddesses_and_Kings_Episode_{e['ep']}_Master.mp4")
                cloud_url = str(EPISODE_CLOUD_URLS.get(str(e["ep"]), "")).strip()
                item = dict(e)
                item["available"] = os.path.isfile(mp4) or bool(cloud_url)
                item["unlocked"] = e["free"] or vip
                if item["unlocked"]:
                    item["video_url"] = f"/media/episodes/{e['ep']}.mp4"
                else:
                    item["video_url"] = None
                eps.append(item)
            vip_game_codes = (
                [
                    {"label": "Starter Coin Vault (+3,000 Coins)", "code": "CHITOWN-COINS2500"},
                    {"label": "Unlock All 6 Family Heroes", "code": "CHITOWN-ALLHEROES"},
                    {"label": "Ultimate Golden Gods + 15,000 Coins", "code": "CHITOWN-GOLDGODS"},
                ]
                if vip
                else []
            )
            return self.send_json({
                "user": user,
                "is_vip": vip,
                "stripe_enabled": bool(STRIPE_SECRET_KEY),
                "google_oauth_enabled": bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET),
                "facebook_oauth_enabled": bool(FACEBOOK_APP_ID and FACEBOOK_APP_SECRET),
                "heroes": VALID_HERO_AVATARS,
                "episodes": eps,
                "games": GAMES,
                "logos": OFFICIAL_LOGOS,
                "merch": MERCH_PRODUCTS,
                "channels": CHAT_CHANNELS,
                "plans": list(MEMBERSHIP_PLANS.values()),
                "vip_game_codes": vip_game_codes,
                "visit_stats": self.get_visit_stats(),
            })

        if path == "/api/chat/history":
            channel = qs.get("channel", ["chicago-heroes"])[0]
            user = self.get_current_user()
            ch_obj = next((c for c in CHAT_CHANNELS if c["id"] == channel), None)
            if not ch_obj:
                return self.send_json({"error": "Invalid channel"}, 400)
            if ch_obj["vip_only"] and not (user and is_vip_tier(user["tier"])):
                return self.send_json({"error": "Royal VIP membership required for #royal-vip-lounge", "vip_locked": True}, 403)
            conn = db_conn()
            rows = conn.execute(
                "SELECT id, channel, username, hero_avatar, custom_avatar, tier, text, created_at FROM chat_messages WHERE channel = ? ORDER BY id DESC LIMIT 60",
                (channel,),
            ).fetchall()
            conn.close()
            msgs = [dict(r) for r in reversed(rows)]
            return self.send_json({"channel": channel, "messages": msgs})

        if path == "/api/profile/me":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in to view your profile"}, 401)
            conn = db_conn()
            scores = [dict(r) for r in conn.execute(
                "SELECT game_id, MAX(score) as best_score, COUNT(*) as plays, MAX(created_at) as last_played FROM scores WHERE LOWER(username) = LOWER(?) GROUP BY game_id ORDER BY best_score DESC",
                (user["username"],),
            ).fetchall()]
            total_scores = conn.execute("SELECT COUNT(*) FROM scores WHERE LOWER(username) = LOWER(?)", (user["username"],)).fetchone()[0]
            heroes = [dict(r) for r in conn.execute(
                "SELECT id, hero_name, power_theme, tagline, image_url, created_at FROM custom_heroes WHERE user_id = ? ORDER BY id DESC LIMIT 12",
                (user["id"],),
            ).fetchall()]
            friends_cnt = conn.execute(
                "SELECT COUNT(*) FROM friendships WHERE status='accepted' AND (user_id=? OR friend_id=?)",
                (user["id"], user["id"]),
            ).fetchone()[0]
            orders = [dict(r) for r in conn.execute(
                "SELECT order_code, total_cents, status, created_at FROM orders WHERE user_id = ? OR LOWER(customer_email) = LOWER(?) ORDER BY id DESC LIMIT 10",
                (user["id"], user["email"]),
            ).fetchall()]
            conn.close()
            return self.send_json({
                "user": user,
                "is_vip": is_vip_tier(user["tier"]),
                "best_scores": scores,
                "total_scores": total_scores,
                "custom_heroes": heroes,
                "friends_count": friends_cnt,
                "orders": orders,
            })

        if path == "/api/news":
            conn = db_conn()
            posts = [dict(r) for r in conn.execute("SELECT id, title, category, author, image_url, body, created_at FROM news_posts ORDER BY id DESC LIMIT 40").fetchall()]
            conn.close()
            return self.send_json({"posts": posts})

        if path == "/api/polls":
            xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            ip = xff or (self.client_address[0] if self.client_address else "local")
            user = self.get_current_user()
            vkey = f"u:{user['id']}" if user else "ip:" + hashlib.sha256(ip.encode()).hexdigest()[:14]
            conn = db_conn()
            rows = conn.execute("SELECT id, question, options_json, created_at FROM polls ORDER BY id DESC LIMIT 12").fetchall()
            out = []
            for r in rows:
                opts = json.loads(r["options_json"] or "[]")
                counts = [0] * len(opts)
                vrows = conn.execute("SELECT option_idx, COUNT(*) as c FROM poll_votes WHERE poll_id=? GROUP BY option_idx", (r["id"],)).fetchall()
                for vr in vrows:
                    if 0 <= vr["option_idx"] < len(counts):
                        counts[vr["option_idx"]] = vr["c"]
                mine = conn.execute("SELECT option_idx FROM poll_votes WHERE poll_id=? AND voter_key=?", (r["id"], vkey)).fetchone()
                out.append({
                    "id": r["id"],
                    "question": r["question"],
                    "options": opts,
                    "counts": counts,
                    "total_votes": sum(counts),
                    "my_vote": mine["option_idx"] if mine else None,
                })
            conn.close()
            return self.send_json({"polls": out})

        if path == "/api/missions":
            user = self.get_current_user()
            day_key = time.strftime("%Y-%m-%d", time.gmtime())
            missions = [
                {"id": "daily_checkin", "title": "🏙️ Daily Chicago HQ Check-In", "desc": "Sign in and report for duty in Chicago!", "xp": 50},
                {"id": "play_arcade", "title": "🎮 Play Any Game in the 40-Game Arcade", "desc": "Launch a game and defend Chicago!", "xp": 75},
                {"id": "read_comic_lore", "title": "📖 Explore Comics or Hero Lore", "desc": "Read a Digital Comic chapter or Hero Bio!", "xp": 60},
                {"id": "vote_poll", "title": "🗳️ Vote in a Live Community Fan Poll", "desc": "Help decide the next episode & merch drop!", "xp": 65},
                {"id": "daily_trivia", "title": "🧠 Complete the Daily Superhero Trivia Quiz", "desc": "Test your Gods, Goddesses & Kings knowledge!", "xp": 120},
            ]
            claimed = set()
            if user:
                conn = db_conn()
                for r in conn.execute("SELECT mission_id FROM missions_log WHERE user_id=? AND day_key=?", (user["id"], day_key)).fetchall():
                    claimed.add(r["mission_id"])
                conn.close()
            for m in missions:
                m["claimed"] = m["id"] in claimed
            return self.send_json({
                "day_key": day_key,
                "missions": missions,
                "xp": user["xp"] if user else 0,
                "rank": user["rank"] if user else calc_hero_rank(0),
            })

        if path == "/api/hero-studio/wall":
            conn = db_conn()
            rows = conn.execute(
                "SELECT ch.id, ch.user_id, ch.username, ch.hero_name, ch.power_theme, ch.tagline, ch.image_url, COALESCE(ch.in_game_roster, 1) as in_game_roster, COALESCE(ch.movie_opt_in, 0) as movie_opt_in, COALESCE(ch.movie_role_note, '') as movie_role_note, ch.created_at, COALESCE(u.tier, 'free') as tier FROM custom_heroes ch LEFT JOIN users u ON ch.user_id = u.id ORDER BY ch.id DESC LIMIT 24"
            ).fetchall()
            conn.close()
            return self.send_json({"heroes": [dict(r) for r in rows]})

        if path == "/api/global-roster":
            conn = db_conn()
            rows = conn.execute(
                "SELECT id, username, hero_name, power_theme, tagline, image_url, COALESCE(movie_opt_in, 0) as movie_opt_in, created_at FROM custom_heroes WHERE COALESCE(in_game_roster, 1) = 1 ORDER BY id DESC LIMIT 24"
            ).fetchall()
            conn.close()
            return self.send_json({"heroes": [dict(r) for r in rows]})

        if path == "/api/friends":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in to view friends & private DMs!"}, 401)
            uid = user["id"]
            q_search = clean_text(qs.get("q", [""])[0], 30).lower()
            conn = db_conn()
            friends = conn.execute(
                """SELECT u.id, u.username, u.hero_avatar, u.custom_avatar, u.hero_title, u.superpower, u.tier
                   FROM friendships f
                   JOIN users u ON u.id = CASE WHEN f.user_id = ? THEN f.friend_id ELSE f.user_id END
                   WHERE (f.user_id = ? OR f.friend_id = ?) AND f.status = 'accepted'
                   ORDER BY u.username ASC""",
                (uid, uid, uid),
            ).fetchall()
            incoming = conn.execute(
                """SELECT f.id as req_id, u.id, u.username, u.hero_avatar, u.custom_avatar, u.hero_title, u.tier
                   FROM friendships f JOIN users u ON u.id = f.user_id
                   WHERE f.friend_id = ? AND f.status = 'pending' ORDER BY f.id DESC""",
                (uid,),
            ).fetchall()
            outgoing = conn.execute(
                """SELECT f.id as req_id, u.id, u.username, u.hero_avatar, u.custom_avatar, u.hero_title, u.tier
                   FROM friendships f JOIN users u ON u.id = f.friend_id
                   WHERE f.user_id = ? AND f.status = 'pending' ORDER BY f.id DESC""",
                (uid,),
            ).fetchall()
            if q_search:
                discover = conn.execute(
                    "SELECT id, username, hero_avatar, custom_avatar, hero_title, superpower, tier FROM users WHERE id != ? AND (lower(username) LIKE ? OR lower(hero_title) LIKE ?) ORDER BY id DESC LIMIT 15",
                    (uid, f"%{q_search}%", f"%{q_search}%"),
                ).fetchall()
            else:
                discover = conn.execute(
                    "SELECT id, username, hero_avatar, custom_avatar, hero_title, superpower, tier FROM users WHERE id != ? ORDER BY id DESC LIMIT 12",
                    (uid,),
                ).fetchall()
            conn.close()
            return self.send_json({
                "friends": [dict(r) for r in friends],
                "incoming": [dict(r) for r in incoming],
                "outgoing": [dict(r) for r in outgoing],
                "discover": [dict(r) for r in discover],
            })

        if path == "/api/dm/history":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in to chat privately with friends!"}, 401)
            try:
                fid = int(qs.get("friend_id", ["0"])[0])
            except ValueError:
                fid = 0
            uid = user["id"]
            conn = db_conn()
            is_fr = conn.execute(
                "SELECT 1 FROM friendships WHERE ((user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?)) AND status='accepted'",
                (uid, fid, fid, uid),
            ).fetchone()
            if not is_fr:
                conn.close()
                return self.send_json({"error": "Add and accept each other as friends to send private DMs!"}, 403)
            rows = conn.execute(
                """SELECT d.id, d.sender_id, d.receiver_id, d.text, d.created_at,
                          u.username, u.hero_avatar, u.custom_avatar, u.tier
                   FROM direct_messages d JOIN users u ON d.sender_id = u.id
                   WHERE (d.sender_id=? AND d.receiver_id=?) OR (d.sender_id=? AND d.receiver_id=?)
                   ORDER BY d.id DESC LIMIT 80""",
                (uid, fid, fid, uid),
            ).fetchall()
            conn.close()
            return self.send_json({"messages": [dict(r) for r in reversed(rows)]})

        if path == "/api/dm/stream":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in required"}, 401)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Pragma", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            q = queue.Queue(maxsize=40)
            entry = (q, user["id"])
            with sse_lock:
                dm_clients.append(entry)
            try:
                self.wfile.write(b": dm-connected\n\n")
                self.wfile.flush()
                while True:
                    try:
                        data = q.get(timeout=20)
                        self.wfile.write(data)
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": keepalive\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass
            finally:
                with sse_lock:
                    if entry in dm_clients:
                        dm_clients.remove(entry)
            return

        if path == "/api/chat/stream":
            channel = qs.get("channel", ["chicago-heroes"])[0]
            user = self.get_current_user()
            ch_obj = next((c for c in CHAT_CHANNELS if c["id"] == channel), None)
            if ch_obj and ch_obj["vip_only"] and not (user and is_vip_tier(user["tier"])):
                return self.send_json({"error": "VIP required"}, 403)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Pragma", "no-cache")
            self.send_header("Connection", "keep-alive")
            self.end_headers()
            q = queue.Queue(maxsize=40)
            entry = (q, channel)
            with sse_lock:
                sse_clients.append(entry)
            try:
                self.wfile.write(b": connected\n\n")
                self.wfile.flush()
                while True:
                    try:
                        data = q.get(timeout=20)
                        self.wfile.write(data)
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": keepalive\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass
            finally:
                with sse_lock:
                    if entry in sse_clients:
                        sse_clients.remove(entry)
            return

        if path == "/api/mp/counts":
            now_ts = time.time()
            counts = {}
            total = 0
            with MP_LOCK:
                for gid in list(MP_LOBBIES.keys()):
                    if gid.startswith("site:"):
                        mp_prune_locked(gid, now_ts)
                        continue
                    room = mp_prune_locked(gid, now_ts)
                    c = len(room)
                    if c > 0:
                        counts[gid] = c
                        total += c
            return self.send_json({"counts": counts, "total": total})

        if path == "/api/scores":
            game_id = qs.get("game_id", [None])[0]
            conn = db_conn()
            if game_id:
                rows = conn.execute(
                    "SELECT game_id, username, hero, tier, score, created_at FROM scores WHERE game_id = ? ORDER BY score DESC LIMIT 15",
                    (game_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT game_id, username, hero, tier, score, created_at FROM scores ORDER BY score DESC LIMIT 25"
                ).fetchall()
            conn.close()
            return self.send_json({"scores": [dict(r) for r in rows]})

        if path == "/api/billing/verify-session":
            sid = qs.get("session_id", [""])[0]
            user = self.get_current_user()
            if not user or not sid or not STRIPE_SECRET_KEY:
                return self.send_json({"error": "Invalid verification request"}, 400)
            try:
                sess = stripe_api_get(f"checkout/sessions/{urllib.parse.quote(sid)}")
                if sess.get("payment_status") == "paid" or sess.get("status") == "complete":
                    plan_id = (sess.get("metadata") or {}).get("plan_id", "vip_monthly")
                    conn = db_conn()
                    conn.execute("UPDATE users SET tier = ? WHERE id = ?", (plan_id, user["id"]))
                    conn.execute(
                        "INSERT INTO memberships (user_id, plan_id, source, ref_code, created_at) VALUES (?,?,?,?,?)",
                        (user["id"], plan_id, "stripe", sid, int(time.time())),
                    )
                    conn.commit()
                    conn.close()
                    return self.send_json({"ok": True, "tier": plan_id})
                return self.send_json({"ok": False, "status": sess.get("payment_status")}, 402)
            except Exception as ex:
                return self.send_json({"error": str(ex)}, 500)

        if path == "/api/store/verify-order":
            sid = qs.get("session_id", [""])[0]
            if not sid or not STRIPE_SECRET_KEY:
                return self.send_json({"error": "Invalid order verification request"}, 400)
            try:
                sess = stripe_api_get(f"checkout/sessions/{urllib.parse.quote(sid)}")
                if sess.get("payment_status") == "paid" or sess.get("status") == "complete":
                    res = process_paid_merch_session(sess)
                    return self.send_json(res)
                return self.send_json({"ok": False, "status": sess.get("payment_status")}, 402)
            except Exception as ex:
                return self.send_json({"error": str(ex)}, 500)

        # Episode MP4 Streaming with VIP Paywall + Range 206 support (Local MP4 or Cloud CDN redirect!)
        m_ep = re.match(r"^/media/episodes/(\d+)\.mp4$", path)
        if m_ep:
            ep_num = int(m_ep.group(1))
            ep_info = next((e for e in EPISODES if e["ep"] == ep_num), None)
            if not ep_info:
                return self.send_json({"error": "Episode not found"}, 404)
            user = self.get_current_user()
            if not ep_info["free"] and not (user and is_vip_tier(user["tier"])):
                return self.send_json({"error": "Royal VIP Membership required to stream this episode!"}, 403)
            mp4_path = os.path.join(CARTOON_DIR, f"Gods_Goddesses_and_Kings_Episode_{ep_num}_Master.mp4")
            if os.path.isfile(mp4_path):
                return self.serve_file(mp4_path, support_range=True)
            cloud_url = str(EPISODE_CLOUD_URLS.get(str(ep_num), "")).strip()
            if cloud_url:
                self.send_response(302)
                self.send_header("Location", cloud_url)
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                return
            return self.send_json({"error": "Episode video not uploaded yet"}, 404)

        # Built-in Legal Pages for Meta/Facebook, Google & Stripe
        if path in ("/privacy", "/privacy-policy", "/data-deletion"):
            self.record_visit(path, qs=qs)
            return self.serve_file(os.path.join(PUBLIC_DIR, "privacy.html"))

        if path.startswith("/uploads/heroes/"):
            rel = path[len("/uploads/heroes/"):]
            full = self.safe_join(UPLOADS_HERO_DIR, rel)
            if full and os.path.isfile(full):
                return self.serve_file(full)
            return self.send_json({"error": "Not found"}, 404)

        if path.startswith("/uploads/social/"):
            rel = path[len("/uploads/social/"):]
            full = self.safe_join(UPLOADS_SOCIAL_DIR, rel)
            if full and os.path.isfile(full):
                return self.serve_file(full)
            return self.send_json({"error": "Not found"}, 404)

        # Serve Existing Game #1 (Chicago Sky-Hero 3D)
        if path == "/games/sky-hero-3d":
            self.send_response(301)
            self.send_header("Location", "/games/sky-hero-3d/")
            self.end_headers()
            return
        if path.startswith("/games/sky-hero-3d/"):
            rel = path[len("/games/sky-hero-3d/"):]
            full = self.safe_join(SKY_HERO_DIR, rel)
            if rel in ("", "index.html") and full and os.path.isfile(full):
                self.record_visit("/games/sky-hero-3d/", qs=qs)
                return self.serve_game_html_with_og(full, "sky-hero-3d")
            if full:
                return self.serve_file(full, support_range=True)
            return self.send_json({"error": "Not found"}, 404)

        # Serve Existing Game #2 (Kombat Arena)
        if path == "/games/kombat-arena":
            self.send_response(301)
            self.send_header("Location", "/games/kombat-arena/")
            self.end_headers()
            return
        if path.startswith("/games/kombat-arena/"):
            rel = path[len("/games/kombat-arena/"):]
            full = self.safe_join(KOMBAT_DIR, rel)
            if rel in ("", "index.html") and full and os.path.isfile(full):
                self.record_visit("/games/kombat-arena/", qs=qs)
                return self.serve_game_html_with_og(full, "kombat-arena")
            if full:
                return self.serve_file(full, support_range=True)
            return self.send_json({"error": "Not found"}, 404)

        # Serve all other /games/<game-id>/ pages with custom per-game Facebook Open Graph tags!
        if path.startswith("/games/"):
            parts = [p for p in path.split("/") if p]
            if len(parts) == 2 and not path.endswith("/"):
                self.send_response(301)
                self.send_header("Location", path + "/")
                self.end_headers()
                return
            if len(parts) == 2 or (len(parts) == 3 and parts[2] == "index.html"):
                gid = parts[1]
                g_index = self.safe_join(PUBLIC_DIR, f"/games/{gid}/index.html")
                if g_index and os.path.isfile(g_index):
                    self.record_visit(f"/games/{gid}/", qs=qs)
                    return self.serve_game_html_with_og(g_index, gid)

        # Dedicated SEO & Social/Blog Share Page for each Episode (/episodes/1 .. /episodes/6)
        m_ep_page = re.match(r"^/episodes/(\d+)/?$", path)
        if m_ep_page:
            ep_num = int(m_ep_page.group(1))
            ep_info = next((e for e in EPISODES if e["ep"] == ep_num), None)
            if not ep_info:
                return self.send_json({"error": "Episode not found"}, 404)
            self.record_visit(f"/episodes/{ep_num}", qs=qs)
            return self.serve_episode_share_page(ep_info)

        # Static website files (public/)
        if path == "/":
            self.record_visit(path, qs=qs)
            return self.serve_homepage_with_rating_schema()
        full = self.safe_join(PUBLIC_DIR, path)
        if full and os.path.isfile(full):
            return self.serve_file(full, support_range=True)
        return self.serve_homepage_with_rating_schema()

    def serve_homepage_with_rating_schema(self):
        idx_path = os.path.join(PUBLIC_DIR, "index.html")
        try:
            with open(idx_path, "r", encoding="utf-8") as fh:
                html = fh.read()
        except Exception:
            return self.serve_file(idx_path)
        try:
            rev = get_site_reviews_summary(10)
            if rev["count"] > 0:
                ld = {
                    "@context": "https://schema.org",
                    "@type": "WebApplication",
                    "name": "Gods, Goddesses & Kings — Chicago Superhero Portal & 40 Free Games",
                    "url": f"{PUBLIC_CANONICAL_URL}/",
                    "applicationCategory": "GameApplication",
                    "operatingSystem": "Web Browser",
                    "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
                    "aggregateRating": {
                        "@type": "AggregateRating",
                        "ratingValue": str(rev["avg"]),
                        "bestRating": "5",
                        "worstRating": "1",
                        "ratingCount": str(rev["count"]),
                    },
                    "review": [
                        {
                            "@type": "Review",
                            "author": {"@type": "Person", "name": r["reviewer_name"]},
                            "reviewRating": {"@type": "Rating", "ratingValue": str(r["rating"]), "bestRating": "5", "worstRating": "1"},
                            "reviewBody": r["comment"] or f"Rated {r['rating']} out of 5 stars!",
                        }
                        for r in rev["reviews"][:5]
                    ],
                }
                schema_tag = f'\n<script type="application/ld+json">{json.dumps(ld)}</script>\n'
                if "</head>" in html:
                    html = html.replace("</head>", schema_tag + "</head>", 1)
        except Exception:
            pass
        data = html.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.end_headers()
        self.wfile.write(data)

    def serve_episode_share_page(self, ep):
        def h_esc(s):
            return str(s or "").replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;").replace(">", "&gt;")
        ep_num = ep["ep"]
        ep_url = f"{PUBLIC_CANONICAL_URL}/episodes/{ep_num}"
        watch_url = f"{PUBLIC_CANONICAL_URL}/?ep={ep_num}#episodes"
        img_url = f"{PUBLIC_CANONICAL_URL}{ep['thumb']}"
        title = f"Episode {ep_num}: {ep['title']} — Gods, Goddesses & Kings"
        desc = ep["synopsis"]
        u_enc = urllib.parse.quote(ep_url, safe="")
        t_enc = urllib.parse.quote(f"🎬 Watch {title} — Chicago Family Superhero Series! {desc}", safe="")
        i_enc = urllib.parse.quote(img_url, safe="")
        embed_code = h_esc(f'<a href="{ep_url}" target="_blank" rel="noopener"><img src="{img_url}" alt="{title}" style="max-width:100%;border-radius:12px"><br><strong>🎬 Watch {title}</strong></a>')
        ld_json = json.dumps({
            "@context": "https://schema.org",
            "@type": "TVEpisode",
            "episodeNumber": ep_num,
            "name": ep["title"],
            "description": desc,
            "image": img_url,
            "url": ep_url,
            "partOfSeries": {
                "@type": "TVSeries",
                "name": "Gods, Goddesses & Kings",
                "url": PUBLIC_CANONICAL_URL,
            },
        })
        html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{h_esc(title)}</title>
<meta name="description" content="{h_esc(desc)}">
<link rel="canonical" href="{h_esc(ep_url)}">
<meta property="og:type" content="video.episode">
<meta property="og:site_name" content="Gods, Goddesses &amp; Kings">
<meta property="og:title" content="{h_esc('🎬 ' + title)}">
<meta property="og:description" content="{h_esc(desc)}">
<meta property="og:url" content="{h_esc(ep_url)}">
<meta property="og:image" content="{h_esc(img_url)}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="720">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{h_esc('🎬 ' + title)}">
<meta name="twitter:description" content="{h_esc(desc)}">
<meta name="twitter:image" content="{h_esc(img_url)}">
<script type="application/ld+json">{ld_json}</script>
<style>
  body{{margin:0;background:#070c1c;color:#f8fafc;font-family:'Segoe UI',system-ui,sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box}}
  .card{{max-width:860px;width:100%;background:linear-gradient(160deg,#0f172a,#1e1b4b);border:1px solid rgba(255,213,79,.35);border-radius:22px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.6)}}
  .hero-img{{width:100%;display:block;max-height:460px;object-fit:cover}}
  .body{{padding:26px 28px}}
  .pill{{display:inline-block;background:{h_esc(ep.get('accent','#981C38'))};color:#fff;font-weight:800;font-size:12px;padding:5px 12px;border-radius:999px;letter-spacing:.5px}}
  h1{{margin:12px 0 10px;color:#ffd54f;font-size:clamp(24px,4vw,34px);line-height:1.2}}
  p{{color:#cbd5e1;font-size:16px;line-height:1.6;margin:0 0 20px}}
  .cta-row{{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:22px}}
  .btn{{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:12px;font-weight:800;text-decoration:none;cursor:pointer;border:none;font-size:15px}}
  .btn.gold{{background:linear-gradient(90deg,#fbbf24,#f59e0b);color:#0f172a}}
  .btn.ghost{{background:rgba(15,23,42,.85);color:#e2e8f0;border:1px solid rgba(148,163,184,.35)}}
  .share-grid{{display:flex;flex-wrap:wrap;gap:8px;padding-top:16px;border-top:1px solid rgba(148,163,184,.2)}}
  .sbtn{{padding:8px 13px;border-radius:10px;font-size:13px;font-weight:700;color:#fff;text-decoration:none;border:none;cursor:pointer}}
  .embed-box{{margin-top:14px;background:#020617;border:1px solid rgba(148,163,184,.25);border-radius:10px;padding:10px;font-size:12px;color:#94a3b8;word-break:break-all}}
</style></head><body>
<div class="card">
  <img class="hero-img" src="{h_esc(img_url)}" alt="{h_esc(title)}">
  <div class="body">
    <span class="pill">SEASON {ep['season']} • EPISODE {ep_num} • {h_esc(ep['badge'])} • ⏱ {h_esc(ep['duration'])}</span>
    <h1>{h_esc(ep['title'])}</h1>
    <p>{h_esc(desc)}</p>
    <div class="cta-row">
      <a class="btn gold" href="{h_esc(watch_url)}">▶ Watch Episode {ep_num} Now</a>
      <a class="btn ghost" href="{h_esc(PUBLIC_CANONICAL_URL)}/#arcade">🎮 Play 40 Free Games</a>
      <a class="btn ghost" href="{h_esc(PUBLIC_CANONICAL_URL)}/">🏠 Visit Chicago HQ</a>
    </div>
    <div style="font-size:13px;font-weight:800;color:#ffd54f;margin-bottom:8px">📣 Share Episode {ep_num} to Social Media &amp; Blogs:</div>
    <div class="share-grid">
      <a class="sbtn" style="background:#1877f2" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u={u_enc}">📘 Facebook</a>
      <a class="sbtn" style="background:#0f172a;border:1px solid #475569" target="_blank" rel="noopener" href="https://twitter.com/intent/tweet?url={u_enc}&amp;text={t_enc}">𝕏 Post on X</a>
      <a class="sbtn" style="background:#ff4500" target="_blank" rel="noopener" href="https://www.reddit.com/submit?url={u_enc}&amp;title={t_enc}">👽 Reddit</a>
      <a class="sbtn" style="background:#0a66c2" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url={u_enc}">💼 LinkedIn</a>
      <a class="sbtn" style="background:#e60023" target="_blank" rel="noopener" href="https://pinterest.com/pin/create/button/?url={u_enc}&amp;media={i_enc}&amp;description={t_enc}">📌 Pinterest</a>
      <a class="sbtn" style="background:#35465c" target="_blank" rel="noopener" href="https://www.tumblr.com/widgets/share/tool?canonicalUrl={u_enc}&amp;title={t_enc}">📝 Tumblr Blog</a>
      <a class="sbtn" style="background:#25d366;color:#052e16" target="_blank" rel="noopener" href="https://api.whatsapp.com/send?text={t_enc}%20{u_enc}">💬 WhatsApp</a>
      <button class="sbtn" style="background:#7c3aed" onclick="navigator.clipboard.writeText('{h_esc(ep_url)}');this.textContent='✓ Link Copied!'">🔗 Copy Link</button>
    </div>
    <div class="embed-box"><strong>Blog Embed HTML:</strong> <code>{embed_code}</code></div>
  </div>
</div>
</body></html>"""
        data = html.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def serve_game_html_with_og(self, file_path, game_id):
        if not getattr(self, "_head_only", False):
            self.record_visit(f"/games/{game_id}/")
        try:
            with open(file_path, "r", encoding="utf-8") as fh:
                html = fh.read()
        except Exception:
            return self.serve_file(file_path)
        g = next((x for x in GAMES if x["id"] == game_id), None)
        if g and 'property="og:title"' not in html:
            def h_esc(s):
                return str(s or "").replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;").replace(">", "&gt;")
            og_title = h_esc(f"🎮 {g['title']} — Play FREE Now!")
            og_desc = h_esc(g["desc"])
            og_url = h_esc(f"{PUBLIC_CANONICAL_URL}{g['url']}")
            og_img = h_esc(f"{PUBLIC_CANONICAL_URL}{g['thumb']}")
            og_block = (
                f'\n<meta property="og:type" content="website">'
                f'\n<meta property="og:site_name" content="Gods, Goddesses &amp; Kings">'
                f'\n<meta property="og:title" content="{og_title}">'
                f'\n<meta property="og:description" content="{og_desc}">'
                f'\n<meta property="og:url" content="{og_url}">'
                f'\n<meta property="og:image" content="{og_img}">'
                f'\n<meta name="twitter:card" content="summary_large_image">'
                f'\n<meta name="twitter:title" content="{og_title}">'
                f'\n<meta name="twitter:description" content="{og_desc}">'
                f'\n<meta name="twitter:image" content="{og_img}">'
                f'\n<link rel="canonical" href="{og_url}">\n'
            )
            if "</head>" in html:
                html = html.replace("</head>", og_block + "</head>", 1)
        if "/assets/js/ggk-movie-cast.js" not in html and "</head>" in html:
            html = html.replace("</head>", '<script src="/assets/js/ggk-movie-cast.js"></script>\n</head>', 1)
        data = html.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        # Stripe Webhook (raw body required for HMAC-SHA256 signature verification)
        if path == "/api/stripe/webhook":
            n = int(self.headers.get("Content-Length", "0") or 0)
            raw = self.rfile.read(min(n, 2_000_000)) if n > 0 else b""
            sig = self.headers.get("Stripe-Signature", "")
            if not verify_stripe_webhook_sig(raw, sig):
                return self.send_json({"error": "Invalid Stripe webhook signature"}, 400)
            try:
                evt = json.loads(raw.decode("utf-8"))
            except Exception:
                return self.send_json({"error": "Invalid JSON"}, 400)
            if evt.get("type") == "checkout.session.completed":
                sess = (evt.get("data") or {}).get("object") or {}
                if (sess.get("metadata") or {}).get("order_code"):
                    res = process_paid_merch_session(sess)
                    return self.send_json({"received": True, "result": res})
            return self.send_json({"received": True})

        data = self.read_json()

        if path == "/api/mp/sync":
            gid = clean_text(data.get("game_id", ""), 48).lower()
            pid = clean_text(data.get("peer_id", ""), 48)
            if not gid or not pid:
                return self.send_json({"error": "game_id and peer_id required"}, 400)
            user = self.get_current_user()
            name = user["username"] if user else (clean_text(data.get("name", ""), 22) or f"Hero-{pid[-4:].upper()}")
            hero = clean_text(data.get("hero", "king"), 24)
            ua = (self.headers.get("User-Agent") or "").lower()
            device = "Phone" if any(k in ua for k in ("mobile", "android", "iphone", "ipad")) else "PC"
            xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            ip = xff or (self.client_address[0] if self.client_address else "local")
            geo = get_visitor_geo(ip, self.headers)
            try:
                score = int(float(data.get("score", 0) or 0))
            except Exception:
                score = 0
            try:
                px = round(float(data.get("x", 0) or 0), 2)
                py = round(float(data.get("y", 0) or 0), 2)
                pz = round(float(data.get("z", 0) or 0), 2)
                ry = round(float(data.get("ry", 0) or 0), 2)
            except Exception:
                px = py = pz = ry = 0.0
            now_ts = time.time()
            live_status = clean_text(data.get("status", ""), 120)
            with MP_LOCK:
                room = MP_LOBBIES.setdefault(gid, {})
                room[pid] = {
                    "peer_id": pid,
                    "name": name,
                    "hero": hero,
                    "tier": user["tier"] if user else "free",
                    "score": score,
                    "x": px, "y": py, "z": pz, "ry": ry,
                    "device": device,
                    "city": geo["city"],
                    "region": geo["region"],
                    "country": geo["country"],
                    "status": live_status,
                    "_ip": ip,
                    "ts": now_ts,
                }
                mp_prune_locked(gid, now_ts)
                players = [
                    {k: v for k, v in r.items() if k != "_ip"}
                    for r in sorted(room.values(), key=lambda r: (-r["score"], r["name"]))[:24]
                ]
                chats = list(MP_CHATS.get(gid, []))[-10:]
            # Deliver any direct Founder <-> Player feedback chat messages!
            founder_msgs = []
            try:
                conn = db_conn()
                founder_msgs = [dict(r) for r in conn.execute(
                    "SELECT id, sender, text, created_at FROM founder_player_chats WHERE (peer_id=? OR (peer_id='all' AND (game_id=? OR game_id='all'))) AND created_at > ? ORDER BY id ASC LIMIT 20",
                    (pid, gid, int(now_ts) - 1800),
                ).fetchall()]
                conn.close()
            except Exception:
                founder_msgs = []
            return self.send_json({"ok": True, "game_id": gid, "you": name, "count": len(players), "players": players, "chats": chats, "founder_msgs": founder_msgs})

        if path == "/api/mp/founder-reply":
            gid = clean_text(data.get("game_id", ""), 48).lower()
            pid = clean_text(data.get("peer_id", ""), 48)
            text = clean_text(data.get("text", ""), 260)
            if not gid or not pid or not text:
                return self.send_json({"error": "game_id, peer_id, and text required"}, 400)
            user = self.get_current_user()
            pname = user["username"] if user else (clean_text(data.get("name", ""), 24) or f"Hero-{pid[-4:].upper()}")
            now_i = int(time.time())
            conn = db_conn()
            conn.execute(
                "INSERT INTO founder_player_chats (game_id, peer_id, player_name, sender, text, created_at) VALUES (?,?,?,?,?,?)",
                (gid, pid, pname, "player", text, now_i),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/reviews":
            try:
                rating = int(data.get("rating", 0))
            except Exception:
                rating = 0
            if rating < 1 or rating > 5:
                return self.send_json({"error": "Please tap 1 to 5 stars to rate!"}, 400)
            user = self.get_current_user()
            rname = clean_text(data.get("name", ""), 32) or (user["username"] if user else "Chicago Fan")
            comment = clean_text(data.get("comment", ""), 280)
            ua = (self.headers.get("User-Agent") or "").lower()
            xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            ip = xff or (self.client_address[0] if self.client_address else "local")
            vkey = f"u:{user['id']}" if user else hashlib.sha256(f"{ip}|{ua[:60]}".encode("utf-8")).hexdigest()[:16]
            now_i = int(time.time())
            conn = db_conn()
            prev = conn.execute("SELECT id FROM site_reviews WHERE visitor_key=? AND created_at > ? ORDER BY id DESC LIMIT 1", (vkey, now_i - 86400)).fetchone()
            if prev:
                conn.execute("UPDATE site_reviews SET reviewer_name=?, rating=?, comment=?, created_at=? WHERE id=?", (rname, rating, comment, now_i, prev["id"]))
            else:
                conn.execute("INSERT INTO site_reviews (visitor_key, reviewer_name, rating, comment, created_at) VALUES (?,?,?,?,?)", (vkey, rname, rating, comment, now_i))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, **get_site_reviews_summary(30)})

        if path == "/api/admin/save-google-review-url":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            url = clean_text(data.get("url", ""), 320)
            if url and not url.startswith(("https://", "http://")):
                return self.send_json({"error": "Link must start with https://"}, 400)
            set_site_setting("google_review_url", url)
            return self.send_json({"ok": True, "google_review_url": url})

        if path == "/api/admin/delete-review":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            rid = int(data.get("id", 0) or 0)
            conn = db_conn()
            conn.execute("DELETE FROM site_reviews WHERE id=?", (rid,))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        # === BUILT-IN GGK SOCIAL NETWORK & OFFICIAL FOLLOW HUB APIS ===
        if path == "/api/social/post":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in or Join Free (or Continue with Google) to post on GGK Social!"}, 401)
            body = clean_text(data.get("body", ""), 600)
            category = clean_text(data.get("category", "General"), 32) or "General"
            if category not in SOCIAL_CATEGORIES:
                category = "General"
            if category == "Official Drop" and user.get("tier") != "founder":
                category = "General"
            img_b64 = str(data.get("image_data", "") or "")
            img_url = ""
            if img_b64:
                m = re.match(r"^data:image/(png|jpeg|jpg|webp);base64,(.+)$", img_b64, flags=re.S)
                if not m:
                    return self.send_json({"error": "Unsupported image format (use JPG, PNG, or WebP)."}, 400)
                ext = "jpg" if m.group(1) in ("jpeg", "jpg") else m.group(1)
                try:
                    raw_bytes = base64.b64decode(m.group(2))
                except Exception:
                    return self.send_json({"error": "Invalid image upload."}, 400)
                if len(raw_bytes) > 5_000_000:
                    return self.send_json({"error": "Photo too large (max 5 MB)."}, 400)
                os.makedirs(UPLOADS_SOCIAL_DIR, exist_ok=True)
                fname = f"post_{user['id']}_{int(time.time())}_{secrets.token_hex(4)}.{ext}"
                with open(os.path.join(UPLOADS_SOCIAL_DIR, fname), "wb") as f:
                    f.write(raw_bytes)
                img_url = f"/uploads/social/{fname}"
            if len(body) < 2 and not img_url:
                return self.send_json({"error": "Write a message or attach a photo before posting!"}, 400)
            if not body and img_url:
                body = "📸 Shared a new photo on GGK Social! #GGKSocial"
            pinned = 1 if (user.get("tier") == "founder" and bool(data.get("pinned", False))) else 0
            now_i = int(time.time())
            conn = db_conn()
            cur = conn.execute(
                "INSERT INTO social_posts (user_id, username, hero_avatar, custom_avatar, tier, category, body, image_url, pinned, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                (user["id"], user["username"], user.get("hero_avatar") or "king", user.get("custom_avatar") or "", user.get("tier") or "free", category, body, img_url, pinned, now_i),
            )
            pid = cur.lastrowid
            conn.execute("UPDATE users SET xp = COALESCE(xp, 0) + 15 WHERE id = ?", (user["id"],))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "id": pid, "image_url": img_url})

        if path == "/api/social/delete":
            user = self.get_current_user()
            is_adm = self.is_admin()
            if not user and not is_adm:
                return self.send_json({"error": "Sign in required"}, 401)
            pid = int(data.get("post_id", data.get("id", 0)) or 0)
            conn = db_conn()
            row = conn.execute("SELECT id, user_id FROM social_posts WHERE id=?", (pid,)).fetchone()
            if not row:
                conn.close()
                return self.send_json({"error": "Post not found"}, 404)
            if not is_adm and not (user and (row["user_id"] == user["id"] or user.get("tier") == "founder")):
                conn.close()
                return self.send_json({"error": "You can only delete your own posts."}, 403)
            conn.execute("DELETE FROM social_posts WHERE id=?", (pid,))
            conn.execute("DELETE FROM social_reactions WHERE post_id=?", (pid,))
            conn.execute("DELETE FROM social_comments WHERE post_id=?", (pid,))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/social/react":
            pid = int(data.get("post_id", 0) or 0)
            em = str(data.get("reaction", "") or "").strip()
            if em not in SOCIAL_REACTIONS_ALLOWED or not pid:
                return self.send_json({"error": "Invalid reaction"}, 400)
            user = self.get_current_user()
            ua = (self.headers.get("User-Agent") or "").lower()
            xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            ip = xff or (self.client_address[0] if self.client_address else "local")
            vkey = hashlib.sha256(f"{ip}|{ua[:60]}".encode("utf-8")).hexdigest()[:16]
            ukey = f"u:{user['id']}" if user else f"v:{vkey}"
            conn = db_conn()
            exists = conn.execute(
                "SELECT id FROM social_reactions WHERE post_id=? AND user_key=? AND reaction=?",
                (pid, ukey, em),
            ).fetchone()
            if exists:
                conn.execute("DELETE FROM social_reactions WHERE id=?", (exists["id"],))
                active = False
            else:
                conn.execute(
                    "INSERT INTO social_reactions (post_id, user_key, reaction, created_at) VALUES (?,?,?,?)",
                    (pid, ukey, em, int(time.time())),
                )
                active = True
            counts = {x: 0 for x in SOCIAL_REACTIONS_ALLOWED}
            for rr in conn.execute("SELECT reaction, COUNT(*) as c FROM social_reactions WHERE post_id=? GROUP BY reaction", (pid,)).fetchall():
                if rr["reaction"] in counts:
                    counts[rr["reaction"]] = rr["c"]
            mine = [r["reaction"] for r in conn.execute("SELECT reaction FROM social_reactions WHERE post_id=? AND user_key=?", (pid, ukey)).fetchall()]
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "active": active, "reactions": counts, "my_reactions": mine})

        if path == "/api/social/comment":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in or Join Free to comment!"}, 401)
            pid = int(data.get("post_id", 0) or 0)
            body = clean_text(data.get("body", ""), 300)
            if not pid or len(body) < 1:
                return self.send_json({"error": "Write a comment first!"}, 400)
            now_i = int(time.time())
            conn = db_conn()
            exists = conn.execute("SELECT 1 FROM social_posts WHERE id=?", (pid,)).fetchone()
            if not exists:
                conn.close()
                return self.send_json({"error": "Post not found"}, 404)
            cur = conn.execute(
                "INSERT INTO social_comments (post_id, user_id, username, hero_avatar, custom_avatar, tier, body, created_at) VALUES (?,?,?,?,?,?,?,?)",
                (pid, user["id"], user["username"], user.get("hero_avatar") or "king", user.get("custom_avatar") or "", user.get("tier") or "free", body, now_i),
            )
            cid = cur.lastrowid
            conn.execute("UPDATE users SET xp = COALESCE(xp, 0) + 5 WHERE id = ?", (user["id"],))
            conn.commit()
            conn.close()
            return self.send_json({
                "ok": True,
                "comment": {
                    "id": cid, "post_id": pid, "user_id": user["id"],
                    "username": user["username"], "hero_avatar": user.get("hero_avatar") or "king",
                    "custom_avatar": user.get("custom_avatar") or "", "tier": user.get("tier") or "free",
                    "body": body, "created_at": now_i,
                },
            })

        if path == "/api/social/comment/delete":
            user = self.get_current_user()
            is_adm = self.is_admin()
            if not user and not is_adm:
                return self.send_json({"error": "Sign in required"}, 401)
            cid = int(data.get("comment_id", data.get("id", 0)) or 0)
            conn = db_conn()
            row = conn.execute("SELECT id, user_id FROM social_comments WHERE id=?", (cid,)).fetchone()
            if not row:
                conn.close()
                return self.send_json({"error": "Comment not found"}, 404)
            if not is_adm and not (user and (row["user_id"] == user["id"] or user.get("tier") == "founder")):
                conn.close()
                return self.send_json({"error": "Cannot delete this comment"}, 403)
            conn.execute("DELETE FROM social_comments WHERE id=?", (cid,))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/social/follow":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in or Join Free to follow heroes!"}, 401)
            tid = int(data.get("target_user_id", 0) or 0)
            if not tid or tid == user["id"]:
                return self.send_json({"error": "Invalid member to follow"}, 400)
            conn = db_conn()
            exists = conn.execute("SELECT 1 FROM social_follows WHERE follower_id=? AND following_id=?", (user["id"], tid)).fetchone()
            if exists:
                conn.execute("DELETE FROM social_follows WHERE follower_id=? AND following_id=?", (user["id"], tid))
                following = False
            else:
                conn.execute("INSERT INTO social_follows (follower_id, following_id, created_at) VALUES (?,?,?)", (user["id"], tid, int(time.time())))
                following = True
            cnt = conn.execute("SELECT COUNT(*) FROM social_follows WHERE following_id=?", (tid,)).fetchone()[0]
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "following": following, "followers_count": cnt})

        if path == "/api/admin/save-social-links":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            clean_links = {}
            for k in ("tiktok", "instagram", "facebook", "youtube", "twitter", "itchio"):
                val = clean_text(data.get(k, ""), 320)
                if val and not val.startswith(("https://", "http://")):
                    val = "https://" + val.lstrip("/")
                clean_links[k] = val
            set_site_setting("official_social_links", json.dumps(clean_links))
            return self.send_json({"ok": True, "links": get_official_social_links()})

        if path == "/api/admin/social-pin":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            pid = int(data.get("id", 0) or 0)
            conn = db_conn()
            row = conn.execute("SELECT pinned FROM social_posts WHERE id=?", (pid,)).fetchone()
            if row:
                new_p = 0 if row["pinned"] else 1
                conn.execute("UPDATE social_posts SET pinned=? WHERE id=?", (new_p, pid))
                conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/social-delete":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            pid = int(data.get("id", 0) or 0)
            conn = db_conn()
            conn.execute("DELETE FROM social_posts WHERE id=?", (pid,))
            conn.execute("DELETE FROM social_reactions WHERE post_id=?", (pid,))
            conn.execute("DELETE FROM social_comments WHERE post_id=?", (pid,))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/player-msg":
            if not self.is_admin():
                return self.send_json({"error": "Founder PIN required"}, 401)
            gid = clean_text(data.get("game_id", "all"), 48).lower() or "all"
            pid = clean_text(data.get("peer_id", "all"), 48) or "all"
            pname = clean_text(data.get("player_name", "Player"), 32) or "Player"
            text = clean_text(data.get("text", ""), 280)
            if not text:
                return self.send_json({"error": "Message text required"}, 400)
            now_i = int(time.time())
            conn = db_conn()
            conn.execute(
                "INSERT INTO founder_player_chats (game_id, peer_id, player_name, sender, text, created_at) VALUES (?,?,?,?,?,?)",
                (gid, pid, pname, "founder", text, now_i),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/mp/frame":
            gid = clean_text(data.get("game_id", ""), 48).lower()
            pid = clean_text(data.get("peer_id", ""), 48)
            frame = str(data.get("frame", "") or "")
            status_txt = clean_text(data.get("status", ""), 140)
            if not gid or not pid:
                return self.send_json({"error": "game_id and peer_id required"}, 400)
            if frame and (not frame.startswith(("data:image/jpeg;base64,", "data:image/png;base64,")) or len(frame) > 120000):
                frame = ""
            user = self.get_current_user()
            name = user["username"] if user else (clean_text(data.get("name", ""), 22) or f"Hero-{pid[-4:].upper()}")
            try:
                score = int(float(data.get("score", 0) or 0))
            except Exception:
                score = 0
            now_ts = time.time()
            with MP_LOCK:
                MP_FRAMES[(gid, pid)] = {
                    "frame": frame,
                    "status": status_txt,
                    "score": score,
                    "name": name,
                    "ts": now_ts,
                }
                # Prune old frames (>30s)
                if len(MP_FRAMES) > 64:
                    for k in [k for k, v in MP_FRAMES.items() if now_ts - v.get("ts", 0) > 30.0]:
                        MP_FRAMES.pop(k, None)
            return self.send_json({"ok": True})

        if path == "/api/mp/chat":
            global MP_CHAT_SEQ
            gid = clean_text(data.get("game_id", ""), 48).lower()
            text = clean_text(data.get("text", ""), 100)
            if not gid or not text:
                return self.send_json({"error": "game_id and text required"}, 400)
            user = self.get_current_user()
            name = user["username"] if user else (clean_text(data.get("name", ""), 22) or "ChicagoHero")
            with MP_LOCK:
                MP_CHAT_SEQ += 1
                arr = MP_CHATS.setdefault(gid, [])
                arr.append({"id": MP_CHAT_SEQ, "name": name, "text": text, "ts": int(time.time())})
                if len(arr) > 20:
                    del arr[:-20]
                chats = list(arr[-10:])
            return self.send_json({"ok": True, "chats": chats})

        if path == "/api/admin/login":
            pin = str(data.get("pin", "")).strip()
            if not secrets.compare_digest(pin, ADMIN_PIN):
                return self.send_json({"error": "Invalid Founder PIN."}, 401)
            tok = secrets.token_urlsafe(32)
            ADMIN_TOKENS.add(tok)
            try:
                conn = db_conn()
                conn.execute("INSERT OR REPLACE INTO admin_sessions (token, created_at) VALUES (?,?)", (tok, int(time.time())))
                conn.commit()
                conn.close()
            except Exception:
                pass
            return self.send_json(
                {"ok": True, "token": tok},
                extra_headers={"Set-Cookie": f"ggk_admin={tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000"},
            )

        if path == "/api/admin/logout":
            tok = self._extract_admin_token()
            if tok:
                ADMIN_TOKENS.discard(tok)
                try:
                    conn = db_conn()
                    conn.execute("DELETE FROM admin_sessions WHERE token = ?", (tok,))
                    conn.commit()
                    conn.close()
                except Exception:
                    pass
            return self.send_json({"ok": True}, extra_headers={"Set-Cookie": "ggk_admin=; Path=/; HttpOnly; Max-Age=0"})

        if path == "/api/admin/retry-printful":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            ocode = clean_text(data.get("order_code", ""), 40)
            if not ocode:
                return self.send_json({"error": "order_code required"}, 400)
            res = fulfill_order_to_printful(ocode)
            return self.send_json(res, 200 if res.get("ok") else 400)

        if path == "/api/admin/order-status":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            oid = int(data.get("id", 0) or 0)
            st = clean_text(data.get("status", "pending_payment"), 24)
            conn = db_conn()
            conn.execute("UPDATE orders SET status = ? WHERE id = ?", (st, oid))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/user-tier":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            uid = int(data.get("id", 0) or 0)
            tier = str(data.get("tier", "free"))
            if tier not in ("free", "vip_monthly", "vip_lifetime", "founder"):
                return self.send_json({"error": "Invalid tier"}, 400)
            conn = db_conn()
            conn.execute("UPDATE users SET tier = ? WHERE id = ?", (tier, uid))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/delete-chat":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            mid = int(data.get("id", 0) or 0)
            kind = str(data.get("kind", "public"))
            conn = db_conn()
            if kind == "dm":
                conn.execute("DELETE FROM direct_messages WHERE id = ?", (mid,))
            else:
                conn.execute("DELETE FROM chat_messages WHERE id = ?", (mid,))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/delete-hero":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            hid = int(data.get("id", 0) or 0)
            conn = db_conn()
            conn.execute("DELETE FROM custom_heroes WHERE id = ?", (hid,))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/save-episodes":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            urls = data.get("urls") or {}
            if isinstance(urls, dict):
                for k in ("1", "2", "3", "4", "5", "6"):
                    if k in urls:
                        EPISODE_CLOUD_URLS[k] = str(urls[k] or "").strip()
                with open(os.path.join(BASE_DIR, "episodes_config.json"), "w", encoding="utf-8") as ef:
                    json.dump(EPISODE_CLOUD_URLS, ef, indent=2)
            return self.send_json({"ok": True})

        if path == "/api/auth/register":
            username = re.sub(r"[^A-Za-z0-9_\- ]", "", str(data.get("username", ""))).strip()[:20]
            email = str(data.get("email", "")).strip().lower()
            password = str(data.get("password", ""))
            hero_avatar = str(data.get("hero_avatar", "king"))
            if hero_avatar not in VALID_HERO_AVATARS:
                hero_avatar = "king"
            if len(username) < 3 or "@" not in email or len(password) < 4:
                return self.send_json({"error": "Use a 3+ char Hero Name, valid email, and 4+ char password."}, 400)
            conn = db_conn()
            try:
                cur = conn.execute(
                    "INSERT INTO users (username, email, password_hash, hero_avatar, tier, created_at) VALUES (?,?,?,?,?,?)",
                    (username, email, hash_pw(password), hero_avatar, "free", int(time.time())),
                )
                uid = cur.lastrowid
                token = secrets.token_urlsafe(32)
                conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)", (token, uid, int(time.time())))
                conn.commit()
            except sqlite3.IntegrityError:
                conn.close()
                return self.send_json({"error": "That Hero Name or Email is already registered — try signing in!"}, 409)
            conn.close()
            return self.send_json(
                {"ok": True, "user": {"id": uid, "username": username, "email": email, "hero_avatar": hero_avatar, "tier": "free"}},
                extra_headers={"Set-Cookie": f"ggk_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000"},
            )

        if path == "/api/auth/login":
            ident = str(data.get("email", "")).strip()
            password = str(data.get("password", ""))
            conn = db_conn()
            row = conn.execute(
                "SELECT * FROM users WHERE lower(email) = lower(?) OR lower(username) = lower(?)",
                (ident, ident),
            ).fetchone()
            if not row or not verify_pw(password, row["password_hash"]):
                conn.close()
                return self.send_json({"error": "Invalid email/username or password."}, 401)
            token = secrets.token_urlsafe(32)
            conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)", (token, row["id"], int(time.time())))
            conn.commit()
            conn.close()
            return self.send_json(
                {"ok": True, "user": {"id": row["id"], "username": row["username"], "email": row["email"], "hero_avatar": row["hero_avatar"], "tier": row["tier"]}},
                extra_headers={"Set-Cookie": f"ggk_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000"},
            )

        if path == "/api/auth/logout":
            cookie_hdr = self.headers.get("Cookie", "")
            c = http.cookies.SimpleCookie()
            try:
                c.load(cookie_hdr)
                if "ggk_session" in c:
                    conn = db_conn()
                    conn.execute("DELETE FROM sessions WHERE token = ?", (c["ggk_session"].value,))
                    conn.commit()
                    conn.close()
            except Exception:
                pass
            return self.send_json(
                {"ok": True},
                extra_headers={"Set-Cookie": "ggk_session=; Path=/; HttpOnly; Max-Age=0"},
            )

        if path == "/api/profile/update":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in first"}, 401)
            hero_title = clean_text(data.get("hero_title", user.get("hero_title", "")), 40)
            superpower = clean_text(data.get("superpower", user.get("superpower", "")), 36)
            bio = clean_text(data.get("bio", user.get("bio", "")), 220)
            av = str(data.get("hero_avatar", user.get("hero_avatar", "king")))
            if av not in VALID_HERO_AVATARS:
                av = user.get("hero_avatar", "king")
            use_family = bool(data.get("use_family_avatar", False))
            conn = db_conn()
            if use_family:
                conn.execute(
                    "UPDATE users SET hero_title=?, superpower=?, bio=?, hero_avatar=?, custom_avatar='' WHERE id=?",
                    (hero_title, superpower, bio, av, user["id"]),
                )
            else:
                conn.execute(
                    "UPDATE users SET hero_title=?, superpower=?, bio=?, hero_avatar=? WHERE id=?",
                    (hero_title, superpower, bio, av, user["id"]),
                )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/auth/avatar":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in first"}, 401)
            av = str(data.get("hero_avatar", "king"))
            if av not in VALID_HERO_AVATARS:
                return self.send_json({"error": "Invalid hero"}, 400)
            conn = db_conn()
            conn.execute("UPDATE users SET hero_avatar = ? WHERE id = ?", (av, user["id"]))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "hero_avatar": av})

        if path == "/api/chat/send":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Please sign in or create a free Hero Account to chat!"}, 401)
            channel = str(data.get("channel", "chicago-heroes"))
            ch_obj = next((c for c in CHAT_CHANNELS if c["id"] == channel), None)
            if not ch_obj:
                return self.send_json({"error": "Invalid channel"}, 400)
            if ch_obj["vip_only"] and not is_vip_tier(user["tier"]):
                return self.send_json({"error": "Upgrade to Royal VIP to chat in #royal-vip-lounge!"}, 403)
            text = clean_text(data.get("text", ""), 320)
            if not text:
                return self.send_json({"error": "Empty message"}, 400)
            now = int(time.time())
            conn = db_conn()
            cur = conn.execute(
                "INSERT INTO chat_messages (channel, user_id, username, hero_avatar, custom_avatar, tier, text, created_at) VALUES (?,?,?,?,?,?,?,?)",
                (channel, user["id"], user["username"], user["hero_avatar"], user.get("custom_avatar") or "", user["tier"], text, now),
            )
            mid = cur.lastrowid
            conn.commit()
            conn.close()
            msg = {
                "id": mid,
                "channel": channel,
                "username": user["username"],
                "hero_avatar": user["hero_avatar"],
                "custom_avatar": user.get("custom_avatar") or "",
                "tier": user["tier"],
                "text": text,
                "created_at": now,
            }
            broadcast_chat(msg)
            return self.send_json({"ok": True, "message": msg})

        if path == "/api/hero-studio/save":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in or create a free account first to save your custom Superhero!"}, 401)
            hero_name = clean_text(data.get("hero_name", ""), 32)
            power_theme = clean_text(data.get("power_theme", "Golden Sovereign"), 32)
            tagline = clean_text(data.get("tagline", "Protector of Chicago"), 60)
            in_game_roster = 1 if data.get("in_game_roster", True) else 0
            movie_opt_in = 1 if data.get("movie_opt_in", False) else 0
            movie_role_note = clean_text(data.get("movie_role_note", ""), 120)
            consent_accepted = 1 if data.get("consent_accepted", False) else 0
            if not consent_accepted:
                return self.send_json({"error": "Privacy Policy & Likeness Consent is required before saving your Superhero to the roster."}, 400)
            img_b64 = str(data.get("image_data", ""))
            if len(hero_name) < 2:
                return self.send_json({"error": "Enter your custom Superhero Name (2+ characters)!"}, 400)
            m = re.match(r"^data:image/(png|jpeg|jpg|webp);base64,(.+)$", img_b64, flags=re.S)
            if not m:
                return self.send_json({"error": "Please upload a photo first to forge your Superhero Card!"}, 400)
            ext = "jpg" if m.group(1) in ("jpeg", "jpg") else m.group(1)
            try:
                raw_bytes = base64.b64decode(m.group(2))
            except Exception:
                return self.send_json({"error": "Invalid image upload"}, 400)
            if len(raw_bytes) > 5_000_000:
                return self.send_json({"error": "Image too large (max 5 MB)."}, 400)
            out_dir = UPLOADS_HERO_DIR
            os.makedirs(out_dir, exist_ok=True)
            fname = f"hero_{user['id']}_{int(time.time())}_{secrets.token_hex(3)}.{ext}"
            with open(os.path.join(out_dir, fname), "wb") as f:
                f.write(raw_bytes)
            img_url = f"/uploads/heroes/{fname}"
            now = int(time.time())
            conn = db_conn()
            conn.execute(
                "UPDATE users SET custom_avatar = ?, hero_title = ?, superpower = ? WHERE id = ?",
                (img_url, hero_name, power_theme, user["id"]),
            )
            conn.execute(
                "INSERT INTO custom_heroes (user_id, username, hero_name, power_theme, tagline, image_url, in_game_roster, movie_opt_in, movie_role_note, consent_accepted, consent_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                (user["id"], user["username"], hero_name, power_theme, tagline, img_url, in_game_roster, movie_opt_in, movie_role_note, consent_accepted, now, now),
            )
            conn.commit()
            conn.close()
            return self.send_json({
                "ok": True,
                "image_url": img_url,
                "hero_name": hero_name,
                "power_theme": power_theme,
                "in_game_roster": bool(in_game_roster),
                "movie_opt_in": bool(movie_opt_in),
            })

        if path == "/api/friends/request":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in first to add friends!"}, 401)
            target_id = int(data.get("friend_id", 0) or 0)
            target_name = clean_text(data.get("username", ""), 30)
            conn = db_conn()
            if not target_id and target_name:
                row = conn.execute("SELECT id FROM users WHERE lower(username) = lower(?)", (target_name,)).fetchone()
                if row:
                    target_id = row["id"]
            if not target_id or target_id == user["id"]:
                conn.close()
                return self.send_json({"error": "Hero not found (or you tried adding yourself!)."}, 400)
            existing = conn.execute(
                "SELECT id, user_id, friend_id, status FROM friendships WHERE (user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?)",
                (user["id"], target_id, target_id, user["id"]),
            ).fetchone()
            if existing:
                if existing["status"] == "accepted":
                    conn.close()
                    return self.send_json({"ok": True, "status": "accepted", "message": "You are already friends!"})
                if existing["friend_id"] == user["id"]:
                    conn.execute("UPDATE friendships SET status='accepted' WHERE id=?", (existing["id"],))
                    conn.commit()
                    conn.close()
                    return self.send_json({"ok": True, "status": "accepted", "message": "Friend request accepted! You can DM now!"})
                conn.close()
                return self.send_json({"ok": True, "status": "pending", "message": "Friend request already sent!"})
            conn.execute(
                "INSERT INTO friendships (user_id, friend_id, status, created_at) VALUES (?,?,?,?)",
                (user["id"], target_id, "pending", int(time.time())),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "status": "pending", "message": "Friend request sent!"})

        if path == "/api/friends/respond":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in first"}, 401)
            req_id = int(data.get("req_id", 0) or 0)
            action = str(data.get("action", "accept"))
            conn = db_conn()
            if action == "accept":
                conn.execute("UPDATE friendships SET status='accepted' WHERE id=? AND friend_id=?", (req_id, user["id"]))
            else:
                conn.execute("DELETE FROM friendships WHERE id=? AND (friend_id=? OR user_id=?)", (req_id, user["id"], user["id"]))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/dm/send":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Sign in first to message friends!"}, 401)
            fid = int(data.get("friend_id", 0) or 0)
            text = clean_text(data.get("text", ""), 320)
            if not fid or not text:
                return self.send_json({"error": "Invalid message"}, 400)
            conn = db_conn()
            is_fr = conn.execute(
                "SELECT 1 FROM friendships WHERE ((user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?)) AND status='accepted'",
                (user["id"], fid, fid, user["id"]),
            ).fetchone()
            if not is_fr:
                conn.close()
                return self.send_json({"error": "You must be friends first to send private messages!"}, 403)
            now = int(time.time())
            cur = conn.execute(
                "INSERT INTO direct_messages (sender_id, receiver_id, text, created_at) VALUES (?,?,?,?)",
                (user["id"], fid, text, now),
            )
            mid = cur.lastrowid
            conn.commit()
            conn.close()
            msg = {
                "id": mid,
                "sender_id": user["id"],
                "receiver_id": fid,
                "username": user["username"],
                "hero_avatar": user["hero_avatar"],
                "custom_avatar": user.get("custom_avatar") or "",
                "tier": user["tier"],
                "text": text,
                "created_at": now,
            }
            broadcast_dm(user["id"], msg)
            broadcast_dm(fid, msg)
            return self.send_json({"ok": True, "message": msg})

        if path == "/api/mp/counts":
            now_ts = time.time()
            counts = {}
            total = 0
            with MP_LOCK:
                for gid in list(MP_LOBBIES.keys()):
                    if gid.startswith("site:"):
                        mp_prune_locked(gid, now_ts)
                        continue
                    room = mp_prune_locked(gid, now_ts)
                    c = len(room)
                    if c > 0:
                        counts[gid] = c
                        total += c
            return self.send_json({"counts": counts, "total": total})

        if path == "/api/scores":
            user = self.get_current_user()
            game_id = str(data.get("game_id", "")).strip()
            score = int(data.get("score", 0) or 0)
            hero = clean_text(data.get("hero", "The King Jr."), 40)
            if game_id not in [g["id"] for g in GAMES] or score <= 0:
                return self.send_json({"error": "Invalid score"}, 400)
            uname = user["username"] if user else clean_text(data.get("username", "GUEST_CHI"), 20)
            tier = user["tier"] if user else "free"
            conn = db_conn()
            conn.execute(
                "INSERT INTO scores (game_id, username, hero, tier, score, created_at) VALUES (?,?,?,?,?,?)",
                (game_id, uname, hero, tier, score, int(time.time())),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/membership/redeem":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Create a free account or sign in first to attach your VIP Membership!"}, 401)
            code = str(data.get("code", "")).strip().upper()
            if code not in VIP_CODES:
                return self.send_json({"error": "Code not recognized. Try your itch.io VIP code (e.g. CHITOWN-GOLDGODS) or upgrade with Stripe!"}, 400)
            tier, label = VIP_CODES[code]
            conn = db_conn()
            conn.execute("UPDATE users SET tier = ? WHERE id = ?", (tier, user["id"]))
            conn.execute(
                "INSERT INTO memberships (user_id, plan_id, source, ref_code, created_at) VALUES (?,?,?,?,?)",
                (user["id"], tier, "vip_code", code, int(time.time())),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "tier": tier, "label": label})

        if path == "/api/billing/create-checkout":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Please sign in or create a free Hero account first!"}, 401)
            plan_id = str(data.get("plan_id", "vip_monthly"))
            plan = MEMBERSHIP_PLANS.get(plan_id)
            if not plan:
                return self.send_json({"error": "Invalid plan"}, 400)

            if not STRIPE_SECRET_KEY:
                return self.send_json({
                    "stripe_configured": False,
                    "itch_url": "https://itch.io/s/251986/winter-sale-2026",
                    "message": "Stripe Checkout is ready! Add your STRIPE_SECRET_KEY in .env to take live card payments here, OR grab an instant VIP Pack on itch.io and redeem your code right below!",
                })

            origin = self.headers.get("Origin") or SITE_URL
            fields = {
                "mode": plan["mode"],
                "success_url": f"{origin}/?stripe_session={{CHECKOUT_SESSION_ID}}",
                "cancel_url": f"{origin}/?checkout=cancelled",
                "customer_email": user["email"],
                "metadata[user_id]": str(user["id"]),
                "metadata[plan_id]": plan_id,
                "line_items[0][quantity]": "1",
                "line_items[0][price_data][currency]": "usd",
                "line_items[0][price_data][tax_behavior]": "inclusive",
                "line_items[0][price_data][unit_amount]": str(plan["price_cents"]),
                "line_items[0][price_data][product_data][name]": f"Gods, Goddesses & Kings — {plan['name']}",
            }
            if plan["mode"] == "subscription":
                fields["line_items[0][price_data][recurring][interval]"] = plan["interval"]
            try:
                sess = stripe_api_post("checkout/sessions", fields)
                return self.send_json({"stripe_configured": True, "checkout_url": sess["url"]})
            except urllib.error.HTTPError as he:
                err_txt = he.read().decode("utf-8", errors="ignore")
                return self.send_json({"error": f"Stripe error: {err_txt}"}, 502)
            except Exception as ex:
                return self.send_json({"error": str(ex)}, 500)

        if path == "/api/store/notify":
            user = self.get_current_user()
            pid = clean_text(data.get("product_id", ""), 60)
            pname = clean_text(data.get("product_name", "Action Figure"), 100)
            email = clean_text(data.get("email") or (user["email"] if user else ""), 120)
            if "@" not in email:
                return self.send_json({"error": "Enter a valid email to join the Action Figure Drop List!"}, 400)
            conn = db_conn()
            conn.execute(
                "INSERT INTO waitlist (product_id, product_name, email, created_at) VALUES (?,?,?,?)",
                (pid, pname, email, int(time.time())),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "message": f"You're on the VIP Drop List for {pname}! We'll email {email} the moment it launches!"})

        if path == "/api/polls/vote":
            poll_id = int(data.get("poll_id", 0) or 0)
            opt_idx = int(data.get("option_idx", -1))
            xff = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
            ip = xff or (self.client_address[0] if self.client_address else "local")
            user = self.get_current_user()
            vkey = f"u:{user['id']}" if user else "ip:" + hashlib.sha256(ip.encode()).hexdigest()[:14]
            conn = db_conn()
            prow = conn.execute("SELECT options_json FROM polls WHERE id=?", (poll_id,)).fetchone()
            if not prow:
                conn.close()
                return self.send_json({"error": "Poll not found"}, 404)
            opts = json.loads(prow["options_json"] or "[]")
            if opt_idx < 0 or opt_idx >= len(opts):
                conn.close()
                return self.send_json({"error": "Invalid option"}, 400)
            now = int(time.time())
            conn.execute(
                "INSERT INTO poll_votes (poll_id, voter_key, option_idx, created_at) VALUES (?,?,?,?) ON CONFLICT(poll_id, voter_key) DO UPDATE SET option_idx=excluded.option_idx",
                (poll_id, vkey, opt_idx, now),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/missions/claim":
            user = self.get_current_user()
            if not user:
                return self.send_json({"error": "Log in or Join Free to earn Hero XP & Rank Badges!"}, 401)
            mid = str(data.get("mission_id", "")).strip()
            xp_map = {"daily_checkin": 50, "play_arcade": 75, "read_comic_lore": 60, "vote_poll": 65, "daily_trivia": 120}
            if mid not in xp_map:
                return self.send_json({"error": "Unknown mission"}, 400)
            day_key = time.strftime("%Y-%m-%d", time.gmtime())
            xp_add = xp_map[mid]
            conn = db_conn()
            exists = conn.execute("SELECT 1 FROM missions_log WHERE user_id=? AND mission_id=? AND day_key=?", (user["id"], mid, day_key)).fetchone()
            if exists:
                conn.close()
                return self.send_json({"ok": True, "already_claimed": True, "xp": user["xp"], "rank": user["rank"]})
            conn.execute(
                "INSERT INTO missions_log (user_id, mission_id, day_key, xp_earned, created_at) VALUES (?,?,?,?,?)",
                (user["id"], mid, day_key, xp_add, int(time.time())),
            )
            conn.execute("UPDATE users SET xp = COALESCE(xp, 0) + ? WHERE id = ?", (xp_add, user["id"]))
            new_xp = conn.execute("SELECT COALESCE(xp, 0) FROM users WHERE id = ?", (user["id"],)).fetchone()[0]
            conn.commit()
            conn.close()
            return self.send_json({"ok": True, "xp_earned": xp_add, "xp": new_xp, "rank": calc_hero_rank(new_xp)})

        if path == "/api/admin/post-news":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            title = clean_text(data.get("title", ""), 140)
            category = clean_text(data.get("category", "Announcement"), 40) or "Announcement"
            body = clean_text(data.get("body", ""), 2000)
            img = clean_text(data.get("image_url", "/assets/cover_hero.jpg"), 300) or "/assets/cover_hero.jpg"
            if len(title) < 3 or len(body) < 6:
                return self.send_json({"error": "Enter a title and post message"}, 400)
            conn = db_conn()
            conn.execute(
                "INSERT INTO news_posts (title, category, author, image_url, body, created_at) VALUES (?,?,?,?,?,?)",
                (title, category, "Founder • Gods, Goddesses & Kings", img, body, int(time.time())),
            )
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/delete-news":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            nid = int(data.get("id", 0) or 0)
            conn = db_conn()
            conn.execute("DELETE FROM news_posts WHERE id=?", (nid,))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/admin/create-poll":
            if not self.is_admin():
                return self.send_json({"error": "Admin required"}, 401)
            question = clean_text(data.get("question", ""), 160)
            opts = [clean_text(x, 70) for x in (data.get("options") or []) if clean_text(x, 70)]
            if len(question) < 5 or len(opts) < 2:
                return self.send_json({"error": "Enter a question and at least 2 options"}, 400)
            conn = db_conn()
            conn.execute("INSERT INTO polls (question, options_json, created_at) VALUES (?,?,?)", (question, json.dumps(opts[:6]), int(time.time())))
            conn.commit()
            conn.close()
            return self.send_json({"ok": True})

        if path == "/api/store/checkout":
            user = self.get_current_user()
            vip = is_vip_tier(user["tier"]) if user else False
            items = data.get("items") or []
            if not isinstance(items, list) or len(items) == 0:
                return self.send_json({"error": "Your merch cart is empty!"}, 400)
            prod_map = {p["id"]: p for p in MERCH_PRODUCTS}
            validated = []
            subtotal = 0
            for it in items[:20]:
                pid = str(it.get("id", ""))
                qty = max(1, min(20, int(it.get("qty", 1) or 1)))
                size = clean_text(it.get("size", ""), 40)
                color = clean_text(it.get("color", ""), 40)
                logo_name = clean_text(it.get("logo", ""), 60)
                p = prod_map.get(pid)
                if not p or p.get("coming_soon"):
                    continue
                unit = p["price_cents"] + (300 if "15oz" in size else 0)
                subtotal += unit * qty
                validated.append({"id": pid, "name": p["name"], "size": size, "color": color, "logo": logo_name, "qty": qty, "unit_cents": unit})
            if not validated:
                return self.send_json({"error": "No valid merch items in cart."}, 400)

            discount = int(round(subtotal * 0.15)) if vip else 0
            total = max(100, subtotal - discount)
            cust_name = clean_text(data.get("name") or (user["username"] if user else ""), 80)
            cust_email = clean_text(data.get("email") or (user["email"] if user else ""), 120)
            ship_addr = clean_text(data.get("address", ""), 260)

            if STRIPE_SECRET_KEY:
                origin = self.headers.get("Origin") or SITE_URL
                order_code = "GGK-ORD-" + secrets.token_hex(3).upper()
                fields = {
                    "mode": "payment",
                    "success_url": f"{origin}/?merch_paid=1&session_id={{CHECKOUT_SESSION_ID}}",
                    "cancel_url": f"{origin}/#merch",
                    "metadata[order_code]": order_code,
                    "shipping_address_collection[allowed_countries][0]": "US",
                    "shipping_address_collection[allowed_countries][1]": "CA",
                    "shipping_address_collection[allowed_countries][2]": "GB",
                }
                if cust_email and "@" in cust_email:
                    fields["customer_email"] = cust_email
                for idx, it in enumerate(validated):
                    unit_after = int(round(it["unit_cents"] * (0.85 if vip else 1.0)))
                    fields[f"line_items[{idx}][quantity]"] = str(it["qty"])
                    fields[f"line_items[{idx}][price_data][currency]"] = "usd"
                    fields[f"line_items[{idx}][price_data][tax_behavior]"] = "inclusive"
                    fields[f"line_items[{idx}][price_data][unit_amount]"] = str(unit_after)
                    logo_suffix = f" | Logo: {it['logo']}" if it.get("logo") else ""
                    fields[f"line_items[{idx}][price_data][product_data][name]"] = f"{it['name']} ({it['size']} / {it['color']}{logo_suffix})"
                try:
                    sess = stripe_api_post("checkout/sessions", fields)
                    conn = db_conn()
                    conn.execute(
                        "INSERT INTO orders (order_code, user_id, customer_name, customer_email, shipping_address, items_json, subtotal_cents, discount_cents, total_cents, status, stripe_session_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                        (order_code, user["id"] if user else None, cust_name or "Stripe Customer", cust_email, ship_addr or "Collected at Stripe Checkout", json.dumps(validated), subtotal, discount, total, "awaiting_stripe_payment", sess.get("id", ""), int(time.time())),
                    )
                    conn.commit()
                    conn.close()
                    return self.send_json({"ok": True, "stripe_configured": True, "order_code": order_code, "checkout_url": sess["url"]})
                except Exception as ex:
                    return self.send_json({"error": f"Stripe merch checkout error: {ex}"}, 502)

            if len(cust_name) < 2 or "@" not in cust_email or len(ship_addr) < 6:
                return self.send_json({"error": "Enter your Name, Email, and Shipping Address to place your merch order!"}, 400)

            order_code = "GGK-ORD-" + secrets.token_hex(3).upper()
            conn = db_conn()
            conn.execute(
                "INSERT INTO orders (order_code, user_id, customer_name, customer_email, shipping_address, items_json, subtotal_cents, discount_cents, total_cents, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                (order_code, user["id"] if user else None, cust_name, cust_email, ship_addr, json.dumps(validated), subtotal, discount, total, "pending_payment", int(time.time())),
            )
            conn.commit()
            conn.close()
            return self.send_json({
                "ok": True,
                "stripe_configured": False,
                "order_code": order_code,
                "subtotal_cents": subtotal,
                "discount_cents": discount,
                "total_cents": total,
                "message": f"Order {order_code} saved! Connect Stripe in .env for instant card checkout & Printful/Printify auto-shipping.",
            })

        return self.send_json({"error": "Endpoint not found"}, 404)


if __name__ == "__main__":
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), GGKHandler)
    print(f"============================================================")
    print(f"  GODS, GODDESSES & KINGS — OFFICIAL CHICAGO SUPERHERO HUB")
    print(f"  Running live at: http://localhost:{PORT}")
    print(f"  Episodes dir:    {CARTOON_DIR}")
    print(f"  5-Game Arcade:   Sky-Hero 3D, Lake Shore Turbo, Kombat Arena,")
    print(f"                   Millennium Park TD & Cosmic Relic Blitz")
    print(f"  Stripe Mode:     {'LIVE / ENABLED' if STRIPE_SECRET_KEY else 'Code + itch.io Mode (add STRIPE_SECRET_KEY in .env)'}")
    print(f"============================================================")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down gracefully...")
        server.server_close()
