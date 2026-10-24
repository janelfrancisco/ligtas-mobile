import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ProfileScreen } from '@/screens/ProfileScreen';

export default function OfficialProfile() {
  return <ProfileScreen header={<BarangayOfficialHeader />} />;
}
