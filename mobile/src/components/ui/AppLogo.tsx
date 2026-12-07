import { Image } from 'react-native';

interface AppLogoProps {
  size?: number;
  roundedClassName?: string;
}

export function AppLogo({ size = 40, roundedClassName = 'rounded-xl' }: AppLogoProps) {
  return (
    <Image
      source={require('../../../assets/images/app-logo.png')}
      style={{ width: size, height: size }}
      className={`border border-outline-subtle bg-white ${roundedClassName}`}
      resizeMode="cover"
      accessibilityLabel="شعار تطبيقي"
    />
  );
}
