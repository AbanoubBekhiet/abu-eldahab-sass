import { Linking } from 'react-native';

export function buildTelUrl(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export function buildWhatsAppUrl(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('01') && digits.length === 11) {
    // Normalize Egyptian local mobile format 01xxxxxxxxx -> 201xxxxxxxxx
    digits = `2${digits}`;
  }
  return `https://wa.me/${digits}`;
}

export function buildGoogleMapsUrl(params: {
  latitude?: number | null;
  longitude?: number | null;
  addressText?: string | null;
}): string | null {
  if (
    params.latitude !== null &&
    params.latitude !== undefined &&
    params.longitude !== null &&
    params.longitude !== undefined
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${params.latitude},${params.longitude}`;
  }
  const text = params.addressText?.trim();
  if (text) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
  }
  return null;
}

export async function openExternalUrl(url: string | null): Promise<boolean> {
  if (!url) return false;
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
