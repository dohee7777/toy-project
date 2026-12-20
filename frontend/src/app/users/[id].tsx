import { useLocalSearchParams } from "expo-router";

import { ProfileScreen } from "@/features/my/MyProfileScreen";

// PF-01 다른 사람 프로필
export default function UserProfileRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileScreen userId={Number(id)} />;
}
