import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { SheetHeader } from '@/components/care/sheet-header';
import { Image } from '@/components/image';
import { T } from '@/components/t';
import { useBearer } from '@/features/care/hooks/use-bearer';
import { API_URL } from '@/lib/auth';

export default function ReceiptScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const token = useBearer();
  return (
    <View className="flex-1 gap-4 bg-background px-5 pt-safe-offset-2 pb-safe-offset-4">
      <SheetHeader title="Recibo" />
      {token && key ? (
        <Image
          source={{
            uri: `${API_URL}/care/files/${key}`,
            headers: { Authorization: `Bearer ${token}` },
          }}
          className="flex-1 rounded-3xl bg-surface-secondary"
          contentFit="contain"
          transition={150}
        />
      ) : (
        <T className="text-sm text-muted">Cargando el recibo…</T>
      )}
    </View>
  );
}
