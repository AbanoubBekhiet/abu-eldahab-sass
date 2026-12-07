import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '@/components/ui/AppButton';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Mobile AppErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView className="flex-1 items-center justify-center bg-surface px-6">
          <View className="w-full max-w-[360px] items-center gap-4 rounded-2xl border border-outline-subtle bg-surface-card p-6">
            <Text className="font-headline text-lg text-on-surface text-center">
              حدث خطأ غير متوقع
            </Text>
            <Text className="font-body text-sm leading-6 text-on-surface-muted text-center">
              واجه التطبيق مشكلة مؤقتة أثناء العرض ولن تتأثر بياناتك. اضغط لإعادة المحاولة.
            </Text>
            <AppButton
              label="إعادة المحاولة"
              onPress={() => this.setState({ hasError: false })}
              fullWidth
            />
          </View>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}
