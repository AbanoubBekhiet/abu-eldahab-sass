import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import { ExternalLink, LocateFixed, MapPin } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { useBrandTheme } from '@/theme/BrandThemeProvider';

interface MapLocationPickerProps {
  latitude: number | null;
  longitude: number | null;
  onChange: (
    coords: { latitude: number; longitude: number },
    addressHint?: { area?: string; street?: string },
  ) => void;
  error?: string;
}

const DEFAULT_LAT = 30.0444;
const DEFAULT_LNG = 31.2357;

export function MapLocationPicker({
  latitude,
  longitude,
  onChange,
  error,
}: MapLocationPickerProps) {
  const palette = useBrandTheme();
  const [locating, setLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const activeLat = latitude ?? DEFAULT_LAT;
  const activeLng = longitude ?? DEFAULT_LNG;

  const mapHtml = useMemo(
    () => `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }</style>
</head>
<body>
<div id="map"></div>
<script>
  var map = L.map('map').setView([${activeLat}, ${activeLng}], 15);
  L.tileLayer('https://mt1.google.com/vt/lyrs=m&hl=ar&x={x}&y={y}&z={z}', {
    maxZoom: 20,
    attribution: 'Google Maps'
  }).addTo(map);
  var marker = L.marker([${activeLat}, ${activeLng}], { draggable: true }).addTo(map);
  function emitPick(latlng) {
    var payload = JSON.stringify({ type: 'MAP_PICK', lat: latlng.lat, lng: latlng.lng });
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(payload);
    } else if (window.parent) {
      window.parent.postMessage(payload, '*');
    }
  }
  map.on('click', function(e) {
    marker.setLatLng(e.latlng);
    emitPick(e.latlng);
  });
  marker.on('dragend', function() {
    emitPick(marker.getLatLng());
  });
</script>
</body>
</html>`,
    [activeLat, activeLng],
  );

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        lat?: number;
        lng?: number;
      };
      if (parsed.type === 'MAP_PICK' && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        onChange({
          latitude: Number(parsed.lat.toFixed(6)),
          longitude: Number(parsed.lng.toFixed(6)),
        });
        setStatusMessage(null);
      }
    } catch {
      // Ignore malformed messages
    }
  };

  const handleLocateCurrent = async () => {
    setLocating(true);
    setStatusMessage(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setStatusMessage('يرجى السماح بصلاحية الموقع لتحديد موقعك الحالي أو اختر من الخريطة.');
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const lat = Number(position.coords.latitude.toFixed(6));
      const lng = Number(position.coords.longitude.toFixed(6));

      let area: string | undefined;
      let street: string | undefined;
      try {
        const geocoded = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        const first = geocoded[0];
        if (first) {
          area = first.district ?? first.subregion ?? first.city ?? undefined;
          street = [first.streetNumber, first.street].filter(Boolean).join(' ') || undefined;
        }
      } catch {
        // Optional reverse geocode hint
      }

      onChange({ latitude: lat, longitude: lng }, { area, street });
    } catch {
      setStatusMessage('تعذر تحديد موقعك تلقائياً. تأكد من تشغيل الـ GPS أو انقر على الخريطة.');
    } finally {
      setLocating(false);
    }
  };

  const handleOpenGoogleMaps = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${activeLat},${activeLng}`;
    void Linking.openURL(url);
  };

  return (
    <View className="gap-2.5 rounded-xl border border-outline-subtle bg-surface p-3.5">
      <View className="flex-row items-center justify-between gap-2">
        <Pressable
          onPress={handleOpenGoogleMaps}
          accessibilityRole="button"
          accessibilityLabel="فتح الموقع في خرائط جوجل"
          className="min-h-[44px] flex-row items-center gap-1 px-1"
        >
          <ExternalLink size={14} color={palette.primary} />
          <Text className="font-label text-xs text-primary">خرائط جوجل</Text>
        </Pressable>

        <View className="flex-row items-center gap-1.5">
          <Text className="font-title text-sm text-on-surface">تحديد الموقع على الخريطة *</Text>
          <MapPin size={16} color={palette.primary} />
        </View>
      </View>

      <Pressable
        onPress={() => void handleLocateCurrent()}
        disabled={locating}
        accessibilityRole="button"
        accessibilityLabel="تحديد موقعي الحالي"
        className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-md border border-outline bg-mint-surface px-3 py-2"
      >
        {locating ? (
          <ActivityIndicator size="small" color={palette.onMintSurface} />
        ) : (
          <LocateFixed size={16} color={palette.onMintSurface} />
        )}
        <Text className="font-label text-xs text-on-mint-surface">تحديد موقعي الحالي (GPS)</Text>
      </Pressable>

      <View className="h-[220px] w-full overflow-hidden rounded-lg border border-outline-subtle bg-surface-subtle">
        {Platform.OS === 'web' ? (
          <iframe
            title="خريطة تحديد الموقع"
            srcDoc={mapHtml}
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html: mapHtml }}
            onMessage={handleWebViewMessage}
            javaScriptEnabled
            domStorageEnabled
            nestedScrollEnabled
            style={{ flex: 1 }}
          />
        )}
      </View>

      <Text className="font-body text-xs text-on-surface-muted text-right">
        {latitude !== null && longitude !== null
          ? `الموقع المحدد: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
          : 'اضغط على زر «تحديد موقعي الحالي» أو انقر/اسحب الدبوس على الخريطة.'}
      </Text>

      {statusMessage ? (
        <Text className="font-body text-xs text-error text-right">{statusMessage}</Text>
      ) : null}

      {error ? <Text className="font-body text-xs text-error text-right">{error}</Text> : null}
    </View>
  );
}
