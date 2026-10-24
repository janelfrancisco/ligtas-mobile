import AboutScreen from '../(tabs)/about';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';

export default function OfficialAbout() {
  return <AboutScreen header={<BarangayOfficialHeader />} />;
}
