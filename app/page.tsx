import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import AdminDashboard from '@/components/AdminDashboard';
import {
  getCustomAmenities,
  getDeletedAmenityCategories,
} from '@/lib/amenities';
import { getAdminSession } from '@/lib/auth';
import { getDestinations } from '@/lib/destinations';
import { getProperties } from '@/lib/store';

export const instant = false;

export default async function AdminHomePage() {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    redirect('/login');
  }
  const [properties, destinations, customAmenities, deletedCategories] =
    await Promise.all([
      getProperties(false),
      getDestinations(),
      getCustomAmenities(),
      getDeletedAmenityCategories(),
    ]);
  return (
    <AdminDashboard
      initialProperties={properties}
      initialDestinations={destinations}
      initialCustomAmenities={customAmenities}
      initialDeletedCategories={deletedCategories}
      adminEmail={session.email}
    />
  );
}
