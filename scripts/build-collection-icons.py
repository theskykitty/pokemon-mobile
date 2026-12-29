"""Takes the shapes of collection icons out of the Material Symbols font that comes with expo-symbols (Apache 2.0).

Run from the project folder: python3 scripts/build-collection-icons.py
"""
import json
from fontTools.misc.transform import Transform
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FONT = 'node_modules/@expo-google-fonts/material-symbols/400Regular_Filled/MaterialSymbols_400Regular_Filled.ttf'
CODES = 'node_modules/expo-symbols/build/android/symbols.json'
OUT = 'src/features/collector/collection-icon-shapes.json'

# id, name in the font, label, more words to find it by. The first eight ids are already saved in collections.
ICONS = [
    ('heart-filled', 'favorite', 'Heart', 'love favorite'), ('star', 'star', 'Star', 'favorite rare'),
    ('zap', 'bolt', 'Lightning', 'electric thunder bolt'), ('feather', 'eco', 'Leaf', 'grass nature feather'),
    ('shield', 'shield', 'Shield', 'steel protect'), ('target', 'target', 'Target', 'goal aim'),
    ('tag', 'sell', 'Tag', 'price label sell'), ('book-open', 'menu_book', 'Book', 'pokedex read'),
    ('fire', 'local_fire_department', 'Fire', 'flame hot'), ('water', 'water_drop', 'Water', 'drop'),
    ('snow', 'ac_unit', 'Snow', 'ice cold'), ('moon', 'dark_mode', 'Moon', 'dark night'),
    ('sun', 'sunny', 'Sun', 'light day'), ('cloud', 'cloud', 'Cloud', 'sky weather'),
    ('wind', 'air', 'Wind', 'air flying'), ('waves', 'waves', 'Waves', 'sea water'),
    ('storm', 'cyclone', 'Storm', 'cyclone dragon'), ('mountain', 'landscape', 'Mountain', 'rock ground'),
    ('tree', 'forest', 'Forest', 'tree nature'), ('flower', 'local_florist', 'Flower', 'fairy plant'),
    ('paw', 'pets', 'Paw', 'animal pet'), ('rabbit', 'cruelty_free', 'Rabbit', 'animal bunny'),
    ('bug', 'bug_report', 'Bug', 'insect'), ('bird', 'raven', 'Bird', 'raven flying'),
    ('skull', 'skull', 'Skull', 'ghost poison'), ('egg', 'egg', 'Egg', 'baby easter'),
    ('eye', 'visibility', 'Eye', 'watch psychic'), ('brain', 'psychology', 'Mind', 'psychic brain'),
    ('swords', 'swords', 'Swords', 'fighting battle deck'), ('fist', 'sports_mma', 'Fight', 'fighting glove'),
    ('sparkles', 'auto_awesome', 'Sparkles', 'holo shiny magic'), ('flare', 'flare', 'Shine', 'holo shiny'),
    ('diamond', 'diamond', 'Diamond', 'gem rare valuable'), ('crown', 'crown', 'Crown', 'king best'),
    ('trophy', 'trophy', 'Trophy', 'win cup'), ('medal', 'workspace_premium', 'Medal', 'award graded'),
    ('cards', 'style', 'Cards', 'deck hand'), ('playing', 'playing_cards', 'Deck', 'cards play'),
    ('box', 'inventory_2', 'Box', 'storage sealed'), ('package', 'package_2', 'Package', 'sealed product'),
    ('gift', 'redeem', 'Gift', 'present'), ('bag', 'shopping_bag', 'Bag', 'shop buy'),
    ('swap', 'swap_horiz', 'Trade', 'swap exchange'), ('money', 'payments', 'Money', 'cash sell value'),
    ('piggy', 'savings', 'Savings', 'piggy bank money'), ('chart', 'monitoring', 'Chart', 'invest value growth'),
    ('folder', 'folder', 'Folder', 'files'), ('bookmark', 'bookmark', 'Bookmark', 'save'),
    ('flag', 'flag', 'Flag', 'country language'), ('globe', 'public', 'Globe', 'world language'),
    ('compass', 'explore', 'Compass', 'travel'), ('pin', 'location_on', 'Place', 'pin map travel'),
    ('home', 'home', 'Home', 'house'), ('lock', 'lock', 'Lock', 'keep vault'),
    ('key', 'key', 'Key', 'item'), ('time', 'schedule', 'Clock', 'vintage old time'),
    ('hourglass', 'hourglass_bottom', 'Hourglass', 'vintage old wait'), ('party', 'celebration', 'Party', 'celebration anniversary'),
    ('cake', 'cake', 'Cake', 'birthday celebration'), ('child', 'child_care', 'Child', 'childhood kids'),
    ('smile', 'mood', 'Smile', 'happy cute'), ('game', 'sports_esports', 'Game', 'console play'),
    ('dice', 'casino', 'Dice', 'luck play'), ('puzzle', 'extension', 'Puzzle', 'complete set'),
    ('palette', 'palette', 'Palette', 'art artist color'), ('brush', 'brush', 'Brush', 'art artist'),
    ('camera', 'photo_camera', 'Camera', 'photo'), ('music', 'music_note', 'Music', 'sound'),
    ('rocket', 'rocket_launch', 'Rocket', 'space team'), ('bulb', 'lightbulb', 'Idea', 'light bulb'),
    ('bell', 'notifications', 'Bell', 'alert'), ('school', 'school', 'School', 'trainer'),
]

font, codes = TTFont(FONT), json.load(open(CODES))
cmap, glyphs = font.getBestCmap(), font.getGlyphSet()
em = font['head'].unitsPerEm
out = []
for id_, name, label, words in ICONS:
    code = codes.get(name)
    glyph = cmap.get(code) if code else None
    if not glyph:
        print('missing', name)
        continue
    # Shapes that differ when filled have a second glyph.
    if f'{glyph}.fill' in glyphs:
        glyph = f'{glyph}.fill'
    bounds = BoundsPen(glyphs)
    glyphs[glyph].draw(bounds)
    x0, y0, x1, y1 = bounds.bounds
    # Centered in 24 x 24 by what is drawn, at the size the font gives it.
    s = 24 / em
    pen = SVGPathPen(glyphs, ntos=lambda n: f'{n:.2f}'.rstrip('0').rstrip('.'))
    glyphs[glyph].draw(TransformPen(pen, Transform(s, 0, 0, -s, 12 - s * (x0 + x1) / 2, 12 + s * (y0 + y1) / 2)))
    out.append({'name': id_, 'label': label, 'words': words, 'path': pen.getCommands()})
json.dump(out, open(OUT, 'w'), ensure_ascii=False, indent=1)
print(len(out), 'icons')
