"""Sprite source. Every sprite is a text grid of palette codes; a few large
ones are drawn with small helpers that write into the same kind of grid.

    python3 tools/sprites.py

writes src/sprite-data.js (grids, palette and tags for the game and viewer),
assets/sprites/sheet.png (a review sheet at 4x) and assets/sprites/atlas.json.
"""
import json, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

PALETTE = {
    'k': '#1a1420', 'w': '#fff8ec', 'c': '#f3ead2', 'C': '#d8c9a3',
    'm': '#6b2e1f', 'M': '#3e1a12', 'v': '#a0522d',
    'b': '#c9a03c', 'B': '#f0d27a', 'n': '#7a5a1c',
    'r': '#b5473a', 'R': '#e07a5f', 'u': '#24456b', 'U': '#3f6f9a',
    'T': '#0f3b45', 't': '#1d5f69', 'a': '#3a8f8c', 'f': '#9fd3c7',
    's': '#e8cf96', 'S': '#c9a86a', 'd': '#a88a5a',
    'g': '#4f8a3c', 'G': '#2f5a2a', 'l': '#8cbf5a', 'o': '#5c5a2e',
    'p': '#6d6a70', 'P': '#a3a0a8', 'x': '#403c48',
    'i': '#eef7fa', 'I': '#a8d8ea', 'h': '#e0a070', 'H': '#b87850',
    'y': '#f2a65a', 'Y': '#f6d6a0',
    'z': '#2a2140', 'Z': '#5b3d6b', 'e': '#c76b6b', 'j': '#7cc6d6', 'J': '#bfe6e8',
}

SPRITES = {}


def add(name, rows, **meta):
    w = max(len(r) for r in rows)
    rows = [r.ljust(w, '.') for r in rows]
    for r in rows:
        for ch in r:
            if ch != '.' and ch not in PALETTE:
                sys.exit(f'{name}: unknown code {ch!r}')
    SPRITES[name] = {'w': w, 'h': len(rows), 'rows': rows, **meta}


