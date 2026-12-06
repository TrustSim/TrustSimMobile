import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BorderRadius, Colors, Spacing } from '../constants/theme';

export const PIN_LENGTH = 6;

const KEYPAD_ROWS: string[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['LEFT_SLOT', '0', 'BACKSPACE'],
];

interface PinKeypadSheetProps {
  visible: boolean;
  title: string;
  subtitle: string;
  value: string;
  stepInfo?: { current: number; total: number };
  loading?: boolean;
  loadingLabel?: string;
  error?: string | null;
  shakeKey?: number;
  canGoBack?: boolean;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onBack?: () => void;
  onClose: () => void;
  onDigit: (digit: string) => void;
  onBackspace: () => void;
}

export const PinKeypadSheet: React.FC<PinKeypadSheetProps> = ({
  visible,
  title,
  subtitle,
  value,
  stepInfo,
  loading = false,
  loadingLabel = 'Đang xác thực mã PIN…',
  error = null,
  shakeKey = 0,
  canGoBack = false,
  secondaryActionLabel,
  onSecondaryAction,
  onBack,
  onClose,
  onDigit,
  onBackspace,
}) => {
  const insets = useSafeAreaInsets();
  const shakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!shakeKey) return;
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  }, [shakeKey, shakeAnim]);

  const hasError = Boolean(error);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={loading ? undefined : onClose} />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.handle} />

          {/* Top Navigation Row */}
          <View style={styles.topRow}>
            <View style={styles.topSide}>
              {canGoBack && onBack ? (
                <TouchableOpacity
                  onPress={onBack}
                  disabled={loading}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Quay lại bước trước"
                >
                  <Ionicons name="arrow-back" size={22} color={Colors.navy} />
                </TouchableOpacity>
              ) : (
                <View style={styles.lockBadge}>
                  <MaterialCommunityIcons name="shield-lock" size={18} color={Colors.navy} />
                </View>
              )}
            </View>

            {stepInfo ? (
              <View style={styles.stepWrap}>
                <Text style={styles.stepLabel}>
                  Bước {stepInfo.current}/{stepInfo.total}
                </Text>
                <View style={styles.stepDots}>
                  {Array.from({ length: stepInfo.total }).map((_, idx) => {
                    const stepNum = idx + 1;
                    const done = stepNum < stepInfo.current;
                    const current = stepNum === stepInfo.current;
                    return (
                      <View
                        key={stepNum}
                        style={[
                          styles.stepBar,
                          done && styles.stepBarDone,
                          current && styles.stepBarCurrent,
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            ) : (
              <Text style={styles.brandTag}>SMART PIN · TRUSTSIM</Text>
            )}

            <View style={[styles.topSide, { alignItems: 'flex-end' }]}>
              <TouchableOpacity
                onPress={onClose}
                disabled={loading}
                style={styles.iconBtn}
                accessibilityRole="button"
                accessibilityLabel="Đóng"
              >
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Title & Subtitle */}
          <View style={styles.headingBox}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>

          {/* 6 Banking PIN Boxes */}
          <Animated.View
            style={[styles.pinRow, { transform: [{ translateX: shakeAnim }] }]}
            accessibilityLabel={`Đã nhập ${value.length} trên ${PIN_LENGTH} chữ số`}
          >
            {Array.from({ length: PIN_LENGTH }).map((_, index) => {
              const filled = index < value.length;
              const active = index === value.length && !loading;
              return (
                <View
                  key={index}
                  style={[
                    styles.pinBox,
                    filled && styles.pinBoxFilled,
                    active && styles.pinBoxActive,
                    hasError && styles.pinBoxError,
                  ]}
                >
                  {filled ? (
                    <View style={[styles.pinDot, hasError && styles.pinDotError]} />
                  ) : null}
                </View>
              );
            })}
          </Animated.View>

          {/* Feedback / Loading / Secondary Action */}
          <View style={styles.feedbackSlot}>
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={Colors.navy} />
                <Text style={styles.loadingText}>{loadingLabel}</Text>
              </View>
            ) : error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                {secondaryActionLabel && onSecondaryAction ? (
                  <TouchableOpacity onPress={onSecondaryAction} style={styles.secondaryLink}>
                    <Text style={styles.secondaryLinkText}>{secondaryActionLabel}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : secondaryActionLabel && onSecondaryAction ? (
              <TouchableOpacity onPress={onSecondaryAction} style={styles.secondaryLink}>
                <Text style={styles.secondaryLinkText}>{secondaryActionLabel}</Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.hintText}>Nhập đủ 6 chữ số để tự động tiếp tục</Text>
            )}
          </View>

          {/* Custom Banking Numeric Keypad 3x4 */}
          <View style={styles.keypad}>
            {KEYPAD_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.keypadRow}>
                {row.map((key) => {
                  if (key === 'LEFT_SLOT') {
                    if (canGoBack && onBack) {
                      return (
                        <Pressable
                          key={key}
                          disabled={loading}
                          onPress={onBack}
                          accessibilityRole="button"
                          accessibilityLabel="Quay lại"
                          style={({ pressed }) => [
                            styles.keyBtn,
                            styles.keyBtnGhost,
                            pressed && styles.keyBtnPressed,
                          ]}
                        >
                          <Text style={styles.keyActionText}>Quay lại</Text>
                        </Pressable>
                      );
                    }
                    return <View key={key} style={[styles.keyBtn, styles.keyBtnEmpty]} />;
                  }

                  if (key === 'BACKSPACE') {
                    const disabled = loading || value.length === 0;
                    return (
                      <Pressable
                        key={key}
                        disabled={disabled}
                        onPress={onBackspace}
                        accessibilityRole="button"
                        accessibilityLabel="Xóa một số"
                        style={({ pressed }) => [
                          styles.keyBtn,
                          styles.keyBtnGhost,
                          disabled && styles.keyBtnDisabled,
                          pressed && styles.keyBtnPressed,
                        ]}
                      >
                        <Ionicons
                          name="backspace-outline"
                          size={24}
                          color={disabled ? Colors.textLight : Colors.navy}
                        />
                      </Pressable>
                    );
                  }

                  return (
                    <Pressable
                      key={key}
                      disabled={loading || value.length >= PIN_LENGTH}
                      onPress={() => onDigit(key)}
                      accessibilityRole="button"
                      accessibilityLabel={`Số ${key}`}
                      style={({ pressed }) => [
                        styles.keyBtn,
                        pressed && styles.keyBtnPressed,
                        loading && styles.keyBtnDisabled,
                      ]}
                    >
                      <Text style={styles.keyDigit}>{key}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 22, 48, 0.48)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: Spacing.lg,
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D6DDE9',
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 38,
  },
  topSide: {
    width: 42,
    justifyContent: 'center',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.cloud1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    color: Colors.textMuted,
  },
  stepWrap: {
    alignItems: 'center',
    gap: 5,
  },
  stepLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.indigo,
  },
  stepDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stepBar: {
    width: 18,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
  },
  stepBarDone: {
    backgroundColor: Colors.success,
  },
  stepBarCurrent: {
    width: 28,
    backgroundColor: Colors.navy,
  },
  headingBox: {
    alignItems: 'center',
    marginTop: 12,
    paddingHorizontal: Spacing.sm,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.navy,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
  },
  pinRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 22,
  },
  pinBox: {
    width: 44,
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#DCE3F1',
    backgroundColor: '#F5F7FC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBoxActive: {
    borderColor: Colors.navy,
    backgroundColor: Colors.surface,
  },
  pinBoxFilled: {
    borderColor: '#9FB1DF',
    backgroundColor: Colors.cloud1,
  },
  pinBoxError: {
    borderColor: Colors.danger,
    backgroundColor: Colors.dangerLight,
  },
  pinDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.navy,
  },
  pinDotError: {
    backgroundColor: Colors.danger,
  },
  feedbackSlot: {
    minHeight: 46,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: Spacing.sm,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.navy,
  },
  errorBox: {
    alignItems: 'center',
    gap: 4,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.danger,
    textAlign: 'center',
  },
  hintText: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  secondaryLink: {
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  secondaryLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.indigo,
  },
  keypad: {
    gap: 10,
    paddingTop: 6,
    paddingBottom: 4,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 10,
  },
  keyBtn: {
    flex: 1,
    height: 56,
    borderRadius: BorderRadius.sm,
    backgroundColor: '#F4F6FC',
    borderWidth: 1,
    borderColor: '#E6ECF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyBtnGhost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  keyBtnEmpty: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  keyBtnPressed: {
    backgroundColor: '#DCE5FF',
    borderColor: '#B8C7F5',
    transform: [{ scale: 0.97 }],
  },
  keyBtnDisabled: {
    opacity: 0.45,
  },
  keyDigit: {
    fontSize: 23,
    fontWeight: '700',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
  },
  keyActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
});
