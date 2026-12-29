"""Build the bundled Pokédex from PokeAPI's data/v2/csv directory."""

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

source = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'src/features/collection/pokedex.json'


def rows(table):
    with (source / f'{table}.csv').open(encoding='utf-8', newline='') as stream:
        return list(csv.DictReader(stream))


def pretty(identifier):
    return identifier.replace('-', ' ').title()


def names(table):
    return {row['id']: pretty(row['identifier']) for row in rows(table)}


def english(table, key):
    return {row[key]: row['name'] for row in rows(table) if row['local_language_id'] == '9'}


species = rows('pokemon_species')
species_names = english('pokemon_species_names', 'pokemon_species_id')
region_names = names('regions')
region_by_generation = {row['id']: region_names[row['main_region_id']] for row in rows('generations')}
habitats = english('pokemon_habitat_names', 'pokemon_habitat_id')
types = names('types')
items = names('items')
moves = names('moves')
locations = names('locations') | english('location_names', 'location_id')
versions = names('versions') | english('version_names', 'version_id')
areas = {row['id']: row['location_id'] for row in rows('location_areas')}
triggers = names('evolution_triggers')

default_species = {row['id']: row['species_id'] for row in rows('pokemon') if row['is_default'] == '1'}
species_types = defaultdict(list)
for row in sorted(rows('pokemon_types'), key=lambda item: int(item['slot'])):
    dex = default_species.get(row['pokemon_id'])
    if dex and row['type_id'] in types:
        species_types[dex].append(types[row['type_id']])

encounters = defaultdict(lambda: defaultdict(set))
for row in rows('encounters'):
    dex = default_species.get(row['pokemon_id'])
    location = areas.get(row['location_area_id'])
    if dex and location and row['version_id'] in versions:
        encounters[dex][locations[location]].add(int(row['version_id']))


def evolution_label(rule):
    trigger = triggers.get(rule['evolution_trigger_id'], 'Special condition')
    parts = []
    if rule['minimum_level']:
        parts.append(f"Level {rule['minimum_level']}")
    if rule['trigger_item_id'] in items:
        parts.append(items[rule['trigger_item_id']])
    if rule['held_item_id'] in items:
        parts.append(f"holding {items[rule['held_item_id']]}")
    if rule['minimum_happiness']:
        parts.append('High friendship')
    if rule['minimum_affection']:
        parts.append('Affection')
    if rule['known_move_id'] in moves:
        parts.append(moves[rule['known_move_id']])
    if rule['known_move_type_id'] in types:
        parts.append(f"{types[rule['known_move_type_id']]}-type move")
    if rule['time_of_day']:
        parts.append(rule['time_of_day'].title())
    if rule['gender_id'] in ('1', '2'):
        parts.append('Female' if rule['gender_id'] == '1' else 'Male')
    if rule['location_id'] in locations:
        parts.append(locations[rule['location_id']])
    if rule['region_id'] in region_names:
        parts.append(region_names[rule['region_id']])
    if trigger == 'Trade':
        parts.insert(0, 'Trade')
    return ' · '.join(parts) or (trigger if trigger not in ('Level Up', 'Use Item', 'Other') else 'Special condition')


evolution = {}
for rule in sorted(rows('pokemon_evolution'), key=lambda row: (row['is_default'] == '1', int(row['version_group_id'] or 0))):
    label = evolution_label(rule)
    if label != 'Special condition' or rule['evolved_species_id'] not in evolution:
        evolution[rule['evolved_species_id']] = label

records = []
for entry in species:
    dex = entry['id']
    record = {
        'id': int(dex),
        'name': species_names.get(dex, pretty(entry['identifier'])),
        'slug': entry['identifier'],
        'types': species_types[dex],
        'region': region_by_generation.get(entry['generation_id']),
        'habitat': habitats.get(entry['habitat_id']),
        'parent': int(entry['evolves_from_species_id']) if entry['evolves_from_species_id'] else None,
        'evolution': evolution.get(dex),
    }
    if encounters[dex]:
        ranked = sorted(encounters[dex].items(), key=lambda item: (-max(item[1]), item[0]))
        record['locations'] = [
            [location, [versions[str(v)] for v in sorted(entries, reverse=True)[:3]]]
            for location, entries in ranked[:8]
        ]
    records.append({key: value for key, value in record.items() if value is not None})

output.write_text(json.dumps(records, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
print(f'Bundled {len(records)} Pokémon species.')
