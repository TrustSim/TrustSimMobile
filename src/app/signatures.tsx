import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Header } from '../components/Header';
import { PinPromptModal } from '../components/PinPromptModal';
import { SignaturePadModal } from '../components/SignaturePadModal';
import { BorderRadius, Colors, Spacing } from '../constants/theme';
import { signatureService } from '../services/signatureService';
import { PinStatusDto, SignaturePointDto, UserDigitalSignatureDto } from '../types';

type PendingPinAction =
  | { type: 'create' }
  | { type: 'update'; signature: UserDigitalSignatureDto }
  | { type: 'activate'; signature: UserDigitalSignatureDto }
  | { type: 'delete'; signature: UserDigitalSignatureDto };

export default function SignaturesManagementScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [pinStatus, setPinStatus] = useState<PinStatusDto | null>(null);
  const [signatures, setSignatures] = useState<UserDigitalSignatureDto[]>([]);

  // Setup / Change PIN Modal
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinSaving, setPinSaving] = useState(false);

  // Create / Edit Signature Form Modal
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingSig, setEditingSig] = useState<UserDigitalSignatureDto | null>(null);
  const [sigName, setSigName] = useState('');
  const [requireHandwrittenMatch, setRequireHandwrittenMatch] = useState(false);
  const [drawnImage, setDrawnImage] = useState<string | undefined>(undefined);
  const [drawnStrokes, setDrawnStrokes] = useState<SignaturePointDto[][] | undefined>(undefined);
  const [showPad, setShowPad] = useState(false);

  // PIN verification prompt
  const [pendingAction, setPendingAction] = useState<PendingPinAction | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pinRes, sigRes] = await Promise.all([
        signatureService.getPinStatus(),
        signatureService.getMySignatures(),
      ]);
      if (pinRes.success && pinRes.data) {
        setPinStatus(pinRes.data);
      }
      if (sigRes.success && sigRes.data) {
        setSignatures(sigRes.data);
      }
    } catch {
      Alert.alert('Lỗi', 'Không thể tải thông tin mã PIN và chữ ký số.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSavePin = async () => {
    if (!/^\d{6}$/.test(newPin)) {
      Alert.alert('Lỗi', 'Mã PIN mới phải gồm đúng 6 chữ số.');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('Lỗi', 'Mã PIN xác nhận không khớp.');
      return;
    }
    if (pinStatus?.hasPin && !/^\d{6}$/.test(oldPin)) {
      Alert.alert('Lỗi', 'Vui lòng nhập đúng mã PIN hiện tại.');
      return;
    }

    setPinSaving(true);
    try {
      const res = pinStatus?.hasPin
        ? await signatureService.changePin(oldPin, newPin)
        : await signatureService.setupPin(newPin);
      if (res.success && res.data) {
        setPinStatus(res.data);
        setShowPinSetup(false);
        setOldPin('');
        setNewPin('');
        setConfirmPin('');
        Alert.alert('Thành công', pinStatus?.hasPin ? 'Đã đổi mã PIN.' : 'Đã thiết lập mã PIN 6 số.');
      } else {
        Alert.alert('Thất bại', res.message || 'Không thể lưu mã PIN.');
      }
    } catch (e: any) {
      Alert.alert('Thất bại', e?.response?.data?.message || 'Không thể lưu mã PIN.');
    } finally {
      setPinSaving(false);
    }
  };

  const openCreateForm = () => {
    if (!pinStatus?.hasPin) {
      Alert.alert('Chưa có mã PIN', 'Bạn cần thiết lập mã PIN 6 số trước khi tạo chữ ký số.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Thiết lập PIN', onPress: () => setShowPinSetup(true) },
      ]);
      return;
    }
    setEditingSig(null);
    setSigName(`Chữ ký #${signatures.length + 1}`);
    setRequireHandwrittenMatch(false);
    setDrawnImage(undefined);
    setDrawnStrokes(undefined);
    setShowFormModal(true);
  };

  const openEditForm = (sig: UserDigitalSignatureDto) => {
    setEditingSig(sig);
    setSigName(sig.signatureName);
    setRequireHandwrittenMatch(sig.requireHandwrittenMatch);
    setDrawnImage(sig.baselineSignatureImageBase64 || undefined);
    setDrawnStrokes(undefined);
    setShowFormModal(true);
  };

  const handleSubmitForm = () => {
    if (!sigName.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập tên gợi nhớ cho chữ ký số.');
      return;
    }
    if (!drawnStrokes && !editingSig?.hasBaselineSignature) {
      Alert.alert('Thiếu chữ ký mẫu', 'Bắt buộc phải vẽ chữ ký tay mẫu ban đầu để đối chiếu khi ký hợp đồng.');
      return;
    }
    setShowFormModal(false);
    setPinError(null);
    setPendingAction(editingSig ? { type: 'update', signature: editingSig } : { type: 'create' });
  };

  const handleConfirmPinAction = async (pin: string) => {
    if (!pendingAction) return;
    setActionLoading(true);
    setPinError(null);
    try {
      if (pendingAction.type === 'create') {
        await signatureService.createSignature({
          signatureName: sigName.trim(),
          pin,
          activateImmediately: signatures.length === 0,
          requireHandwrittenMatch,
          baselineSignatureImageBase64: drawnImage,
          baselineStrokes: drawnStrokes,
        });
      } else if (pendingAction.type === 'update') {
        await signatureService.updateSignature(pendingAction.signature.id, {
          signatureName: sigName.trim(),
          pin,
          requireHandwrittenMatch,
          baselineSignatureImageBase64: drawnImage,
          baselineStrokes: drawnStrokes,
        });
      } else if (pendingAction.type === 'activate') {
        await signatureService.activateSignature(pendingAction.signature.id, pin);
      } else if (pendingAction.type === 'delete') {
        await signatureService.deleteSignature(pendingAction.signature.id, pin);
      }

      setPendingAction(null);
      await loadData();
    } catch (e: any) {
      setPinError(e?.response?.data?.message || 'Mã PIN không đúng hoặc thao tác thất bại.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Chữ Ký Số & Mã PIN" showBack onBack={() => router.back()} />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* PIN Section */}
          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Mã PIN Bảo Mật (6 số)</Text>
                <Text style={styles.sectionDesc}>
                  {pinStatus?.hasPin
                    ? 'Đã thiết lập. Bắt buộc khi sửa thông tin cá nhân, quản lý chữ ký và ký hợp đồng.'
                    : 'Chưa thiết lập. Bắt buộc phải có PIN và Chữ ký số kích hoạt để đấu giá SIM.'}
                </Text>
              </View>
              <Badge
                status={pinStatus?.hasPin ? 'VERIFIED' : 'UNVERIFIED'}
                label={pinStatus?.hasPin ? 'Đã bật' : 'Chưa có'}
              />
            </View>
            <Button
              title={pinStatus?.hasPin ? 'Đổi Mã PIN' : 'Thiết Lập Mã PIN Ngay'}
              variant={pinStatus?.hasPin ? 'outline' : 'primary'}
              size="sm"
              onPress={() => setShowPinSetup(true)}
              style={{ marginTop: Spacing.sm }}
            />
          </Card>

          {/* Digital Signatures List */}
          <View style={[styles.rowBetween, { marginTop: Spacing.md, marginBottom: Spacing.sm }]}>
            <Text style={styles.listHeader}>DANH SÁCH CHỮ KÝ SỐ ({signatures.length})</Text>
            <Button title="+ Thêm Chữ Ký" variant="primary" size="sm" onPress={openCreateForm} />
          </View>

          <Text style={styles.ruleHint}>
            Tại một thời điểm chỉ có tối đa 1 chữ ký số được kích hoạt để sử dụng ký hợp đồng và đấu giá.
          </Text>

          {signatures.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="create-outline" size={40} color={Colors.textMuted} />
              <Text style={styles.emptyText}>Bạn chưa tạo chữ ký số nào.</Text>
            </Card>
          ) : (
            signatures.map((sig) => (
              <Card
                key={sig.id}
                style={[styles.sigCard, sig.isActive && styles.sigCardActive]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sigName}>{sig.signatureName}</Text>
                    <Text style={styles.sigMeta}>{sig.keyAlgorithm}</Text>
                    <Text style={styles.sigMeta}>
                      Đối chiếu chữ ký tay: {sig.requireHandwrittenMatch ? 'Bật' : 'Tắt'}
                    </Text>
                  </View>
                  {sig.isActive && <Badge status="VERIFIED" label="Đang kích hoạt" />}
                </View>

                <View style={styles.sigActions}>
                  {!sig.isActive && (
                    <Button
                      title="Kích hoạt"
                      variant="primary"
                      size="sm"
                      onPress={() => {
                        setPinError(null);
                        setPendingAction({ type: 'activate', signature: sig });
                      }}
                      style={{ flex: 1 }}
                    />
                  )}
                  <Button
                    title="Sửa / Vẽ lại"
                    variant="outline"
                    size="sm"
                    onPress={() => openEditForm(sig)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Xóa"
                    variant="danger"
                    size="sm"
                    onPress={() => {
                      setPinError(null);
                      setPendingAction({ type: 'delete', signature: sig });
                    }}
                    style={{ flex: 0.7 }}
                  />
                </View>
              </Card>
            ))
          )}
        </ScrollView>
      )}

      {/* Setup / Change PIN Modal */}
      <Modal visible={showPinSetup} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {pinStatus?.hasPin ? 'Đổi Mã PIN 6 Số' : 'Thiết Lập Mã PIN 6 Số'}
            </Text>
            {pinStatus?.hasPin && (
              <TextInput
                style={styles.input}
                placeholder="Mã PIN hiện tại (6 số)"
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                value={oldPin}
                onChangeText={(t) => setOldPin(t.replace(/[^0-9]/g, ''))}
              />
            )}
            <TextInput
              style={styles.input}
              placeholder="Mã PIN mới (6 số)"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              value={newPin}
              onChangeText={(t) => setNewPin(t.replace(/[^0-9]/g, ''))}
            />
            <TextInput
              style={styles.input}
              placeholder="Xác nhận lại mã PIN mới"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              value={confirmPin}
              onChangeText={(t) => setConfirmPin(t.replace(/[^0-9]/g, ''))}
            />
            <View style={styles.modalActions}>
              <Button
                title="Hủy"
                variant="outline"
                size="md"
                onPress={() => setShowPinSetup(false)}
                style={{ flex: 1, marginRight: Spacing.sm }}
              />
              <Button
                title="Lưu PIN"
                variant="primary"
                size="md"
                loading={pinSaving}
                onPress={handleSavePin}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Create / Edit Signature Form Modal */}
      <Modal visible={showFormModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingSig ? 'Cập Nhật Chữ Ký Số' : 'Tạo Chữ Ký Số Mới'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Tên gợi nhớ (vd: Chữ ký chính)"
              value={sigName}
              onChangeText={setSigName}
            />

            <View style={[styles.rowBetween, { marginBottom: Spacing.md }]}>
              <Text style={{ flex: 1, fontSize: 13, color: Colors.textSecondary }}>
                Bắt buộc vẽ chữ ký tay mẫu để đối chiếu mỗi lần ký hợp đồng
              </Text>
            </View>

            <Button
              title={drawnStrokes ? 'Đã vẽ chữ ký mẫu (Vẽ lại)' : 'Vẽ Chữ Ký Tay Mẫu'}
              variant="outline"
              size="sm"
              icon={<Ionicons name="brush-outline" size={16} color={Colors.primary} />}
              onPress={() => setShowPad(true)}
              style={{ marginBottom: Spacing.md }}
            />

            <View style={styles.modalActions}>
              <Button
                title="Hủy"
                variant="outline"
                size="md"
                onPress={() => setShowFormModal(false)}
                style={{ flex: 1, marginRight: Spacing.sm }}
              />
              <Button
                title="Tiếp tục"
                variant="primary"
                size="md"
                onPress={handleSubmitForm}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <SignaturePadModal
        visible={showPad}
        title="Vẽ Chữ Ký Tay Mẫu"
        onClose={() => setShowPad(false)}
        onConfirm={(img, strokes) => {
          setDrawnImage(img);
          setDrawnStrokes(strokes);
          setShowPad(false);
        }}
      />

      <PinPromptModal
        visible={!!pendingAction}
        loading={actionLoading}
        error={pinError}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmPinAction}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: Spacing.lg, paddingBottom: 40 },
  card: { padding: Spacing.md },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  sectionDesc: { fontSize: 12, color: Colors.textSecondary, marginTop: 4 },
  listHeader: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  ruleHint: { fontSize: 12, color: Colors.textMuted, marginBottom: Spacing.md },
  emptyCard: { padding: Spacing.xl, alignItems: 'center' },
  emptyText: { marginTop: Spacing.sm, color: Colors.textSecondary },
  sigCard: { padding: Spacing.md, marginBottom: Spacing.sm },
  sigCardActive: { borderColor: Colors.primary, borderWidth: 1.5 },
  sigName: { fontSize: 15, fontWeight: '700', color: Colors.text },
  sigMeta: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  sigActions: { flexDirection: 'row', gap: 8, marginTop: Spacing.md },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, marginBottom: Spacing.md },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: 14,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  modalActions: { flexDirection: 'row', marginTop: Spacing.sm },
});
