import type { ImageSourcePropType } from 'react-native';

/**
 * Generated demo avatars (DiceBear "adventurer", see scripts/make-avatars.mjs).
 * With a real backend this becomes the profile photo URL.
 */
const AVATARS: Record<string, ImageSourcePropType> = {
  'coach-aj': require('../../assets/avatars/coach-aj.png'),
  'client-jordan': require('../../assets/avatars/client-jordan.png'),
  'client-maya': require('../../assets/avatars/client-maya.png'),
  'client-tom': require('../../assets/avatars/client-tom.png'),
  'client-priya': require('../../assets/avatars/client-priya.png'),
  'client-sam': require('../../assets/avatars/client-sam.png'),
  'client-leo': require('../../assets/avatars/client-leo.png'),
};

export function avatarFor(userId: string): ImageSourcePropType | undefined {
  return AVATARS[userId];
}
