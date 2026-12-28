import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import AdminLogin from '@/components/AdminLogin';
import { getAdminSession } from '@/lib/auth';

export const instant = false;

export default async function LoginPage() {
  await connection();
  const session = await getAdminSession();
  if (session) {
    redirect('/');
  }
  return <AdminLogin />;
}
