/**
 * Web / fallback: no in-app camera scanner. The Scan tab shows a manual barcode field instead.
 * (BarcodeCamera.native.tsx uses expo-camera on iOS / Android.)
 */
export const CAMERA_SCANNING = false;

export function BarcodeCamera(_props: { onScanned: (code: string) => void; paused?: boolean }) {
  return null;
}
