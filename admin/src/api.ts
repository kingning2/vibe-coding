import type { DashboardData } from './types';

export async function fetchDashboard(): Promise<DashboardData> {
  const res = await fetch('/api/dashboard', { cache: 'no-store' });
  if (!res.ok) {
    let detail = '';
    try {
      const body = (await res.json()) as { error?: string };
      detail = body?.error || '';
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail || `加载失败（HTTP ${res.status}）`);
  }
  return (await res.json()) as DashboardData;
}