class Grid:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.a = [['.'] * w for _ in range(h)]

    def p(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.a[y][x] = c

    def get(self, x, y):
        return self.a[y][x] if 0 <= x < self.w and 0 <= y < self.h else '.'

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.p(x, y, c)

    def ellipse(self, cx, cy, rx, ry, c):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.p(x, y, c)

    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(min(ys)), int(max(ys)) + 1):
            xs = []
            n = len(pts)
            for i in range(n):
                (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
                if (y0 <= y + 0.5 < y1) or (y1 <= y + 0.5 < y0):
                    xs.append(x0 + (y + 0.5 - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(round(xs[i])), int(round(xs[i + 1]))):
                    self.p(x, y, c)

    def outline(self, c='k'):
        src = [row[:] for row in self.a]
        for y in range(self.h):
            for x in range(self.w):
                if src[y][x] != '.':
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and src[ny][nx] not in '.k':
                        self.a[y][x] = c
                        break

    def rows(self):
        return [''.join(r) for r in self.a]


# ---------------- the explorer: Captain Wren Halloway ----------------
HEAD = [
    "......kkkkk.....",
    ".....kcccccck...",
    "....kcccccbcck..",
    "....kuuuuuuukkk.",
    ".....kMMhhhhk...",
    ".....kMhhhkhk...",
    ".....kMhhhhhhk..",
    "......khhhhHk...",
    ".......krrRk....",
]
BODY = [
    "......kcccccck..",
    ".....kuuuuuuuk..",
    ".....kcccccchk..",
    ".....kuuuuuuhk..",
    ".....kccccccck..",
    ".....kmmmmbmk...",
    ".....kcccccck...",
    ".....kccCccck...",
]
LEGS_STAND = [
    ".....kcck.kck...",
    ".....kcck.kck...",
    ".....khhk.khk...",
    ".....khhkkkhhk..",
    ".....kkkk.kkkk..",
    "................",
]
LEGS_STRIDE = [
    ".....kcck..kck..",
    "....kcck....kck.",
    "....khk.....khk.",
    "...khhk.....khhk",
    "...kkkk.....kkkk",
    "................",
]
LEGS_PASS = [
    "......kccck.....",
    "......kccck.....",
    "......khhhk.....",
    "......khhhhk....",
    "......kkkkkk....",
    "................",
]
BODY_SWING = [
    "......kcccccck..",
    ".....kuuuuuuuk..",
    "....khcccccccck.",
    "....khuuuuuuuk..",
    ".....kccccccck..",
    ".....kmmmmbmk...",
    ".....kcccccck...",
    ".....kccCccck...",
]
EXPLORER = dict(pool='explorer', biomes=['all'], size='m', zone='shore')
add('wren_idle', ["................"] + HEAD + BODY + LEGS_STAND, pose='idle', **EXPLORER)
add('wren_walk1', ["................"] + HEAD + BODY + LEGS_STRIDE, pose='walk', **EXPLORER)
add('wren_walk2', ["................"] + HEAD + BODY_SWING + LEGS_PASS, pose='walk', **EXPLORER)
add('wren_pickup', [
    "................",
    "................",
    "................",
    "................",
    "......kkkkk.....",
    ".....kcccccck...",
    "....kcccccbcck..",
    "....kuuuuuuukkk.",
    ".....kMMhhhhk...",
    ".....kMhhhkhk...",
    ".....kMhhhhhhk..",
    "......khhhhHk...",
    "......kkrrRkk...",
    ".....kcccccchk..",
    ".....kuuuuuukhk.",
    ".....kccccccckhk",
    ".....kmmmmbmk.kh",
    "....kcccccccck.k",
    "...kccccccccck..",
    "...kcck..kccck..",
    "...khhk...khhk..",
    "..khhhk...khhhk.",
    "..kkkkk...kkkkk.",
    "................",
], pose='pickup', **EXPLORER)
add('wren_hold', [
    "............kk..",
    "......kkkkkkhhk.",
    ".....kcccccckhk.",
    "....kcccccbckuk.",
    "....kuuuuuuukuk.",
    ".....kMMhhhhkuk.",
    ".....kMhhhkhkuk.",
    ".....kMhhhhhhuk.",
    "......khhhhHkuk.",
    ".......krrRkuk..",
    "......kccccccuk.",
    ".....kuuuuuuuk..",
    ".....kcccccchk..",
    ".....kuuuuuukk..",
    ".....kccccccck..",
    ".....kmmmmbmk...",
    ".....kcccccck...",
    ".....kccCccck...",
] + LEGS_STAND, pose='hold', **EXPLORER)
add('wren_reel', [
    "................",
    "......kkkkk.....",
    ".....kcccccck...",
    "....kcccccbcck..",
    "....kuuuuuuukkk.",
    ".....kMMhhhhkkkk",
    ".....kMhhhkbbbBk",
    ".....kMhhhhkkkkk",
    "......khhhhhkhk.",
    ".......krrRkkhk.",
    "......kccccccuk.",
    ".....kuuuuuuuk..",
    ".....kcccccck...",
    ".....kuuuuuuk...",
    ".....kccccccck..",
    ".....kmmmmbmk...",
    ".....kcccccck...",
    ".....kccCccck...",
] + LEGS_STAND, pose='reel', **EXPLORER)
add('wren_cheer', [
    "..kk........kk..",
    ".khhk......khhk.",
    ".kuuk.kkkkkkuuk.",
    "..kukkcccccckuk.",
    "..kukcccccbcckk.",
    "...kkuuuuuuukkk.",
    ".....kMMhhhhk...",
    ".....kMhhhkhk...",
    ".....kMhkkkhhk..",
    "......khhhhHk...",
    ".......krrRk....",
    "......kcccccck..",
    ".....kuuuuuuuk..",
    ".....kcccccccк..".replace('к', 'k'),
    ".....kuuuuuuuk..",
    ".....kccccccck..",
    ".....kmmmmbmk...",
    ".....kcccccck...",
    ".....kccCccck...",
] + LEGS_STRIDE[:5], pose='celebrate', **EXPLORER)

# ---------------- bottle ----------------
add('bottle', [
    "....kk....",
    "...kvdk...",
    "...kvdk...",
    "...kaak...",
    "...kafk...",
    "..kaafak..",
    ".kaacCfak.",
    ".katcCcak.",
    ".katcCcak.",
    ".katcCcak.",
    ".katcCcak.",
    ".katcCcak.",
    ".kattttak.",
    "..kkkkkk..",
], pool='bottle', biomes=['all'], size='s', zone='sea')
add('scroll', [
    ".kkkkkkkkkkk.",
    "kCccccccccCCk",
    "kcckkkkkkkcCk",
    "kcccccccccck.",
    "kckkkkkkkcck.",
    "kcccccccccck.",
    "kcckkkkkkkck.",
    "kCcccccccccCk",
    ".kkkkkkkkkkk.",
], pool='bottle', biomes=['all'], size='s', zone='shore')


# ---------------- the ship: the Gilded Gull ----------------
def ship(furled):
    g = Grid(46, 36)
    mast = 21
    g.rect(mast + 1, 1, mast + 6, 1, 'r'); g.rect(mast + 1, 2, mast + 4, 2, 'R'); g.p(mast + 1, 3, 'r')
    for y in range(1, 28):
        g.p(mast, y, 'M')
    if not furled:
        for y in range(5, 23):
            x0 = mast - 1 - int((y - 4) * 0.85)
            g.rect(x0, y, mast - 1, y, 'c')
            g.p(x0, y, 'C')
            if y % 5 == 0:
                g.rect(x0 + 1, y, mast - 2, y, 'C')
        for y in range(7, 25):
            x1 = mast + 1 + int((y - 6) * 0.95)
            g.rect(mast + 1, y, x1, y, 'c')
            g.p(x1, y, 'C')
    else:
        for x in range(mast - 15, mast):
            g.p(x, 22, 'C' if x % 3 == 0 else 'c')
            g.p(x, 21, 'c' if x % 4 else 'C')
        g.rect(mast + 1, 22, mast + 4, 23, 'c')
    g.rect(mast - 17, 23, mast, 23, 'M')  # boom
    # striped awning over the cockpit
    for x in range(4, 13):
        c = 'r' if (x // 2) % 2 == 0 else 'c'
        g.p(x, 24, c); g.p(x, 25, c)
    g.p(4, 26, 'M'); g.p(12, 26, 'M')
    # hull
    g.rect(2, 27, 43, 27, 'v')
    for x in range(3, 43, 5):
        g.p(x, 26, 'M')
    for y, x0, x1 in ((28, 2, 43), (29, 3, 42), (30, 4, 41), (31, 6, 39), (32, 9, 36)):
        g.rect(x0, y, x1, y, 'm')
    g.rect(3, 29, 42, 29, 'b')
    for x in (12, 19, 26, 33):
        g.p(x, 30, 'B')
    g.rect(44, 26, 45, 26, 'M')  # bowsprit
    g.rect(2, 20, 2, 26, 'M'); g.rect(0, 20, 1, 21, 'r')  # stern flag
    g.outline('k')
    return g.rows()


add('ship', ship(False), pool='ship', biomes=['all'], size='l', zone='sea')
add('ship_furled', ship(True), pool='ship', biomes=['all'], size='l', zone='sea')


# ---------------- plants ----------------
def palm(lean=1):
    g = Grid(26, 36)
    x = 12.0
    for y in range(35, 12, -1):
        x += 0.18 * lean
        c = 'd' if y % 3 else 'v'
        g.p(x, y, c); g.p(x + 1, y, 'S' if y % 3 else 'd')
    top = (int(x) + 1, 12)
    for (dx, dy, col) in ((-11, 4, 'g'), (-9, 8, 'G'), (11, 4, 'g'), (9, 9, 'G'), (-6, -2, 'l'), (6, -2, 'l'), (0, -4, 'g')):
        steps = 12
        for s in range(steps + 1):
            t = s / steps
            px = top[0] + dx * t
            py = top[1] + dy * t - 4 * t * (1 - t) * (1 if dy > 0 else 0.4)
            g.p(px, py, col); g.p(px, py + 1, 'G' if col != 'G' else 'o')
            if s % 3 == 1:
                g.p(px, py + 2, col)
    g.ellipse(top[0] - 1, top[1] + 2, 1.2, 1.2, 'M'); g.ellipse(top[0] + 2, top[1] + 2, 1.2, 1.2, 'm')
    g.outline('k')
    return g.rows()


def conifer(h=30):
    g = Grid(18, h + 2)
    cx = 9
    g.rect(cx - 1, h - 3, cx, h, 'M')
    tiers = 4
    for t in range(tiers):
        top = 1 + t * (h - 6) // tiers
        bot = top + (h - 4) // tiers + 3
        for y in range(top, min(bot, h - 3) + 1):
            half = 1 + (y - top) * (3 + t) / (bot - top + 1)
            g.rect(cx - half, y, cx + half - 1, y, 'G')
            g.p(cx - half, y, 'g')
            if y == bot:
                g.rect(cx - half, y, cx + half - 1, y, 'o')
    g.outline('k')
    return g.rows()


def mangrove():
    g = Grid(30, 22)
    g.ellipse(15, 6, 13, 5.5, 'G'); g.ellipse(11, 5, 7, 3.5, 'g'); g.ellipse(20, 4, 6, 3, 'g'); g.ellipse(9, 3, 3, 1.5, 'l')
    for x0 in (5, 10, 15, 20, 25):
        for y in range(10, 21):
            t = (y - 10) / 10
            dx = (x0 - 15) * 0.25 * t
            g.p(x0 + dx, y, 'o' if y % 2 else 'M')
    for y in range(9, 14):
        g.p(15, y, 'M'); g.p(14, y, 'o')
    g.outline('k')
    return g.rows()


PLANT = dict(pool='plants', zone='shore')
add('palm', palm(1), biomes=['sand', 'reef'], size='l', region=['palms'], **PLANT)
add('palm_lean', palm(-1), biomes=['sand', 'reef'], size='l', region=['palms'], **PLANT)
add('conifer', conifer(30), biomes=['rock', 'ice'], size='l', region=['conifers'], **PLANT)
add('conifer_small', conifer(18), biomes=['rock', 'ice'], size='m', region=['conifers', 'ice'], **PLANT)
add('mangrove', mangrove(), biomes=['mangrove'], size='l', region=['mangroves'], **PLANT)
add('dune_grass', [
    "..k...k...",
    ".kSk.kok..",
    ".kSkkoSk.k",
    "..kSkoSkkS",
    "k.kSoSkkSk",
    "kSkoSSkSok",
    ".kSSoSSSk.",
    "..kkkkkkk.",
], biomes=['sand', 'mangrove'], size='s', region=['dunes'], **PLANT)
add('cactus', [
    "....kk....",
    "...kgGk...",
    "...kgGk.k.",
    ".k.kgGkkgk",
    "kgkkgGkgGk",
    "kgGkgGkgGk",
    "kgGkgGggk.",
    ".kggggGk..",
    "..kkgGk...",
    "...kgGk...",
    "...kgGk...",
    "...kgGk...",
    "..kSSSSk..",
    "..kkkkkk..",
], biomes=['sand'], size='m', region=['dunes'], **PLANT)
add('reeds', [
    ".k...k..",
    "kdk.kdk.",
    "kdk.kdkk",
    ".kok.kok",
    ".kok.kok",
    ".kokkok.",
    "..kokok.",
    "..kooGk.",
    "..koGok.",
    "..kGook.",
    "..kkkkk.",
], biomes=['mangrove', 'sand'], size='s', region=['mangroves'], **PLANT)
add('seaweed', [
    "..k...",
    ".kgk..",
    ".kgk.k",
    "kgGkkg",
    "kgkkgk",
    ".kgGk.",
    ".kGgk.",
    "kgGk..",
    "kGgk..",
    ".kkk..",
], pool='plants', biomes=['reef', 'rock', 'mangrove'], size='s', zone='shallows')
add('coral', [
    "..k..k....",
    ".kRkkRk.k.",
    ".kRkkRkkRk",
    "k.kRRkkRk.",
    "kRkkRRRk..",
    ".kRRrRkk..",
    "..krrRrk..",
    "..kkkkkk..",
], pool='plants', biomes=['reef'], size='s', zone='shallows')
add('snow_shrub', [
    "...kkkk.....",
    "..kiiIIkkk..",
    ".kiIGGiiiik.",
    "kiGGgGGIGGk.",
    "kIGgGGgGGgIk",
    ".kGGoGGGoGk.",
    "..kkMkkMkk..",
], pool='plants', biomes=['ice', 'rock'], size='s', zone='shore', region=['ice'])

# ---------------- beaches ----------------
BEACH = dict(pool='beaches', zone='shore')
add('rock', [
    "...kkkk.....",
    "..kPPPpkk...",
    ".kPPppppPk..",
    "kPPpppppppk.",
    "kPppppxpppxk",
    "kppppxxpppxk",
    ".kxxxxxxxxk.",
    "..kkkkkkkk..",
], biomes=['rock', 'ice', 'sand', 'reef', 'mangrove'], size='s', **BEACH)


def big_rock():
    g = Grid(24, 14)
    g.poly([(1, 13), (4, 5), (9, 1), (15, 2), (20, 6), (23, 13)], 'p')
    g.poly([(5, 6), (9, 2), (13, 3), (10, 7)], 'P')
    g.rect(2, 12, 22, 13, 'x')
    g.poly([(15, 4), (20, 7), (22, 12), (17, 12)], 'x')
    g.outline('k')
    return g.rows()


add('rock_big', big_rock(), biomes=['rock', 'ice'], size='m', **BEACH)
add('shell', [
    ".kkkk.",
    "kYRYRk",
    "kRYRYk",
    ".kkkk.",
], biomes=['sand', 'reef'], size='s', **BEACH)
add('starfish', [
    "...k...",
    "..kyk..",
    "kkkykkk",
    "kyyRyyk",
    ".kyyyk.",
    ".kykyk.",
    ".kk.kk.",
], biomes=['sand', 'reef', 'rock'], size='s', **BEACH)


def ice_chunk():
    g = Grid(16, 12)
    g.poly([(1, 11), (3, 4), (7, 1), (11, 3), (14, 6), (15, 11)], 'I')
    g.poly([(3, 6), (7, 2), (9, 4), (6, 8)], 'i')
    g.rect(2, 10, 14, 11, 'f')
    g.outline('k')
    return g.rows()


add('ice_chunk', ice_chunk(), biomes=['ice'], size='m', region=['ice'], **BEACH)
add('sandcastle', [
    "..k.........",
    "..krr.......",
    "..kr........",
    ".kkkk..kkk..",
    ".kSsk..kSk..",
    "kkSskkkkSkk.",
    "ksSssssssSk.",
    "ksSskkksSSk.",
    "ksSsk.ksSSk.",
    "kkkkkkkkkkk.",
], biomes=['sand'], size='s', **BEACH)
add('mud_mound', [
    "...kkkkk....",
    ".kkodddokk..",
    "kodddoddddk.",
    "kooooooooook",
    ".kkkkkkkkkk.",
], biomes=['mangrove'], size='s', **BEACH)
add('snowdrift', [
    "....kkkk......",
    "..kkiiiikkk...",
    ".kiiiiiiiiIk..",
    "kiiiiIIiiiiIkk",
    "kIIIIIIIIIIIIk",
    ".kkkkkkkkkkkk.",
], biomes=['ice'], size='s', **BEACH)

# ---------------- artifacts (cozy yacht chic) ----------------
ART = dict(pool='artifacts', zone='shore')
add('deckchair', [
    "..kk........",
    "..kmk.......",
    "..kmrk......",
    "...kmck.....",
    "...kmrck....",
    "....kmcrk...",
    "....kmrcrkkk",
    ".....kmmmmmk",
    ".....kmk.kmk",
    "....kmk...km",
    "...kmk....km",
    "...kk.....kk",
], biomes=['sand', 'reef', 'rock'], size='m', **ART)


def umbrella():
    g = Grid(22, 26)
    for y in range(0, 8):
        half = int(1 + y * 1.35)
        for x in range(11 - half, 11 + half):
            seg = (x - (11 - half)) * 6 // (2 * half)
            g.p(x, y + 1, 'r' if seg % 2 == 0 else 'c')
    for y in range(9, 26):
        g.p(11, y, 'M')
    g.p(11, 0, 'b')
    g.outline('k')
    return g.rows()


add('umbrella', umbrella(), biomes=['sand', 'reef'], size='m', **ART)
add('towel', [
    "kkkkkkkkkkkkkk",
    "kucucucucucuck",
    "kucucucucucuck",
    "kkkkkkkkkkkkkk",
], biomes=['sand', 'reef'], size='s', **ART)
add('anchor', [
    "...kkk...",
    "...kbk...",
    "..kkbkk..",
    ".kbbbbbk.",
    "..kkbkk..",
    "...kbk...",
    "...kbk...",
    "kk.kbk.kk",
    "kbkkbkkbk",
    ".kbbnbbk.",
    "..kkkkk..",
], biomes=['all'], size='s', **ART)
add('lantern', [
    "...kk..",
    "..k..k.",
    "..kkkk.",
    ".kbbbbk",
    ".kYyYbk",
    ".kyYyBk",
    ".kYyYbk",
    ".kbbbbk",
    "..knnk.",
    "...kk..",
], biomes=['all'], size='s', **ART)
add('buoy', [
    "...kk...",
    "...kbk..",
    "..kwwk..",
    ".krrrrk.",
    ".kwwwwk.",
    ".krrrrk.",
    "kwwwwwwk",
    "krrrrrrk",
    "kkkkkkkk",
], pool='artifacts', biomes=['all'], size='s', zone='sea')
add('pennant_pole', [
    "kk......",
    "kMk.....",
    "kMrrrk..",
    "kMRrrrrk",
    "kMrrrk..",
    "kMk.....",
    "kMk.....",
    "kMk.....",
    "kMk.....",
    "kMk.....",
    "kMk.....",
    "kMk.....",
    "kMk.....",
    "kkk.....",
], biomes=['all'], size='m', **ART)
add('spyglass', [
    ".kkkkkkkk.",
    "kbbBbbnBbk",
    ".kkkkkkkk.",
], biomes=['all'], size='s', **ART)

# ---------------- water tiles ----------------
WATER = dict(pool='water', biomes=['all'], zone='sea')
add('wave', [
    "....kkk.....",
    "..kkfffkk...",
    ".kfaaaafffk.",
    "kaaaaaaaaaak",
], size='s', **WATER)
add('foam', [
    ".wwf..fw",
    "fwwwffww",
], size='s', **WATER)
add('ripple', [
    ".ffff.....",
    "f....ffff.",
], size='s', **WATER)
add('ice_floe', [
    "...kkkkkkkk.....",
    ".kkiiiiiiiIkkk..",
    "kiiiiIIiiiiiiIk.",
    "kIIIIIIIIIIIIIIk",
    ".kffffffffffffk.",
], pool='water', biomes=['ice'], size='m', zone='sea')

# ---------------- fish and shore animals ----------------
FISH = dict(pool='fish', biomes=['all'])
add('fish1', [
    "....kkk...",
    "k.kkyyyk..",
    "kykyyyykk.",
    "kyyybyykyk",
    "kykyyyykk.",
    "k.kkkkk...",
], size='s', zone='sea', **FISH)
add('fish2', [
    "...kkk....",
    "kkkyyyk...",
    "kyyyyyykk.",
    "kykybyykyk",
    "kkkyyyykk.",
    "...kkkk...",
], size='s', zone='sea', **FISH)
add('crab', [
    "kk.....kk",
    "krk...krk",
    ".kk.k.kk.",
    "kkrrrrrkk",
    "krRkrkRrk",
    "krrrrrrrk",
    "k.k.k.k.k",
], pool='fish', biomes=['sand', 'reef', 'mangrove', 'rock'], size='s', zone='shore')
add('turtle', [
    "...kkkkk....",
    "..kGgGgGk.kk",
    ".kgGoGoGgkhk",
    "kGoGgGgGoGkk",
    "kkkkkkkkkkk.",
    ".kgk...kgk..",
], pool='fish', biomes=['reef', 'sand'], size='s', zone='shallows')
SKY = dict(pool='sky', biomes=['all'], zone='sky', size='s')
add('gull1', [
    "kk.......kk",
    "kwk.....kwk",
    ".kwk.k.kwk.",
    "..kwkykwk..",
    "...kwwwk...",
    "....kkk....",
], **SKY)
add('gull2', [
    "...........",
    "...........",
    "kkkk.k.kkkk",
    "kPwwkykwwPk",
    ".kkkwwwkkk.",
    "....kkk....",
], **SKY)
add('cloud', [
    "........kkkk..........",
    "......kkccccKk........".replace('K', 'k'),
    "..kkkkccccccckkkk.....",
    ".kcccccccccccccccckk..",
    "kccccccCccccccccccccck",
    "kCCcccCCCcccCCCcccCCCk",
    ".kkkkkkkkkkkkkkkkkkkk.",
], pool='sky', biomes=['all'], zone='sky', size='m')

# ---------------- treasure ----------------
TREASURE = dict(pool='treasure', biomes=['all'], zone='shore')
add('chest', [
    "..kkkkkkkk..",
    ".kvvvvvvvvk.",
    "kvmmmmmmmmvk",
    "kbbbbbbbbbbk",
    "kmmmmkBkmmmk",
    "kmmmmkbkmmmk",
    "kvmmmmmmmmvk",
    "kbbbbbbbbbbk",
    "kmmmmmmmmmmk",
    "kkkkkkkkkkkk",
], size='s', **TREASURE)
add('chest_open', [
    "kkkkkkkkkkkk",
    "kvmmmmmmmmvk",
    "kbbbbbbbbbbk",
    ".kkkkkkkkkk.",
    "kBYBYBkYBYBk",
    "kbbbbbbbbbbk",
    "kmmmmkBkmmmk",
    "kmmmmkbkmmmk",
    "kvmmmmmmmmvk",
    "kbbbbbbbbbbk",
    "kmmmmmmmmmmk",
    "kkkkkkkkkkkk",
], size='s', **TREASURE)
add('coins', [
    "...kkk..",
    ".kkBYBk.",
    "kBYbBYBk",
    "kkkkkkkk",
], size='s', **TREASURE)

# ---------------- debris ----------------
DEBRIS = dict(pool='debris', biomes=['all'])
add('driftwood', [
    "..kkkkkkkkkk.k..",
    "kkddvddddvddkdk.",
    "kdvddddvddddddk.",
    ".kkkkkkkkkkkkkk.",
], size='s', zone='shore', **DEBRIS)
add('plank', [
    "kkkkkkkkkkkk",
    "kvvMvvvvMvvk",
    "kkkkkkkkkkkk",
], size='s', zone='sea', **DEBRIS)
add('rope', [
    "..kkkk..",
    ".kdSdSk.",
    "kSdkkdSk",
    "kdSdSdSk",
    ".kkkkkk.",
], size='s', zone='shore', **DEBRIS)
add('barrel', [
    ".kkkkkk.",
    "kvmvmvmk",
    "kbbbbbbk",
    "kmvmvmvk",
    "kmvmvmvk",
    "kbbbbbbk",
    "kvmvmvmk",
    ".kkkkkk.",
], size='s', zone='sea', **DEBRIS)
add('crate', [
    "kkkkkkkkkk",
    "kddvddvddk",
    "kdkddddkdk",
    "kddkddkddk",
    "kdddkkdddk",
    "kddkddkddk",
    "kdkddddkdk",
    "kddvddvddk",
    "kkkkkkkkkk",
], size='s', zone='shore', **DEBRIS)
add('life_ring', [
    "..kkkkkk..",
    ".krrwwrrk.",
    "krwkkkkwrk",
    "kwk....kwk",
    "krk....krk",
    "kwk....kwk",
    "krwkkkkwrk",
    ".krrwwrrk.",
    "..kkkkkk..",
], size='s', zone='sea', **DEBRIS)


# ---------------- landmarks (reel and arrival backgrounds) ----------------
LM = dict(pool='landmarks', biomes=['all'], zone='far', size='l')


def lighthouse():
    g = Grid(22, 44)
    g.poly([(7, 10), (15, 10), (17, 40), (5, 40)], 'c')
    for y in range(10, 40):
        if (y // 5) % 2 == 0:
            g.rect(5, y, 17, y, 'r')
    g.poly([(7, 10), (15, 10), (17, 40), (5, 40)], None) if False else None
    for y in range(10, 40):
        # re-clip stripes to the tower
        half0 = 7 - (y - 10) * 2 / 30
        half1 = 15 + (y - 10) * 2 / 30
        for x in range(0, 22):
            if g.get(x, y) == 'r' and not (half0 <= x < half1):
                g.p(x, y, '.')
    for y in range(10, 40):
        x = int(15 + (y - 10) * 2 / 30) - 1
        if g.get(x, y) != '.':
            g.p(x, y, 'C' if g.get(x, y) == 'c' else 'R')
    g.rect(5, 9, 17, 9, 'b')
    g.rect(7, 4, 15, 8, 'Y')
    for x in (8, 11, 14):
        g.rect(x, 4, x, 8, 'n')
    g.poly([(6, 4), (11, 0), (17, 4)], 'r')
    g.rect(3, 40, 19, 43, 'p'); g.rect(3, 40, 19, 40, 'P')
    g.rect(10, 34, 12, 39, 'M')
    g.outline('k')
    return g.rows()


def arch():
    g = Grid(40, 26)
    g.poly([(0, 25), (2, 10), (8, 3), (18, 1), (30, 2), (37, 8), (39, 25)], 'p')
    g.ellipse(20, 25, 9, 13, '.')
    g.poly([(4, 10), (9, 4), (18, 2), (14, 6), (8, 10)], 'P')
    for y in range(0, 26):
        for x in range(28, 40):
            if g.get(x, y) == 'p' and (x + y) % 5 == 0:
                g.p(x, y, 'x')
    g.rect(6, 1, 12, 2, 'G'); g.rect(22, 0, 28, 1, 'g')
    g.outline('k')
    return g.rows()


def fort():
    g = Grid(40, 30)
    g.rect(2, 12, 37, 29, 'P')
    for x in range(2, 38, 4):
        g.rect(x, 10, x + 1, 11, 'P')
    g.rect(14, 2, 25, 29, 'p')
    for x in range(14, 26, 3):
        g.rect(x, 0, x + 1, 1, 'p')
    g.rect(18, 20, 21, 29, 'M'); g.rect(18, 20, 21, 20, 'm')
    g.rect(17, 8, 18, 10, 'k'); g.rect(21, 8, 22, 10, 'k')
    for y in range(13, 29, 4):
        g.rect(2, y, 37, y, 'p') if False else None
    for y in range(14, 29, 4):
        for x in range(4, 36, 6):
            g.p(x, y, 'x')
    g.outline('k')
    for y in range(0, 0):
        pass
    return g.rows()


def ruin():
    g = Grid(36, 28)
    g.rect(1, 24, 34, 27, 'P'); g.rect(1, 24, 34, 24, 'c')
    for i, x in enumerate((4, 13, 22, 30)):
        top = 6 if i != 2 else 14
        g.rect(x, top, x + 3, 23, 'C')
        g.rect(x + 3, top, x + 3, 23, 'S')
        g.rect(x - 1, top - 1, x + 4, top, 'c')
    g.rect(2, 3, 18, 5, 'c'); g.rect(2, 5, 18, 5, 'C')
    g.rect(24, 20, 27, 22, 'C'); g.rect(19, 22, 22, 23, 'S')
    g.rect(5, 2, 9, 2, 'g'); g.p(31, 4, 'g'); g.p(32, 4, 'l')
    g.outline('k')
    return g.rows()


def hut():
    g = Grid(30, 32)
    for x in (5, 12, 18, 24):
        g.rect(x, 22, x + 1, 31, 'M')
    g.rect(2, 20, 27, 21, 'v')
    g.rect(5, 11, 24, 19, 'd')
    for x in range(6, 24, 3):
        g.rect(x, 11, x, 19, 'S')
    g.rect(13, 14, 16, 19, 'M')
    g.rect(19, 13, 22, 16, 'Y'); g.rect(20, 13, 20, 16, 'n')
    g.poly([(0, 12), (15, 1), (29, 12)], 'S')
    for y in range(3, 12, 2):
        for x in range(0, 30):
            if g.get(x, y) == 'S' and (x + y) % 3 == 0:
                g.p(x, y, 'Y')
    g.rect(25, 24, 27, 31, 'v') if False else None
    g.outline('k')
    return g.rows()


def market():
    g = Grid(40, 26)
    for x0, c2 in ((1, 'c'), (21, 'Y')):
        for x in range(x0, x0 + 18):
            col = 'r' if ((x - x0) // 3) % 2 == 0 else c2
            g.rect(x, 3, x, 7, col)
        for x in range(x0, x0 + 18, 3):
            g.p(x + 1, 8, 'r')
        g.rect(x0 + 1, 8, x0 + 1, 25, 'M'); g.rect(x0 + 16, 8, x0 + 16, 25, 'M')
        g.rect(x0 + 1, 17, x0 + 16, 25, 'm'); g.rect(x0 + 1, 17, x0 + 16, 17, 'v')
        for x in range(x0 + 3, x0 + 15, 3):
            g.ellipse(x, 15.5, 1.3, 1.3, 'y' if x % 2 else 'g')
    g.outline('k')
    return g.rows()


def falls():
    g = Grid(34, 40)
    g.rect(0, 4, 33, 33, 'p')
    g.poly([(0, 4), (6, 1), (14, 3), (22, 0), (33, 3), (33, 6), (0, 6)], 'G')
    for y in range(6, 34):
        for x in range(0, 34):
            if (x * 7 + y * 3) % 11 == 0 and g.get(x, y) == 'p':
                g.p(x, y, 'x')
    g.rect(12, 3, 21, 33, 'f')
    for y in range(3, 34):
        for x in range(12, 22):
            if (x + y * 2) % 5 == 0:
                g.p(x, y, 'w')
            elif (x + y) % 7 == 0:
                g.p(x, y, 'a')
    g.ellipse(17, 35, 16, 4, 'a'); g.ellipse(17, 34, 8, 2, 'w')
    g.outline('k')
    return g.rows()


def peak():
    g = Grid(46, 30)
    g.poly([(0, 29), (17, 2), (23, 6), (28, 1), (45, 29)], 'p')
    g.poly([(17, 2), (25, 18), (45, 29), (28, 1), (23, 6)], 'x')
    g.poly([(12, 11), (17, 2), (23, 6), (28, 1), (33, 9), (27, 8), (23, 11), (18, 8)], 'i')
    g.poly([(23, 6), (28, 1), (33, 9), (27, 8)], 'I')
    g.outline('k')
    return g.rows()


def windmill():
    g = Grid(32, 40)
    g.poly([(11, 14), (21, 14), (23, 39), (9, 39)], 'c')
    for y in range(14, 40):
        x = int(21 + (y - 14) * 2 / 25)
        g.p(x, y, 'C'); g.p(x - 1, y, 'C')
    g.poly([(10, 14), (16, 8), (22, 14)], 'm')
    g.rect(14, 32, 17, 39, 'M')
    g.rect(15, 20, 17, 22, 'u')
    cx, cy = 16, 12
    for dx, dy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
        for s in range(1, 13):
            g.p(cx + dx * s, cy + dy * s, 'M')
            if s > 3:
                g.p(cx + dx * s + dx, cy + dy * s, 'c')
    g.p(cx, cy, 'b')
    g.outline('k')
    return g.rows()


def dock():
    g = Grid(44, 18)
    g.rect(0, 6, 43, 8, 'v')
    for x in range(0, 44, 4):
        g.p(x, 7, 'm')
    for x in (2, 12, 22, 32, 41):
        g.rect(x, 3, x + 1, 17, 'M')
    g.rect(36, 0, 36, 5, 'M'); g.rect(35, 0, 37, 1, 'b'); g.p(36, 1, 'Y')
    g.rect(14, 4, 18, 5, 'd')
    g.outline('k')
    return g.rows()


def bridge():
    g = Grid(44, 22)
    for x in range(0, 44):
        y = int(10 - 7 * (1 - ((x - 21.5) / 21.5) ** 2))
        g.rect(x, y, x, y + 2, 'v')
        g.p(x, y, 'm')
        if x % 6 == 0:
            g.rect(x, y - 4, x, y - 1, 'M')
        g.p(x, y - 4, 'M')
    for x in (3, 40):
        g.rect(x, 10, x + 1, 21, 'M')
    g.outline('k')
    return g.rows()


add('lm_lighthouse', lighthouse(), kind='lighthouse', **LM)
add('lm_arch', arch(), kind='arch', **LM)
add('lm_fort', fort(), kind='fort', **LM)
add('lm_ruin', ruin(), kind='ruin', **LM)
add('lm_hut', hut(), kind='hut', **LM)
add('lm_market', market(), kind='market', **LM)
add('lm_falls', falls(), kind='falls', **LM)
add('lm_peak', peak(), kind='peak', **LM)
add('lm_windmill', windmill(), kind='windmill', **LM)
add('lm_dock', dock(), kind='dock', **LM)
add('lm_bridge', bridge(), kind='bridge', **LM)


# ---------------- output ----------------
def main():
    out = {'palette': PALETTE, 'sprites': SPRITES}
    js = '// Generated by tools/sprites.py. Edit the grids there, not here.\nexport const SPRITE_DATA = ' + json.dumps(out, indent=0) + ';\n'
    open(os.path.join(ROOT, 'src/sprite-data.js'), 'w').write(js)
    try:
        from PIL import Image
    except ImportError:
        print('Pillow missing: skipped PNG sheet')
        return
    os.makedirs(os.path.join(ROOT, 'assets/sprites'), exist_ok=True)
    scale, pad, maxw = 4, 4, 1024
    x = y = rowh = 0
    atlas = {}
    places = []
    for name, s in SPRITES.items():
        w, h = s['w'] * scale, s['h'] * scale
        if x + w > maxw:
            x, y, rowh = 0, y + rowh + pad, 0
        places.append((name, x, y))
        atlas[name] = {'x': x, 'y': y, 'w': w, 'h': h, 'scale': scale}
        x += w + pad
        rowh = max(rowh, h)
    img = Image.new('RGBA', (maxw, y + rowh), (0, 0, 0, 0))
    for name, ox, oy in places:
        s = SPRITES[name]
        for r, row in enumerate(s['rows']):
            for c, ch in enumerate(row):
                if ch == '.':
                    continue
                col = PALETTE[ch]
                rgb = tuple(int(col[i:i + 2], 16) for i in (1, 3, 5))
                for dy in range(scale):
                    for dx in range(scale):
                        img.putpixel((ox + c * scale + dx, oy + r * scale + dy), rgb + (255,))
    img.save(os.path.join(ROOT, 'assets/sprites/sheet.png'))
    json.dump(atlas, open(os.path.join(ROOT, 'assets/sprites/atlas.json'), 'w'), indent=1)
    print(f'{len(SPRITES)} sprites, palette {len(PALETTE)} colours')


main()
