import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View, type ImageResizeMode, type ImageStyle, type StyleProp } from 'react-native';
import { apiClient } from '../services/apiClient';
import { Colors } from '../constants/theme';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(n >> 18) & 63];
    out += BASE64_CHARS[(n >> 12) & 63];
    out += i + 1 < bytes.length ? BASE64_CHARS[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? BASE64_CHARS[n & 63] : '=';
  }
  return out;
}

type Props = {
  uri: string;
  fallbackUri?: string;
  style?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
  accessibilityLabel?: string;
};

export function AuthorizedImage({ uri, fallbackUri, style, resizeMode = 'cover', accessibilityLabel }: Props) {
  const isLocal = !uri || uri.startsWith('file:') || uri.startsWith('content:') || uri.startsWith('data:') || uri.startsWith('asset:');
  const [resolvedUri, setResolvedUri] = useState<string | null>(isLocal ? uri : null);
  const [loading, setLoading] = useState(!isLocal);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isLocal) {
      setResolvedUri(uri);
      setLoading(false);
      setFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFailed(false);
    setResolvedUri(null);

    apiClient
      .get<ArrayBuffer>(uri, { responseType: 'arraybuffer', timeout: 30000 })
      .then((res) => {
        if (cancelled) return;
        const ctHeader = (res.headers?.['content-type'] || res.headers?.['Content-Type'] || 'image/jpeg') as string;
        const contentType = ctHeader.split(';')[0].trim() || 'image/jpeg';
        const base64 = arrayBufferToBase64(res.data);
        setResolvedUri(`data:${contentType};base64,${base64}`);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        if (fallbackUri && fallbackUri !== uri && !fallbackUri.includes('localhost')) {
          setResolvedUri(fallbackUri);
        } else {
          setFailed(true);
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [uri, fallbackUri, isLocal]);

  if (loading) {
    return (
      <View style={[styles.placeholder, style]}>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  if (failed || !resolvedUri) {
    return (
      <View style={[styles.placeholder, style]}>
        <Text style={styles.errorText}>Lỗi tải ảnh</Text>
      </View>
    );
  }

  return (
    <Image
      accessibilityLabel={accessibilityLabel}
      source={{ uri: resolvedUri }}
      style={style}
      resizeMode={resizeMode}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: Colors.cloud1 ?? '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  errorText: {
    fontSize: 10,
    color: Colors.danger ?? '#dc2626',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
});
