'use client';

import { use } from 'react';
import TenantDetailPage from '@/pages-legacy/admin/tenants/TenantDetailPage';

export default function AdminTenantDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <TenantDetailPage tenantId={id} />;
}
