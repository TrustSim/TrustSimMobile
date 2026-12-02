import React, { useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { auctionAlertService, auctionService, AuctionAlertInput, AuctionAlertPreference, Carrier, Category } from '../../services/auctionService';
import { Colors } from '../../constants/theme';

export default function AuctionAlertManager({ initial, label = 'Lưu nhu cầu & nhận thông báo' }: { initial?: Partial<AuctionAlertInput>; label?: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [items, setItems] = useState<AuctionAlertPreference[]>([]);
  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editing, setEditing] = useState<AuctionAlertPreference>();
  const [draft, setDraft] = useState<AuctionAlertInput>({ name: '', isEnabled: true });
  const [min, setMin] = useState(''); const [max, setMax] = useState('');
  function setForm(p: AuctionAlertInput) { setDraft(p); setMin(p.minPrice?.toString() ?? ''); setMax(p.maxPrice?.toString() ?? ''); }
  function fail(e: unknown) {
    const response = e as { response?: { data?: { message?: string } } };
    setError(response.response?.data?.message || (e instanceof Error ? e.message : 'Thao tác thất bại. Vui lòng tải lại.'));
  }
  async function show() {
    setOpen(true); setBusy(true); setReady(false); setError(''); setNotice(''); setEditing(undefined);
    setForm({ name: 'SIM phù hợp với tôi', isEnabled: true, ...initial });
    try {
      const [saved, c, g] = await Promise.all([auctionAlertService.list(), auctionService.carriers(), auctionService.categories()]);
      setItems(saved); setCarriers(c); setCategories(g); setReady(true);
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function save() {
    if ((min && !/^\d+$/.test(min)) || (max && !/^\d+$/.test(max))) { setError('Giá VND chỉ gồm chữ số.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      await auctionAlertService.save({ ...draft, minPrice: min ? Number(min) : null, maxPrice: max ? Number(max) : null, expectedVersion: editing?.version }, editing?.id);
      setItems(await auctionAlertService.list()); setEditing(undefined); setForm({ name: '', isEnabled: true }); setNotice('Đã lưu nhu cầu.');
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function change(p: AuctionAlertPreference, remove = false) {
    setBusy(true); setError('');
    try {
      if (remove) await auctionAlertService.remove(p);
      else await auctionAlertService.save({ ...p, isEnabled: !p.isEnabled, expectedVersion: p.version }, p.id);
      setItems(await auctionAlertService.list());
      if (editing?.id === p.id) { setEditing(undefined); setForm({ name: '', isEnabled: true }); }
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  const button = (text: string, onPress: () => void, selected = false, disabled = busy) => <TouchableOpacity key={text} accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} style={[styles.button, selected && styles.selected, disabled && { opacity: 0.5 }]}><Text style={[styles.buttonText, selected && styles.selectedText]}>{text}</Text></TouchableOpacity>;
  return <>
    {button(label, () => void show(), false, false)}
    <Modal visible={open} animationType="none" onRequestClose={() => setOpen(false)}>
      <SafeAreaView style={styles.safe}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={styles.heading}>Nhu cầu đã lưu</Text>
          {button('Đóng', () => setOpen(false), false, false)}
          <Text style={styles.text}>Gợi ý trong ứng dụng khi phiên mới phù hợp mở đăng ký. Tối đa 2 gợi ý/24 giờ, cách nhau 6 giờ (có thể điều chỉnh). Chọn ít nhất một tiêu chí. Không gửi push/email.</Text>
          {busy && <ActivityIndicator accessibilityLabel="Đang xử lý" color={Colors.blue} />}
          {!!error && <><Text accessibilityRole="alert" style={styles.error}>{error}</Text>{button('Tải lại', () => void show())}</>}
          {!!notice && <Text accessibilityLiveRegion="polite" style={styles.text}>{notice}</Text>}
          <Text style={styles.label}>Tên nhu cầu</Text>
          <TextInput accessibilityLabel="Tên nhu cầu" style={styles.input} maxLength={100} editable={ready && !busy} value={draft.name} onChangeText={name => setDraft({ ...draft, name })} />
          <Text style={styles.label}>Nhà mạng</Text><View style={styles.options}>{button('Mọi nhà mạng', () => setDraft({ ...draft, carrierId: null }), !draft.carrierId)}{carriers.map(c => button(c.carrierName, () => setDraft({ ...draft, carrierId: c.id }), draft.carrierId === c.id))}</View>
          <Text style={styles.label}>Danh mục SIM</Text><View style={styles.options}>{button('Mọi danh mục', () => setDraft({ ...draft, categoryId: null }), !draft.categoryId)}{categories.map(c => button(c.categoryName, () => setDraft({ ...draft, categoryId: c.id }), draft.categoryId === c.id))}</View>
          <Text style={styles.label}>Kiểu đấu giá</Text><View style={styles.options}>{button('Mọi kiểu', () => setDraft({ ...draft, auctionType: null }), draft.auctionType == null)}{button('Kiểu Anh', () => setDraft({ ...draft, auctionType: 0 }), draft.auctionType === 0)}{button('Kiểu Hà Lan', () => setDraft({ ...draft, auctionType: 1 }), draft.auctionType === 1)}</View>
          <Text style={styles.label}>Giá khởi điểm từ (VND)</Text><TextInput style={styles.input} accessibilityLabel="Giá khởi điểm từ VND" keyboardType="number-pad" editable={!busy && ready} value={min} onChangeText={setMin} />
          <Text style={styles.label}>Giá khởi điểm đến (VND)</Text><TextInput style={styles.input} accessibilityLabel="Giá khởi điểm đến VND" keyboardType="number-pad" editable={!busy && ready} value={max} onChangeText={setMax} />
          <View style={styles.options}><Text style={styles.text}>Nhận gợi ý trong ứng dụng</Text><Switch accessibilityLabel="Nhận gợi ý trong ứng dụng" disabled={busy || !ready} value={draft.isEnabled} onValueChange={isEnabled => setDraft({ ...draft, isEnabled })} /></View>
          {button(editing ? 'Lưu thay đổi' : 'Lưu nhu cầu', () => void save(), true, busy || !ready)}
          {editing && button('Hủy sửa', () => { setEditing(undefined); setForm({ name: '', isEnabled: true }); })}
          <Text accessibilityRole="header" style={styles.heading}>Danh sách nhu cầu</Text>
          {ready && items.length === 0 && <Text style={styles.text}>Chưa có nhu cầu. Lưu tiêu chí phía trên để nhận gợi ý.</Text>}
          {items.map(p => <View key={p.id} style={styles.card}><Text style={styles.label}>{p.name} · {p.isEnabled ? 'Đang bật' : 'Đã tắt'}</Text>
            <Text style={styles.text}>Lần gửi gần nhất: {p.lastSentAt ? new Date(p.lastSentAt).toLocaleString('vi-VN') : 'Chưa gửi'}</Text>
            <View style={styles.options}>{button('Sửa', () => { setEditing(p); setForm(p); })}{button(p.isEnabled ? 'Tắt gợi ý' : 'Bật gợi ý', () => void change(p))}{button('Xóa', () => Alert.alert('Xóa nhu cầu?', p.name, [{ text: 'Giữ lại', style: 'cancel' }, { text: 'Xóa', style: 'destructive', onPress: () => void change(p, true) }]))}</View>
          </View>)}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background }, content: { padding: 20, gap: 12, paddingBottom: 40 },
  heading: { fontSize: 22, fontWeight: '700', color: Colors.navy }, label: { fontSize: 16, fontWeight: '600', color: Colors.text },
  text: { fontSize: 16, lineHeight: 24, color: Colors.textSecondary }, error: { fontSize: 16, color: Colors.danger },
  input: { minHeight: 48, borderWidth: 1, borderColor: Colors.border, borderRadius: 8, padding: 12, color: Colors.text, backgroundColor: Colors.surface },
  options: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  button: { minHeight: 48, justifyContent: 'center', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  buttonText: { color: Colors.navy, fontSize: 16, textAlign: 'center' }, selected: { backgroundColor: Colors.navy }, selectedText: { color: Colors.textInverse },
  card: { padding: 16, backgroundColor: Colors.surface, borderRadius: 12, gap: 12 },
});
