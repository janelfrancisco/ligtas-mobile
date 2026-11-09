import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image } from 'react-native';
import { colors } from '@/theme';

type ProfileAvatarProps = {
  photoURL?: string | null;
  size: number;
  iconSize: number;
  iconName?: 'person' | 'person-outline';
};

export function ProfileAvatar(props: ProfileAvatarProps) {
  return <ProfileAvatarContent key={props.photoURL || 'no-photo'} {...props} />;
}

function ProfileAvatarContent({ photoURL, size, iconSize, iconName = 'person-outline' }: ProfileAvatarProps) {
  const [failed, setFailed] = useState(false);

  return photoURL && !failed
    ? <Image source={{ uri: photoURL }} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityLabel="Profile picture" onError={() => setFailed(true)} />
    : <Ionicons name={iconName} size={iconSize} color={colors.primary} />;
}
