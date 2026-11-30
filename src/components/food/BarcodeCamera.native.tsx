import { CameraView, useCameraPermissions } from 'expo-camera';
import { StyleSheet, Text, View } from 'react-native';

import { colors, F, radius, spacing } from '@/theme';
import { Button } from '../ui';

export const CAMERA_SCANNING = true;

/** expo-camera barcode scanner (EAN / UPC), bundled in Expo Go. */
export function BarcodeCamera({ onScanned, paused }: { onScanned: (code: string) => void; paused?: boolean }) {
  const [permission, request] = useCameraPermissions();
  if (!permission) return <View style={styles.frame} />;
  if (!permission.granted)
    return (
      <View style={[styles.frame, { padding: spacing.lg, gap: spacing.md }]}>
        <Text style={styles.text}>Allow camera access to scan barcodes.</Text>
        <Button label="Allow camera" icon="camera-outline" onPress={request} />
      </View>
    );
  return (
    <View style={styles.frame}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={paused ? undefined : ({ data }) => onScanned(data)}
      />
      <View style={styles.reticle} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 260, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, alignItems: 'center', justifyContent: 'center' },
  reticle: { width: '70%', height: 110, borderRadius: radius.md, borderWidth: 2, borderColor: colors.red },
  text: { color: colors.text, fontSize: 15, ...F.medium, textAlign: 'center' },
});
