import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VerificationStatusBadge } from '../../components/trust/VerificationStatusBadge';
import { useAuth } from '../../context/AuthContext';
import { kycService } from '../../services/kycService';
import type { KycStatusDto } from '../../types';
import { BorderRadius, Colors, Shadows, Spacing } from '../../constants/theme';

export default function KycResultScreen() {
  const router = useRouter();
  useAuth();
  const [result, setResult] = useState<KycStatusDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const status = String(result?.verificationStatus ?? '').toUpperCase();
  const verified = status === 'VERIFIED' || status === '1';
  const rejected = status === 'REJECTED' || status === '2';
  const expired = status === 'EXPIRED' || status === '3' || (!!result?.reviewExpiresAt && !result.userConfirmedAt && Date.parse(result.reviewExpiresAt) <= nowMs);
  const draft = !!result?.reviewExpiresAt && !result.userConfirmedAt;
  const fullName = result?.reviewedData?.fullName || result?.fullName;
  const identityNumber = result?.reviewedData?.identityNumber || result?.identityNumber;
  const title = verified ? 'Đã xác thực danh tính' : rejected ? 'Hồ sơ chưa được chấp nhận' : expired ? 'Hồ sơ đã hết hạn' : draft ? 'Bạn chưa gửi xác nhận' : 'Cần nộp lại hồ sơ eKYC';
  useFocusEffect(useCallback(() => {
    let active = true;
    setNowMs(Date.now());
    setLoading(true); setError(''); setResult(null);
    kycService.getKycStatus().then(response => {
      if (!response.success || !response.data) throw new Error('Không tải được trạng thái hồ sơ.');
      if (active) {
        setNowMs(Date.now());
        setResult(response.data);
      }
    }).catch(() => { if (active) setError('Không tải được trạng thái. Vui lòng quay lại hồ sơ để kiểm tra.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []));

  useFocusEffect(
    useCallback(() => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => { });
    }, [])
  );

  return (
        <SafeAreaView edges={['top']} style={styles.safeArea}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Success Icon */}
            <View style={styles.celebrationCircle}>
              <MaterialCommunityIcons name={verified ? "shield-check" : "clock-outline"} size={56} color="#fff" />
            </View>

            <Text style={styles.title}>{loading ? "Đang kiểm tra trạng thái…" : error ? "Chưa kiểm tra được trạng thái" : title}</Text>
            {loading && <ActivityIndicator color={Colors.navy} />}
            {!!error && <Text accessibilityRole="alert" style={styles.subtitle}>{error}</Text>}
            <Text style={styles.subtitle}>
              {verified ? "Thông tin định danh đã được xác minh tự động bằng Amazon Rekognition." : rejected ? result?.rejectionReason || "Thông tin hoặc khuôn mặt chưa đạt điều kiện tự duyệt (≥ 80%). Vui lòng chụp lại rõ nét và nộp lại." : "Hệ thống hiện xác thực tự động (ngưỡng ≥ 80%). Vui lòng chụp lại ảnh CCCD và khuôn mặt để hoàn tất xác minh."}
            </Text>

        <VerificationStatusBadge
              status={verified ? "verified" : rejected ? "rejected" : "pending"}
              label={verified ? "Đã xác thực" : rejected ? "Chưa được chấp nhận" : "Chưa hoàn tất xác minh"}
              style={styles.badge}
            />

              {/* Thẻ chi tiết thông tin trích xuất */}
              <View style={styles.infoCard}>
                <Text style={styles.cardHeader}>Thông tin đã gửi</Text>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Họ và tên:</Text>
                  <Text style={styles.infoValBold}>{fullName || '—'}</Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Số CCCD định danh:</Text>
                  <Text style={styles.infoValBold}>
                    {identityNumber ? `•••• •••• ${identityNumber.slice(-4)}` : '—'}
                  </Text>
                </View>

                <View style={styles.divider} />

          </View>

            {/* Thẻ thông báo tài khoản sẵn sàng */}
            <View style={styles.pkiCard}>
              <View style={styles.pkiHeader}>
                <MaterialCommunityIcons name="check-decagram" size={20} color={Colors.success} />
                <Text style={styles.pkiTitle}>Trạng thái hồ sơ & chữ ký số</Text>
              </View>
              <Text style={styles.pkiDesc}>
                Định danh và chữ ký số là hai bước riêng. Để tham gia đấu giá và ký hợp đồng, bạn hãy thiết lập Mã PIN và Chữ ký số In-App trong mục Tài khoản.
              </Text>
        </View>

        {/* Nút hành động */}
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => router.replace('/(tabs)/account')}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="account-outline" size={20} color="#fff" />
          <Text style={styles.primaryBtnText}>Xem Hồ Sơ Tài Khoản</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={() => router.replace('/(tabs)')}
        activeOpacity={0.7}
        >
        <Text style={styles.secondaryBtnText}>Về Trang Chủ</Text>
      </TouchableOpacity>
    </ScrollView>
    </SafeAreaView >
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: Spacing.xl,
    alignItems: 'center',
    paddingBottom: Spacing.xxxl,
  },
  celebrationCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: Colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.navy,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  badge: {
    marginBottom: Spacing.lg,
  },
  infoCard: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  cardHeader: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs + 2,
  },
  infoLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  infoValBold: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.navy,
    fontFamily: 'monospace',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: Spacing.xs,
  },
  pkiCard: {
    width: '100%',
    backgroundColor: 'rgba(22, 163, 74, 0.06)',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(22, 163, 74, 0.18)',
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  pkiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: 4,
  },
  pkiTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.navy,
  },
  pkiDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
    primaryBtn: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: Colors.blue,
      borderRadius: BorderRadius.md,
      minHeight: 52,
      marginBottom: Spacing.sm,
    },
    primaryBtnText: {
      fontSize: 15,
      fontWeight: '800',
      color: '#fff',
    },
    secondaryBtn: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: BorderRadius.md,
      minHeight: 44,
    },
    secondaryBtnText: {
      fontSize: 14,
      fontWeight: '700',
      color: Colors.textSecondary,
    },
  });
