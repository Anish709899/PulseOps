import crypto from 'crypto';

export function createStatusSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24) || 'status';
  const suffix = crypto.randomBytes(4).toString('hex');
  return `${base}-${suffix}`;
}
