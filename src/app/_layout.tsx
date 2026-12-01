/* eslint-disable jshow/sort-import */

import '../global.css';

import { Stack, usePathname } from 'expo-router';

import { memo, useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ActivityIndicator
} from 'react-native';
import { ThemeProvider } from 'styled-components/native';

import { readPlan, usePlanState } from '../store/trust/repository';
import { useCommandFeedback } from '../appSupport/usePlanCommand';
import { useI18n } from '../i18n';
import { usePreviewConfig } from '../store';
import { appTheme } from '../theme';

import { usePreviewReadyMarker } from '../appSupport/usePreviewReadyMarker';
import { usePreviewRouteSync } from '../appSupport/usePreviewRouteSync';
import { useSkinStorageSync } from '../appSupport/useSkinStorageSync';

const styles = StyleSheet.create({
  loading: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  retry: { padding: 14, color: appTheme.color.accent },
  previewMarker: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0
  },
  root: {
    flex: 1,
    backgroundColor: appTheme.color.page
  }
});

/**
 * 故意留空：为将来根级路由参数预留稳定具名 props 位，避免路由膨胀时反复改写 `React.memo` 泛型。
 */
export interface IRootLayoutProps {}

/**
 * 根 Stack 布局：协调预览跳转与截图就绪标记。
 *
 * @returns 已 memo 的根布局元素。
 */
const RootLayout = memo<IRootLayoutProps>(() => {
  const pathname = usePathname();
  const preview = usePreviewConfig();

  const plan = usePlanState();
  const { getMessage, locale } = useI18n();
  const message = useCommandFeedback(state => state.message);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    void readPlan().catch(() => {
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, [attempt]);

  usePreviewRouteSync({
    pathname,
    enabled: preview.enabled && !!plan,
    route: preview.route
  });
  useSkinStorageSync();
  usePreviewReadyMarker({
    pathname,
    enabled: preview.enabled && !!plan,
    locale
  });

  if (!plan)
    return (
      <View style={[styles.root, styles.loading]}>
        {failed ? (
          <>
            <Text accessibilityRole="alert">
              {getMessage('storage.openFailed')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setAttempt(n => n + 1)}
            >
              <Text style={styles.retry}>{getMessage('storage.retry')}</Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    );

  return (
    <View style={styles.root}>
      {preview.enabled ? (
        <View nativeID="preview-ready-marker" style={styles.previewMarker} />
      ) : null}
      <ThemeProvider theme={appTheme}>
        {message ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => useCommandFeedback.setState({ message: null })}
          >
            <Text accessibilityRole="alert" style={styles.retry}>
              {message === 'stale'
                ? getMessage('storage.stale')
                : getMessage('storage.saveFailed')}
            </Text>
          </Pressable>
        ) : null}
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="welcome" />
          <Stack.Screen name="report" />
          <Stack.Screen name="(tabs)" />
        </Stack>
      </ThemeProvider>
    </View>
  );
});

RootLayout.displayName = 'RootLayout';

export default RootLayout;
