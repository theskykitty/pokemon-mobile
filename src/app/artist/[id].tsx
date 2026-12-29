import { useLocalSearchParams } from 'expo-router';

import { StackPage } from '@/components/page-stack';
import { ArtistProfile, ProfilePage } from '@/features/collector/catalog-profile';
import { getArtist } from '@/features/collection/catalog-entities';

export default function ArtistRoute() {
  return <StackPage><ArtistPage /></StackPage>;
}

function ArtistPage() {
  const {id} = useLocalSearchParams<{id: string}>();
  const artist = getArtist(id);
  return artist ? <ArtistProfile key={artist.id} artist={artist} />
    : <ProfilePage title="Illustrator" cards={[]} />;
}
