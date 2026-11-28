import { ProgressView } from '@/components/ProgressView';
import { Screen } from '@/components/ui';
import { useUserId } from '@/state';

export default function ProgressScreen() {
  const uid = useUserId();
  return (
    <Screen stackTitle="Progress">
      <ProgressView clientId={uid} />
    </Screen>
  );
}
