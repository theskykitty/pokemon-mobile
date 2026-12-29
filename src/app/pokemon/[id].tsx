import { useLocalSearchParams } from 'expo-router';

import { StackPage } from '@/components/page-stack';
import { PokemonProfile, ProfilePage } from '@/features/collector/catalog-profile';
import { getPokemon } from '@/features/collection/catalog-entities';

export default function PokemonRoute() {
  return <StackPage><PokemonPage /></StackPage>;
}

function PokemonPage() {
  const {id} = useLocalSearchParams<{id: string}>();
  const pokemon = getPokemon(Number(id));
  return pokemon ? <PokemonProfile key={pokemon.id} pokemon={pokemon} />
    : <ProfilePage showDock title="Pokémon" cards={[]} />;
}
