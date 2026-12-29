import { useLocalSearchParams } from 'expo-router';

import { LibraryPage } from '@/features/component-library/page';

export default function ComponentPage() {
  const {id} = useLocalSearchParams<{id: string}>();
  return <LibraryPage key={id} id={id} />;
}
