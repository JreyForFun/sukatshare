import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { hubsRepo } from '@sukatshare/db';
import { createStaffAction, removeStaffAction, updateHubAction } from '@/app/actions/admin';
import { HubForm } from '@/components/admin/hub-form';
import { StaffForm } from '@/components/admin/staff-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/lib/db';
import { requireRole } from '@/server/session';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('adminHubs'))('editTitle') };
}

export default async function HubAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(['admin'], `/admin/hubs/${id}`);
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await getDb();
  const hub = await hubsRepo.getHub(db, id);
  if (!hub) notFound();
  const staff = await hubsRepo.listStaff(db, id);
  const t = await getTranslations('adminHubs');
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <Link href="/admin/hubs" className="inline-flex min-h-touch items-center gap-1">
        <span aria-hidden="true">←</span> {t('back')}
      </Link>
      <section aria-labelledby="hub-edit" className="space-y-4">
        <h1 id="hub-edit" className="text-2xl font-bold">
          {hub.name}
        </h1>
        <HubForm action={updateHubAction.bind(null, hub.id)} hub={hub} />
      </section>
      <section aria-labelledby="hub-staff" className="space-y-4">
        <h2 id="hub-staff" className="text-xl font-bold">
          {t('staffTitle')}
        </h2>
        {staff.length === 0 ? (
          <p>{t('staffEmpty')}</p>
        ) : (
          <ul className="space-y-2">
            {staff.map((s) => (
              <li key={s.userId}>
                <Card className="flex flex-wrap items-center justify-between gap-2 p-3 sm:p-3">
                  <span>
                    <span className="block font-semibold">{s.name}</span>
                    <span className="block text-sm text-muted">{s.email}</span>
                  </span>
                  <form action={removeStaffAction.bind(null, hub.id, s.userId)}>
                    <Button type="submit" variant="ghost">
                      {t('removeStaff', { name: s.name })}
                    </Button>
                  </form>
                </Card>
              </li>
            ))}
          </ul>
        )}
        <Card className="space-y-4">
          <h3 className="text-lg font-bold">{t('addStaffTitle')}</h3>
          <StaffForm action={createStaffAction.bind(null, hub.id)} />
        </Card>
      </section>
    </div>
  );
}
