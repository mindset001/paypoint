// Staff levels, each including the one below. Mirrors the guards in
// apps/api/src/modules/admin/admin.routes.js — the server is what enforces it.
export type StaffLevel = 'support' | 'finance' | 'admin';

export const staffLevel = (role?: string): StaffLevel | null =>
  role === 'admin' || role === 'developer' ? 'admin'
    : role === 'finance' ? 'finance'
      : role === 'support' ? 'support'
        : null;

const RANK: Record<StaffLevel, number> = { support: 1, finance: 2, admin: 3 };

export const atLeast = (role: string | undefined, needed: StaffLevel) => {
  const level = staffLevel(role);
  return !!level && RANK[level] >= RANK[needed];
};
