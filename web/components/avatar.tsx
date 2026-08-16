import { initials } from '@/lib/format';

const colors = ['plum', 'teal', 'amber', 'blue'] as const;

export function Avatar({ name, size = 'md', online }: { name: string; size?: 'sm' | 'md' | 'lg'; online?: boolean }) {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  return <span className={`avatar ${size} ${colors[sum % colors.length]}`} aria-label={name}>{initials(name)}{online && <i />}</span>;
}
