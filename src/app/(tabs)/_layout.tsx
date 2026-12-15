import AppTabs from '@/components/app-tabs';
import { useMedReminders } from '@/features/care/hooks/use-med-reminders';

export default function TabsLayout() {
  useMedReminders();
  return <AppTabs />;
}
