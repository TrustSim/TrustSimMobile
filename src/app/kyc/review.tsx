import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/Button';
import { Colors } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { kycService } from '../../services/kycService';
import { kycStore } from '../../services/kycStore';
import type { EkycReviewedData } from '../../types';

export default function KycReviewScreen() {
  const router = useRouter();
  const { user, refreshProfile } = useAuth();
  const result = kycStore.reviewUserId === user?.userId ? kycStore.review : null;
  const original: EkycReviewedData = { fullName: result?.extractedFullName || '', identityNumber: result?.extractedIdentityNumber || '', dateOfBirth: result?.extractedDateOfBirth?.slice(0, 10) || '', address: result?.extractedAddress || '' };
  const [data, setData] = useState(original);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Partial<Record<keyof EkycReviewedData, string>>>({});
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  const expired = !result?.reviewExpiresAt || Date.parse(result.reviewExpiresAt) <= now;
  const fields = [{ key: 'fullName', label: 'Họ tên trên giấy tờ', max: 150 }, { key: 'identityNumber', label: 'Số căn cước (12 chữ số)', max: 12 }, { key: 'dateOfBirth', label: 'Ngày sinh (yyyy-MM-dd)', max: 10 }, { key: 'address', label: 'Địa chỉ trên giấy tờ', max: 200 }] as const;
  const submit = async () => {
    if (sending.current || !result || expired || !accepted) return;
    const validation: typeof errors = {};
    if (data.fullName.trim().length < 2) validation.fullName = 'Nhập đầy đủ họ và tên.';
    if (!/^[0-9]{12}$/.test(data.identityNumber)) validation.identityNumber = 'Nhập đúng 12 chữ số.';
    const dob = new Date(`${data.dateOfBirth}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.dateOfBirth) || !Number.isFinite(dob.getTime()) || dob.toISOString().slice(0, 10) !== data.dateOfBirth || data.dateOfBirth < '1900-01-01' || dob.getTime() > Date.now()) validation.dateOfBirth = 'Ngày sinh không hợp lệ. Dùng yyyy-MM-dd.';
    if (data.address.trim().length < 3) validation.address = 'Nhập địa chỉ trên giấy tờ.';
    setErrors(validation); setError('');
    if (Object.keys(validation).length) { setError('Vui lòng kiểm tra các trường được báo lỗi bên dưới.'); return; }
    sending.current = true; setBusy(true);
    try {
      const response = await kycService.confirmEkyc(result.verificationId, result.reviewVersion, data);
      if (!response.success || !response.data) throw new Error(response.message || 'Không thể gửi hồ sơ.');
      kycStore.clear();
      await refreshProfile();
      router.replace('/kyc/result');
    } catch (err) { setError(err instanceof Error ? err.message : 'Không thể gửi hồ sơ. Vui lòng thử lại.'); }
    finally { sending.current = false; setBusy(false); }
  };
  return <SafeAreaView style={styles.safe}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={styles.title}>Kiểm tra thông tin định danh</Text>
        {!result ? <><Text style={styles.body}>Phiên xem lại không còn trên thiết bị. Vui lòng chụp lại giấy tờ để tiếp tục.</Text><Button title="Bắt đầu lại" onPress={() => router.replace('/kyc')} /></> : <>
          <Text style={styles.body}>Ảnh khuôn mặt đã đạt ngưỡng tự động (≥ 80%). Hãy đối chiếu kỹ thông tin AI trích xuất với ảnh CCCD. Nếu dữ liệu OCR bị mờ hoặc lệch, hãy chụp lại giấy tờ rõ nét và nộp lại để được duyệt tự động ngay.</Text>
          {expired && <Text accessibilityRole="alert" style={styles.error}>Phiên đã hết hạn. Vui lòng chụp lại giấy tờ.</Text>}
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {[[kycStore.frontUri, 'Mặt trước căn cước'], [kycStore.backUri, 'Mặt sau căn cước']].map(([uri, label]) => uri && <View key={label}><Text style={styles.label}>{label}</Text><Image source={{ uri }} accessibilityLabel={label!} style={styles.photo} resizeMode="contain" /></View>)}
          {fields.map(field => <View key={field.key}>
            <Text style={styles.label}>{field.label}</Text>
            <TextInput accessibilityLabel={field.label} value={data[field.key]} editable={!busy && !expired} onChangeText={value => { setData(current => ({ ...current, [field.key]: value })); setAccepted(false); }} keyboardType={field.key === 'identityNumber' ? 'number-pad' : 'default'} maxLength={field.max} multiline={field.key === 'address'} autoCorrect={false} autoComplete="off" style={[styles.input, !!errors[field.key] && { borderColor: Colors.danger }]} />
            {!!errors[field.key] && <Text style={styles.error}>{errors[field.key]}</Text>}
            {data[field.key] !== original[field.key] && <Text style={styles.changed}>Bạn đã chỉnh sửa · OCR: {original[field.key] || 'Chưa đọc được'}</Text>}
          </View>)}
          <Button title="Khôi phục thông tin AI đọc được" variant="outline" disabled={busy || expired} onPress={() => { setData(original); setAccepted(false); setErrors({}); }} />
          <View style={styles.consent}><Switch accessibilityLabel="Tôi đã đối chiếu thông tin với giấy tờ của mình" value={accepted} disabled={busy || expired} onValueChange={setAccepted} /><Text style={[styles.body, { flex: 1 }]}>Tôi đã đối chiếu và xác nhận thông tin khai báo khớp với giấy tờ của mình.</Text></View>
          {busy && <ActivityIndicator color={Colors.navy} />}
          <Button title="Xác nhận & hoàn tất eKYC" disabled={!accepted || busy || expired} loading={busy} onPress={submit} />
          <Button title={expired ? 'Chụp lại giấy tờ' : 'Quay lại chụp giấy tờ'} variant="ghost" disabled={busy} onPress={() => { kycStore.clear(); router.replace('/kyc'); }} />
        </>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background }, content: { padding: 20, gap: 16 },
  title: { fontSize: 24, fontWeight: '800', color: Colors.navy }, body: { fontSize: 14, lineHeight: 21, color: Colors.textSecondary },
  label: { fontSize: 14, fontWeight: '600', color: Colors.navy, marginBottom: 8 }, input: { minHeight: 48, borderWidth: 1, borderColor: Colors.textMuted, borderRadius: 10, padding: 12, color: Colors.text, backgroundColor: Colors.surface, fontSize: 16 },
  photo: { width: '100%', height: 200, borderRadius: 12, backgroundColor: Colors.surface }, consent: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  error: { color: '#B91C1C', fontSize: 14, lineHeight: 20 }, changed: { color: '#92400E', fontSize: 12, lineHeight: 18, marginTop: 4 },
});
