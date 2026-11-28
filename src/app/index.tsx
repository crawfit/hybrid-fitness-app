import { Redirect } from 'expo-router';

import { Loading } from '@/components/ui';
import { useSession } from '@/state';

/** Entry: route by session role. */
export default function Index() {
  const { ready, session } = useSession();
  if (!ready) return <Loading />;
  if (!session) return <Redirect href="/sign-in" />;
  return <Redirect href={session.role === 'coach' ? '/coach' : '/today'} />;
}
