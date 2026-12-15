import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

export interface PickedPhoto {
  uri: string;
  base64: string;
}

/** Opens the system photo picker and shrinks the choice to a light JPEG ready to upload. */
export async function pickPhoto(): Promise<PickedPhoto | null> {
  try {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    const asset = r.canceled ? null : r.assets[0];
    if (!asset) return null;
    const small = await manipulateAsync(asset.uri, [{ resize: { width: 1200 } }], {
      compress: 0.6,
      format: SaveFormat.JPEG,
      base64: true,
    });
    return small.base64 ? { uri: small.uri, base64: small.base64 } : null;
  } catch {
    Alert.alert('No se pudo abrir la foto', 'Inténtalo de nuevo.');
    return null;
  }
}
