const STORAGE_PREFIX = 'dga_rl_';

export function checkCooldown(actionKey: string, cooldownMs: number): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + actionKey);
    if (!raw) return 0;
    const last = Number(raw);
    const remaining = last + cooldownMs - Date.now();
    return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
  } catch {
    return 0;
  }
}

export function stampCooldown(actionKey: string): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + actionKey, String(Date.now()));
  } catch {
    // ignore storage limits
  }
}
