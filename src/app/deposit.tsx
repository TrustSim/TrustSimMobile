import React, { useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../components/Header';
import { ReceiptScreen } from '../components/trust/ReceiptScreen';
import type { ReceiptData } from '../components/trust/ReceiptScreen';
import { VietQrPaymentView } from '../components/VietQrPaymentView';
import { BorderRadius, Colors, Spacing } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../services/apiClient';
import { walletService } from '../services/walletService';
import { DepositResponseDto } from '../types';

export default function DepositScreen() {
  const router = useRouter();
  const { wallet, refreshWallet } = useAuth();

  const [amount, setAmount] = useState<string>('');
  const requestKey = useRef<string | null>(null);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // States: 'input' | 'qr' | 'receipt'
  const [depositResult, setDepositResult] = useState<DepositResponseDto | null>(null);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);

  const quickAmounts = [100000, 200000, 500000, 1000000, 2000000, 5000000];

  const availableBal = wallet?.availableBalance ?? 0;
  const walletLocked = wallet?.walletStatus === 'LOCKED';

  const changeAmount = (value: string) => {
    setAmount(value.replace(/[^0-9]/g, ''));
    requestKey.current = null;
    setError(null);
  };
  const revealInput = (target: number) => {
    setTimeout(() => scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(target, 32, true), 300);
  };

  const handleCreateVietQr = async () => {
    const numAmount = parseInt(amount.replace(/[^0-9]/g, ''), 10);
    if (loading) return;
    if (!Number.isSafeInteger(numAmount) || numAmount < 10000 || numAmount > 500000000) {
      setError('Nhập số tiền từ 10.000 ₫ đến 500.000.000 ₫.');
      return;
    }

    if (walletLocked) {
      setError('Ví đang bị khóa, không thể tạo yêu cầu nạp tiền.');
      return;
    }

    Keyboard.dismiss();
    setError(null);
    setLoading(true);
    try {
      requestKey.current ??= `DEP_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const res = await walletService.deposit({
        amount: numAmount,
        idempotencyKey: requestKey.current,
      });

      if (res.success && res.data) {
        setDepositResult(res.data);
      } else {
        throw new Error(res.message || 'Không thể tạo mã VietQR');
      }
    } catch (err: any) {
      setError(extractErrorMessage(err, 'Lỗi tạo yêu cầu nạp tiền'));
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = async () => {
    await refreshWallet();
    const numAmount = depositResult?.amount || parseInt(amount.replace(/[^0-9]/g, ''), 10) || 0;
    setReceiptData({
      type: 'success',
      title: 'Nạp Tiền Thành Công',
      amountDisplay: `+ ${numAmount.toLocaleString('vi-VN')} ₫`,
      description: 'Số dư khả dụng trong ví của bạn đã được cập nhật thành công.',
      details: [
        { label: 'Phương thức', value: 'VietQR Napas 24/7' },
        { label: 'Nội dung', value: depositResult?.transferContent || '—' },
        { label: 'Trạng thái', value: 'Đã hạch toán' },
      ],
      referenceId: depositResult?.transactionCode,
      timestamp: new Date().toISOString(),
      nextSteps: [
        'Số tiền khả dụng ngay để đặt cọc đấu giá SIM.',
        'Bạn có thể kiểm tra biến động số dư trong phần Sao kê ví.',
      ],
    });
  };

  // Receipt screen shown upon payment completion
  if (receiptData) {
    return (
      <ReceiptScreen
        data={receiptData}
        onDone={() => {
          router.replace('/(tabs)/wallet');
        }}
        doneLabel="Về Ví Tiền"
      />
    );
  }

  const numAmount = parseInt(amount.replace(/[^0-9]/g, ''), 10) || 0;
  const amountValid = numAmount >= 10000 && numAmount <= 500000000 && !walletLocked;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View pointerEvents="none" style={styles.cloudGlow} />
      <Header
        title={depositResult ? 'Thanh Toán VietQR' : 'Nạp Tiền Vào Ví'}
        showBack
        onBack={() => {
          if (depositResult) {
            setDepositResult(null);
          } else {
            router.back();
          }
        }}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {depositResult ? (
            /* Live VietQR Payment Screen */
            <VietQrPaymentView
              depositData={depositResult}
              onSuccess={handlePaymentSuccess}
              onRetry={() => { requestKey.current = null; setDepositResult(null); }}
              onClose={async () => {
                await refreshWallet();
                router.back();
              }}
            />
          ) : (
            /* Deposit Form */
            <View>
              <View style={styles.balancePanel}>
                <Text style={styles.balanceCaption}>Số dư khả dụng</Text>
                <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{availableBal.toLocaleString('vi-VN')} ₫</Text>
                <Text style={styles.balanceHint}>{walletLocked ? 'Ví đang bị khóa, không thể tạo yêu cầu nạp.' : 'Tiền được cộng sau khi ngân hàng xác nhận chuyển khoản.'}</Text>
              </View>

              {/* Payment Method Selector */}
              <View style={styles.methodCard}>
                <View style={styles.methodHeader}>
                  <View style={styles.methodIconBox}>
                    <MaterialCommunityIcons name="qrcode-scan" size={24} color={Colors.navy} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.methodTitleRow}>
                      <Text style={styles.methodTitle}>Chuyển khoản VietQR</Text>
                    </View>
                    <Text style={styles.methodDesc}>Tạo mã QR với đúng số tiền và nội dung chuyển khoản.</Text>
                  </View>
                </View>
              </View>

              {/* Amount Input */}
              <View style={styles.inputCard}>
                <Text style={styles.inputLabel}>Số tiền nạp</Text>

                <View style={styles.amountInputRow}>
                  <TextInput
                    style={styles.amountInput}
                    value={numAmount > 0 ? numAmount.toLocaleString('vi-VN') : ''}
                    onChangeText={changeAmount}
                    onFocus={(event) => revealInput(event.nativeEvent.target)}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={15}
                  />
                  <Text style={styles.inputCurrency}>₫</Text>
                </View>
                <Text style={styles.amountHint}>Từ 10.000 ₫ đến 500.000.000 ₫ mỗi lần.</Text>

                {error ? (
                  <View style={styles.errorBox}>
                    <MaterialCommunityIcons name="alert-circle-outline" size={14} color={Colors.danger} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                {/* Quick Select Buttons */}
                <Text style={styles.quickLabel}>Chọn nhanh số tiền:</Text>
                <View style={styles.quickGrid}>
                  {quickAmounts.map((q) => {
                    const isSelected = numAmount === q;
                    return (
                      <TouchableOpacity
                        key={q}
                        style={[styles.quickBtn, isSelected && styles.quickBtnSelected]}
                        onPress={() => changeAmount(q.toString())}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.quickBtnText, isSelected && styles.quickBtnTextSelected]}>
                          {(q / 1000).toLocaleString('vi-VN')}k
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Security Banner */}
              <View style={styles.securityBox}>
                <MaterialCommunityIcons name="shield-check-outline" size={18} color={Colors.blue} />
                <Text style={styles.securityText}>
                  Chỉ chuyển đúng số tiền và nội dung trên mã QR. Yêu cầu nạp sẽ hết hạn theo thời gian hiển thị ở bước tiếp theo.
                </Text>
              </View>

              {/* Action Button */}
              <TouchableOpacity
                style={[styles.submitBtn, (loading || !amountValid) && styles.submitBtnDisabled]}
                onPress={handleCreateVietQr}
                disabled={loading || !amountValid}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Tạo mã VietQR nạp tiền"
              >
                <MaterialCommunityIcons name="qrcode" size={20} color="#fff" />
                <Text style={styles.submitBtnText}>
                  {loading
                    ? 'Đang tạo mã...'
                    : `Tạo QR nạp ${numAmount > 0 ? numAmount.toLocaleString('vi-VN') + ' ₫' : 'tiền'}`}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F8FD',
  },
  cloudGlow: {
    position: 'absolute', top: 60, right: -90, width: 280, height: 280,
    borderRadius: 140, backgroundColor: '#DFE5FF', opacity: 0.78,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 120,
    flexGrow: 1,
  },
  balancePanel: {
    backgroundColor: Colors.navy,
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
  },
  balanceCaption: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '600' },
  balanceValue: {
    color: '#FFFFFF', fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  balanceHint: { color: 'rgba(255,255,255,0.68)', fontSize: 12, lineHeight: 18, marginTop: 10 },
  methodCard: {
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  methodHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  methodIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EEF1FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4,
  },
  methodTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.navy,
  },
  badgeAuto: {
    backgroundColor: Colors.successLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeAutoText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.success,
  },
  methodDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 16,
  },
  inputCard: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
    marginBottom: Spacing.xs,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: Colors.indigo,
    paddingBottom: Spacing.xs,
    marginBottom: Spacing.md,
  },
  amountInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: '800',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
    padding: 0,
  },
  inputCurrency: {
    fontSize: 22,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  amountHint: { fontSize: 12, color: Colors.textSecondary, marginBottom: 14 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.dangerLight,
    borderRadius: 6,
    padding: Spacing.xs + 2,
    marginBottom: Spacing.sm,
  },
  errorText: {
    fontSize: 12,
    color: Colors.danger,
    fontWeight: '600',
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  quickBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 4,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBtnSelected: {
    borderColor: Colors.indigo,
    backgroundColor: '#EEF1FF',
  },
  quickBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
  },
  quickBtnTextSelected: {
    color: Colors.navy,
  },
  securityBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs + 2,
    marginBottom: Spacing.xl,
  },
  securityText: {
    fontSize: 12,
    color: Colors.textSecondary,
    flex: 1,
    lineHeight: 17,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.navy,
    borderRadius: 14,
    minHeight: 52,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fff',
  },
});
