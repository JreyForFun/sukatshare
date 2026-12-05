import Link from 'next/link';
import { Card } from '@/components/ui/card';

export interface LinkCard {
  href: string;
  title: string;
  body: string;
}

export function LinkCards({ links }: { links: readonly LinkCard[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {links.map((l) => (
        <li key={l.href}>
          <Card className="h-full">
            <Link href={l.href} className="text-lg font-bold">
              {l.title}
            </Link>
            <p className="mt-1 text-muted">{l.body}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}
