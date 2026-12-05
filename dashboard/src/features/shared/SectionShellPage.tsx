import { AppShell } from '@/components/layout/AppShell';
import { Card, CardContent, EmptyState } from '@/components/ui';

export function SectionShellPage({
  title,
  subtitle,
  description,
}: {
  title: string;
  subtitle: string;
  description: string;
}) {
  return (
    <AppShell title={title} subtitle={subtitle}>
      <Card>
        <CardContent>
          <EmptyState title={title} subtitle={description} />
        </CardContent>
      </Card>
    </AppShell>
  );
}
