import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../components/Header';
import { ReceiptScreen } from '../components/trust/ReceiptScreen';
import type { ReceiptData } from '../components/trust/ReceiptScreen';
import { SecureReviewSheet } from '../components/trust/SecureReviewSheet';
import type { ReviewItem } from '../components/trust/SecureReviewSheet';
import { BorderRadius, Colors, Spacing } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../services/apiClient';
import { BiometricService } from '../services/biometricService';
import { walletService } from '../services/walletService';

export default function WithdrawScreen() {
  const router = useRouter();
  const { wallet, refreshWallet, profile } = useAuth();

  const [amount, setAmount] = useState<string>('');
  const [bankCode, setBankCode] = useState<string>('');
  const [bankName, setBankName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolderName, setAccountHolderName] = useState<string>('');
  const [otherBank, setOtherBank] = useState(false);
  const requestKey = useRef<string | null>(null);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (profile?.fullName && !accountHolderName) {
      setAccountHolderName(profile.fullName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase());
    }
  }, [profile?.fullName, accountHolderName]);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Modal and receipt states
  const [showReview, setShowReview] = useState<boolean>(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);

  useFocusEffect(useCallback(() => {
    refreshWallet();
  }, [refreshWallet]));

  const bankOptions = [
    { code: 'MB', name: 'MB Bank', fullName: 'Ngân hàng TMCP Quân Đội' },
    { code: 'VCB', name: 'Vietcombank', fullName: 'Ngân hàng Ngoại Thương' },
    { code: 'TCB', name: 'Techcombank', fullName: 'Ngân hàng Kỹ Thương' },
    { code: 'STB', name: 'Sacombank', fullName: 'Ngân hàng Sài Gòn Thương Tín' },
    { code: 'BIDV', name: 'BIDV', fullName: 'Ngân hàng Đầu tư & Phát triển' },
    { code: 'CTG', name: 'Vietinbank', fullName: 'Ngân hàng Công Thương' },
  ];

  const availableBal = wallet?.availableBalance ?? 0;
  const numAmount = parseInt(amount.replace(/[^0-9]/g, ''), 10) || 0;
  const walletActive = wallet?.walletStatus === 'ACTIVE';
  const amountValid = numAmount >= 50000 && numAmount <= 100000000 && numAmount <= availableBal;
  const updateField = (setter: (value: string) => void, value: string) => {
    setter(value);
    requestKey.current = null;
    setError(null);
  };
  const revealInput = (target: number) => {
    setTimeout(() => scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(target, 32, true), 300);
  };

  const handleOpenReview = () => {
    if (!Number.isSafeInteger(numAmount) || numAmount < 50000 || numAmount > 100000000) {
      setError('Nhập số tiền từ 50.000 ₫ đến 100.000.000 ₫ mỗi lần.');
      return;
    }
    if (!walletActive) {
      setError('Ví chưa ở trạng thái hoạt động, không thể rút tiền.');
      return;
    }
    if (numAmount > availableBal) {
      setError('Số dư khả dụng không đủ để thực hiện giao dịch.');
      return;
    }
    if (!/^[A-Za-z0-9]{6,30}$/.test(accountNumber.trim())) {
      setError('Số tài khoản phải có 6–30 ký tự chữ hoặc số.');
      return;
    }
    if (!/^[A-Za-z0-9_-]{2,20}$/.test(bankCode) || !bankName.trim()) {
      setError('Vui lòng chọn hoặc nhập ngân hàng nhận tiền.');
      return;
    }
    if (!/^[A-Za-z ]{2,150}$/.test(accountHolderName.trim())) {
      setError('Tên chủ tài khoản phải viết hoa không dấu, chỉ gồm chữ và khoảng trắng.');
      return;
    }
    Keyboard.dismiss();
    setError(null);
    setShowReview(true);
  };

  const handleConfirmWithdraw = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const bioResult = await BiometricService.authenticate(
        `Xác nhận rút ${numAmount.toLocaleString('vi-VN')} ₫`
      );
      if (!bioResult.success) {
        setError(bioResult.error || 'Xác thực thiết bị không thành công');
        setShowReview(false);
        return;
      }

      requestKey.current ??= `WTH_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const res = await walletService.withdraw({
        amount: numAmount,
        destinationBankCode: bankCode,
        destinationBankName: bankName,
        destinationAccountNumber: accountNumber.trim(),
        destinationAccountHolderName: accountHolderName.trim().toUpperCase(),
        idempotencyKey: requestKey.current,
      });

      setShowReview(false);

      if (res.success && res.data) {
        await refreshWallet();
        const completed = res.data.transactionStatus === 'COMPLETED' || res.data.status === 'COMPLETED';
        setReceiptData({
          type: completed ? 'success' : 'pending',
          title: completed ? 'Giao Dịch Đã Hoàn Tất' : 'Yêu Cầu Rút Đã Tiếp Nhận',
          amountDisplay: `- ${(res.data.amount ?? numAmount).toLocaleString('vi-VN')} ₫`,
          description: completed
            ? 'Lệnh rút đã được hệ thống ghi nhận hoàn tất. Kênh chi hộ ngân hàng hiện đang ở chế độ mô phỏng.'
            : 'Yêu cầu đang xử lý. Theo dõi trạng thái trong lịch sử giao dịch ví.',
          details: [
            { label: 'Ngân hàng thụ hưởng', value: res.data.destinationBankName || bankName },
            { label: 'Tài khoản nhận', value: res.data.destinationAccountNumberMasked || `••••${accountNumber.slice(-4)}` },
            { label: 'Chủ tài khoản', value: res.data.destinationAccountHolderName || accountHolderName.toUpperCase() },
            { label: 'Trạng thái', value: completed ? 'Hoàn tất trên hệ thống' : 'Đang xử lý' },
          ],
          referenceId: res.data.transactionCode,
          timestamp: res.data.completedAt || res.data.createdAt || new Date().toISOString(),
          nextSteps: [
            'Kiểm tra biến động số dư trong lịch sử giao dịch ví.',
          ],
        });
      } else {
        throw new Error(res.message || 'Lỗi khi rút tiền');
      }
    } catch (err: any) {
      setError(extractErrorMessage(err, 'Lỗi rút tiền'));
      setShowReview(false);
    } finally {
      setLoading(false);
    }
  };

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

  const reviewItems: ReviewItem[] = [
    { label: 'Số tiền rút', value: `${numAmount.toLocaleString('vi-VN')} ₫`, prominent: true },
    { label: 'Ngân hàng nhận', value: bankName },
    { label: 'Tài khoản nhận', value: accountNumber, masked: true },
    { label: 'Tên người nhận', value: accountHolderName.toUpperCase() },
    { label: 'Số dư dự kiến còn', value: `${Math.max(0, availableBal - numAmount).toLocaleString('vi-VN')} ₫` },
  ];

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View pointerEvents="none" style={styles.cloudGlow} />
      <Header title="Rút Tiền Về Ngân Hàng" showBack onBack={() => router.back()} />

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
          <View style={styles.balancePanel}>
            <Text style={styles.balanceCaption}>Số dư khả dụng để rút</Text>
            <Text style={styles.balanceValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>{availableBal.toLocaleString('vi-VN')} ₫</Text>
            <Text style={styles.balanceHint}>{walletActive ? 'Giới hạn mỗi lệnh: 50.000–100.000.000 ₫' : 'Ví chưa ở trạng thái hoạt động, không thể rút tiền.'}</Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.fieldLabel}>Số tiền rút</Text>
            <View style={styles.amountInputRow}>
              <TextInput
                style={styles.amountInput}
                value={numAmount > 0 ? numAmount.toLocaleString('vi-VN') : ''}
                onChangeText={(val) => updateField(setAmount, val.replace(/[^0-9]/g, ''))}
                onFocus={(event) => revealInput(event.nativeEvent.target)}
                placeholder="0"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                maxLength={15}
              />
              <Text style={styles.inputCurrency}>₫</Text>
            </View>
            {availableBal >= 50000 && <TouchableOpacity
              style={styles.withdrawAllBtn}
              onPress={() => updateField(setAmount, Math.min(availableBal, 100000000).toString())}
              activeOpacity={0.7}
            >
              <Text style={styles.withdrawAllText}>Rút tối đa {Math.min(availableBal, 100000000).toLocaleString('vi-VN')} ₫</Text>
            </TouchableOpacity>}
          </View>

          {/* Bank selector */}
          <View style={styles.formCard}>
            <Text style={styles.fieldLabel}>Ngân hàng nhận tiền</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bankGrid} keyboardShouldPersistTaps="handled">
              {bankOptions.map((b) => {
                const isSelected = bankCode === b.code;
                return (
                  <TouchableOpacity
                    key={b.code}
                    style={[styles.bankOption, isSelected && styles.bankOptionSelected]}
                    onPress={() => {
                      updateField(setBankCode, b.code);
                      setBankName(b.name);
                      setOtherBank(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.bankCodeText, isSelected && styles.bankCodeTextSelected]}>
                      {b.code}
                    </Text>
                    <Text style={styles.bankNameText} numberOfLines={1}>{b.name}</Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={[styles.bankOption, otherBank && styles.bankOptionSelected]}
                onPress={() => { updateField(setBankCode, ''); setBankName(''); setOtherBank(true); }}
              >
                <Text style={styles.bankCodeText}>Khác</Text>
              </TouchableOpacity>
            </ScrollView>
            {otherBank && (
              <View style={styles.otherBankFields}>
                <Text style={styles.fieldLabel}>Mã ngân hàng</Text>
                <TextInput
                  style={styles.otherBankInput}
                  value={bankCode}
                  onChangeText={(val) => updateField(setBankCode, val.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="VD: ACB"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="characters"
                  maxLength={20}
                  onFocus={(event) => revealInput(event.nativeEvent.target)}
                />
                <Text style={styles.fieldLabel}>Tên ngân hàng</Text>
                <TextInput
                  style={styles.otherBankInput}
                  value={bankName}
                  onChangeText={(val) => updateField(setBankName, val)}
                  placeholder="Tên ngân hàng nhận tiền"
                  placeholderTextColor={Colors.textMuted}
                  maxLength={150}
                  onFocus={(event) => revealInput(event.nativeEvent.target)}
                />
              </View>
            )}

            {/* Account number */}
            <Text style={[styles.fieldLabel, { marginTop: Spacing.md }]}>Số tài khoản</Text>
            <View style={styles.inputBox}>
              <MaterialCommunityIcons name="credit-card-outline" size={18} color={Colors.navy} />
              <TextInput
                style={styles.textInput}
                value={accountNumber}
                onChangeText={(val) => updateField(setAccountNumber, val.replace(/[^A-Za-z0-9]/g, ''))}
                onFocus={(event) => revealInput(event.nativeEvent.target)}
                placeholder="Nhập số tài khoản"
                placeholderTextColor={Colors.textMuted}
                keyboardType="default"
                autoCapitalize="characters"
                maxLength={30}
              />
            </View>

            {/* Holder Name */}
            <Text style={[styles.fieldLabel, { marginTop: Spacing.md }]}>Chủ tài khoản (không dấu)</Text>
            <View style={styles.inputBox}>
              <MaterialCommunityIcons name="account-outline" size={18} color={Colors.navy} />
              <TextInput
                style={[styles.textInput, { textTransform: 'uppercase' }]}
                value={accountHolderName}
                onChangeText={(val) => updateField(setAccountHolderName, val.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase())}
                onFocus={(event) => revealInput(event.nativeEvent.target)}
                placeholder="Tên đúng như trên tài khoản ngân hàng"
                placeholderTextColor={Colors.textMuted}
                autoCapitalize="characters"
                maxLength={150}
              />
            </View>
            <Text style={styles.accountHint}>Kiểm tra lại số tài khoản và tên người nhận trước khi xác nhận.</Text>
          </View>

          {error ? <View style={styles.errorBox}><MaterialCommunityIcons name="alert-circle-outline" size={16} color={Colors.danger} /><Text style={styles.errorText}>{error}</Text></View> : null}

          {/* Security policy notice */}
          <View style={styles.securityBox}>
            <MaterialCommunityIcons name="shield-lock-outline" size={18} color={Colors.navy} />
            <Text style={styles.securityText}>
              Cần xác thực sinh trắc học trước khi gửi lệnh. Kênh chi hộ hiện đang mô phỏng; hoàn tất trên hệ thống không xác nhận tiền đã chuyển thật.
            </Text>
          </View>

          {/* Continue CTA */}
          <TouchableOpacity
            style={[styles.continueBtn, (!amountValid || !walletActive || loading) && styles.continueBtnDisabled]}
            onPress={handleOpenReview}
            disabled={!amountValid || !walletActive || loading}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Rà soát lệnh rút tiền"
          >
            <MaterialCommunityIcons name="shield-check" size={20} color="#fff" />
            <Text style={styles.continueBtnText}>
              {numAmount > 0
                ? `Rà soát rút ${numAmount.toLocaleString('vi-VN')} ₫`
                : 'Nhập số tiền muốn rút'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Secure Review Sheet — confirm before commit */}
      <SecureReviewSheet
        visible={showReview}
        title="Rà Soát Lệnh Rút Tiền"
        confirmLabel={`Xác nhận rút ${numAmount.toLocaleString('vi-VN')} ₫`}
        items={reviewItems}
        warning="Vui lòng kiểm tra tài khoản nhận. Kênh chi hộ hiện đang mô phỏng; giao dịch hoàn tất trên hệ thống không đồng nghĩa ngân hàng đã chuyển tiền thật."
        onConfirm={handleConfirmWithdraw}
        onCancel={() => setShowReview(false)}
        loading={loading}
      />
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
    backgroundColor: Colors.navy, borderRadius: 18, padding: 20, marginBottom: 16,
  },
  balanceCaption: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '600' },
  balanceValue: { color: '#FFFFFF', fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'], marginTop: 6 },
  balanceHint: { color: 'rgba(255,255,255,0.68)', fontSize: 12, lineHeight: 18, marginTop: 10 },
  otherBankFields: { gap: 8, marginTop: 10 },
  otherBankInput: {
    height: 44, borderRadius: 10, borderWidth: 1, borderColor: Colors.line,
    backgroundColor: '#F7F8FD', paddingHorizontal: 12, color: Colors.ink,
  },
  accountHint: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 10 },
  formCard: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
    marginBottom: Spacing.xs,
  },
  bankGrid: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  bankOption: {
    minWidth: 106,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xs + 2,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  bankOptionSelected: {
    borderColor: Colors.indigo,
    backgroundColor: '#EEF1FF',
  },
  bankCodeText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.navy,
  },
  bankCodeTextSelected: {
    color: Colors.navy,
  },
  bankNameText: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceAlt,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
    gap: Spacing.xs,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.navy,
    fontWeight: '600',
    padding: 0,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: Colors.indigo,
    paddingBottom: Spacing.xs,
    marginBottom: Spacing.sm,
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
  withdrawAllBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  withdrawAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.indigo,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.dangerLight,
    borderRadius: 6,
    padding: Spacing.xs + 2,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  errorText: {
    fontSize: 12,
    color: Colors.danger,
    fontWeight: '600',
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
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.navy,
    borderRadius: 14,
    minHeight: 52,
  },
  continueBtnDisabled: {
    opacity: 0.5,
  },
  continueBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fff',
  },
});
