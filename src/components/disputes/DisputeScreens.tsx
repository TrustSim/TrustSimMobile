import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';
import { Colors } from '../../constants/theme';
import { Config } from '../../constants/Config';
import { appStorage } from '../../services/storage';
import { disputeRequestId, disputeWorkflow, type DisputeView, type Eligibility, type DisputeEvent } from '../../services/disputeWorkflow';
import { Header } from '../Header';
import { AuthorizedImage } from '../AuthorizedImage';

const names: Record<string, string> = { OPEN: 'Đã tiếp nhận', INVESTIGATING: 'Đang xác minh', REJECTED: 'Từ chối khiếu nại', RESOLVED_FAVOR_BUYER: 'Kết luận có lợi người mua', RESOLVED_FAVOR_SELLER: 'Kết luận có lợi người bán' };
const eventNames: Record<string, string> = { CREATED: 'Tiếp nhận phản ánh', HOLD_CREATED: 'Tạm dừng giao dịch', EVIDENCE_ADDED: 'Bổ sung bằng chứng', EVIDENCE_REQUESTED: 'Yêu cầu bổ sung bằng chứng', RESOLVED: 'Ghi kết luận', REJECTED: 'Bác phản ánh', HOLD_RELEASED: 'Tiếp tục giao dịch', FINANCIALLY_SETTLED: 'Đã xử lý ký quỹ' };
const message = (e: unknown) => axios.isAxiosError(e) ? e.response?.status === 409
  ? 'Hồ sơ vừa thay đổi. Vui lòng xem trạng thái mới trước khi gửi lại; nội dung bạn soạn vẫn được giữ.'
  : e.response?.data?.message || 'Không thể kết nối. Vui lòng thử lại.' : e instanceof Error ? e.message : 'Không thể xử lý yêu cầu.';

function Action({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={[s.button, disabled && { opacity: 0.45 }]}><Text style={s.buttonText}>{title}</Text></TouchableOpacity>;
}
function Upload({
  tradeId,
  submit,
  disabled,
  onUploadedPreviews,
}: {
  tradeId: string;
  submit: (ids: string[]) => Promise<void>;
  disabled?: boolean;
  onUploadedPreviews?: (items: { id: string; uri: string }[]) => void;
}) {
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [zoomUri, setZoomUri] = useState<string | null>(null);
  const assets = useRef<{ uri: string; id: string }[]>([]);
  return <View style={s.section}><Text style={s.label}>Ảnh bằng chứng (tối đa 10 ảnh, 5 MB/ảnh)</Text>
    <Action title={`Chọn ảnh${photos.length ? ` (${photos.length})` : ''}`} disabled={busy || disabled} onPress={() => { void (async () => {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10, quality: 0.9 });
      if (!result.canceled) { setPhotos(result.assets); assets.current = []; setError(''); }
    })().catch(e => setError(message(e))); }} />
    {photos.length > 0 && <View style={s.thumbRow}>{photos.map((p, idx) => (
      <View key={p.uri + idx} style={s.thumbWrap}>
        <TouchableOpacity onPress={() => setZoomUri(p.uri)}>
          <Image source={{ uri: p.uri }} style={s.thumb} />
        </TouchableOpacity>
        <TouchableOpacity disabled={busy} onPress={() => setPhotos(items => items.filter((_, i) => i !== idx))}>
          <Text style={s.muted}>Bỏ</Text>
        </TouchableOpacity>
      </View>
    ))}</View>}
    {photos.length > 0 && <Action title={busy ? 'Đang gửi ảnh…' : 'Xác nhận tải ảnh bằng chứng'} disabled={busy || disabled} onPress={() => { void (async () => {
      setBusy(true); setError(''); try {
        if (photos.length > 10 || photos.some(p => p.fileSize && p.fileSize > 5 * 1024 * 1024)) throw new Error('Mỗi ảnh tối đa 5 MB, tối đa 10 ảnh.');
        for (const p of photos) if (!assets.current.some(a => a.uri === p.uri)) assets.current.push({ uri: p.uri, id: await disputeWorkflow.upload(tradeId, p) });
        onUploadedPreviews?.([...assets.current]);
        await submit(assets.current.map(a => a.id)); setPhotos([]); assets.current = [];
      } catch (e) { setError(message(e)); } finally { setBusy(false); }
    })(); }} />}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Modal visible={Boolean(zoomUri)} onRequestClose={() => setZoomUri(null)}>
      <SafeAreaView style={s.viewer}>
        <TouchableOpacity style={s.viewerClose} onPress={() => setZoomUri(null)}><Text style={s.buttonText}>Đóng ảnh</Text></TouchableOpacity>
        {zoomUri && <Image source={{ uri: zoomUri }} style={s.viewerImg} resizeMode="contain" />}
      </SafeAreaView>
    </Modal>
  </View>;
}

export function DisputeCreateScreen({ tradeId }: { tradeId: string }) {
  const router = useRouter(); const [eligibility, setEligibility] = useState<Eligibility>(); const [error, setError] = useState('');
  const [reason, setReason] = useState(''); const [category, setCategory] = useState('OTHER'); const [busy, setBusy] = useState(false);
  const [assets, setAssets] = useState<string[]>([]);
  const [uploadedPreviews, setUploadedPreviews] = useState<{ id: string; uri: string }[]>([]);
  const [zoomUri, setZoomUri] = useState<string | null>(null);
  const key = useRef(disputeRequestId());
  const load = useCallback(async () => { try { setEligibility(await disputeWorkflow.eligibility(tradeId)); setError(''); } catch (e) { setError(message(e)); } }, [tradeId]);
  useEffect(() => { if (tradeId && tradeId !== 'new') void load(); }, [load, tradeId]);
  return <SafeAreaView edges={['top']} style={s.safe}><Header title="Phản ánh giao dịch" showBack onBack={() => router.back()} /><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <Text style={s.body}>Bạn có thể gửi phản ánh khi nghi ngờ giao dịch có vấn đề. Nhân viên sẽ xác minh trên hồ sơ và bằng chứng của hai bên.</Text>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!tradeId || tradeId === 'new' ? <Text style={s.body}>Hãy mở phản ánh từ trang chi tiết giao dịch.</Text>
      : eligibility?.existingDisputeId ? <><Text style={s.body}>{eligibility.reason}</Text><Action title="Theo dõi và bổ sung hồ sơ" onPress={() => router.replace(`/disputes/${eligibility.existingDisputeId}` as never)} /></>
        : eligibility?.canCreateDispute ? <>
          <Text style={s.label}>Loại vấn đề</Text><View style={s.choices}>{[['MISREPRESENTATION', 'Thông tin SIM'], ['TRANSFER_DELAY', 'Chậm sang tên'], ['SUSPECTED_FRAUD', 'Nghi gian lận'], ['AFTERCARE', 'Sự cố sau sang tên'], ['OTHER', 'Khác']].map(([value, label]) => <TouchableOpacity key={value} accessibilityRole="radio" accessibilityState={{ checked: value === category }} onPress={() => { setCategory(value); key.current = disputeRequestId(); }} style={[s.choice, value === category && s.selected]}><Text style={s.body}>{label}</Text></TouchableOpacity>)}</View>
          <Text style={s.label}>Mô tả điều bạn nghi ngờ</Text><TextInput accessibilityLabel="Nội dung phản ánh" multiline maxLength={1000} value={reason} onChangeText={v => { setReason(v); key.current = disputeRequestId(); }} style={s.input} placeholder="Điều gì đã xảy ra với giao dịch?" placeholderTextColor={Colors.textSecondary} />
          <Text style={s.muted}>{reason.trim().length}/1000 ký tự, tối thiểu 10</Text>
          <Upload tradeId={tradeId} disabled={busy} onUploadedPreviews={setUploadedPreviews} submit={async ids => { setAssets(ids); key.current = disputeRequestId(); }} />
          {assets.length > 0 && (
            <View style={s.section}>
              <Text style={s.label}>Xem lại bộ bằng chứng đã tải ({assets.length} ảnh):</Text>
              <View style={s.thumbRow}>
                {uploadedPreviews.map((item) => (
                  <TouchableOpacity key={item.id} onPress={() => setZoomUri(item.uri)}>
                    <Image source={{ uri: item.uri }} style={s.thumb} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
          <Modal visible={Boolean(zoomUri)} onRequestClose={() => setZoomUri(null)}>
            <SafeAreaView style={s.viewer}>
              <TouchableOpacity style={s.viewerClose} onPress={() => setZoomUri(null)}><Text style={s.buttonText}>Đóng ảnh</Text></TouchableOpacity>
              {zoomUri && <Image source={{ uri: zoomUri }} style={s.viewerImg} resizeMode="contain" />}
            </SafeAreaView>
          </Modal>
          <Action title={busy ? 'Đang gửi…' : 'Gửi phản ánh'} disabled={busy || reason.trim().length < 10} onPress={() => { void (async () => {
            setBusy(true); setError(''); try { const d = await disputeWorkflow.create(tradeId, reason, category, key.current, assets); router.replace(`/disputes/${d.id}` as never); }
            catch (e) { setError(message(e)); try { setEligibility(await disputeWorkflow.eligibility(tradeId)); } catch {} } finally { setBusy(false); }
          })(); }} />
        </> : eligibility ? <Text style={s.body}>{eligibility.reason}</Text> : !error && <ActivityIndicator color={Colors.primary} />}
    <Action title="Tải lại trạng thái" onPress={() => void load()} />
    <Action title="Các hồ sơ phản ánh của tôi" onPress={() => router.push('/disputes' as never)} />
  </ScrollView></SafeAreaView>;
}

export function DisputeDetailScreen({ id }: { id: string }) {
  const router = useRouter(); const [ticket, setTicket] = useState<DisputeView>(); const [events, setEvents] = useState<DisputeEvent[]>([]);
  const [error, setError] = useState(''); const [token, setToken] = useState<string | null>(null); const [page, setPage] = useState(1); const [pages, setPages] = useState(1);
  const [zoomProofUrl, setZoomProofUrl] = useState<string | null>(null);
  const seq = useRef(0); const alive = useRef(true);
  const attachment = useRef<{ assets: string; key: string } | null>(null);
  const load = useCallback(async () => {
    const n = ++seq.current; try { const [d, e] = await Promise.all([disputeWorkflow.detail(id), disputeWorkflow.events(id, page)]);
      if (alive.current && n === seq.current) { setTicket(d); setEvents(e.items); setPages(e.totalPages); setError(''); }
    } catch (e) { if (alive.current && n === seq.current) setError(message(e)); }
  }, [id, page]);
  useEffect(() => {
    const seqRef = seq;
    alive.current = true; let stopped = false; let timer: ReturnType<typeof setTimeout>;
    const poll = async () => { if (AppState.currentState === 'active') await load(); if (!stopped) timer = setTimeout(poll, 5000); };
    void poll(); const subscription = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    void appStorage.getItem(Config.TOKEN_STORAGE_KEY).then(value => { if (!stopped) setToken(value); });
    return () => { stopped = true; alive.current = false; seqRef.current++; clearTimeout(timer); subscription.remove(); };
  }, [load]);
  return <SafeAreaView edges={['top']} style={s.safe}><Header title="Hồ sơ phản ánh" showBack onBack={() => router.back()} /><ScrollView contentContainerStyle={s.content}>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {ticket ? <><Text style={s.title}>{ticket.tradeTransactionCode}</Text><Text style={s.label}>{names[ticket.status] || ticket.status}</Text>
      {ticket.hold?.isActive && <View style={s.notice}><Text style={s.body}>Giao dịch đang tạm dừng để xem xét phản ánh. Kết luận không đồng nghĩa đã hoàn tiền hoặc giải ngân.</Text></View>}
      <Text style={s.body}>{ticket.reason}</Text>
      {!!ticket.adminResolutionNotes && <View style={s.section}><Text style={s.label}>Kết luận</Text><Text style={s.body}>{ticket.adminResolutionNotes}</Text></View>}
      {ticket.evidenceRequest && <View style={s.notice}>
        <Text style={s.label}>{ticket.evidenceRequest.isAnswered ? "Đã bổ sung · Chờ xem xét" : "Yêu cầu bổ sung bằng chứng"}</Text>
        <Text style={s.body}>{({ BUYER: "Bên mua", SELLER: "Bên bán", BOTH: "Cả hai bên" })[ticket.evidenceRequest.party]}</Text>
        <Text style={s.body}>{ticket.evidenceRequest.instructions}</Text>
        <Text style={s.body}>Hạn gửi {new Date(ticket.evidenceRequest.dueAt).toLocaleString("vi-VN")}</Text>
      </View>}
      {ticket.resolution?.settlement ? <View style={s.notice}>
        <Text style={s.label}>{ticket.resolution.settlement.action === "BUYER_REFUND" ? "Đã hoàn tiền vào ví người mua" : "Đã giải ngân vào ví người bán"}</Text>
        <Text style={s.body}>{ticket.resolution.settlement.recipientAmount.toLocaleString("vi-VN")} đ</Text>
      </View> : ticket.resolution?.financialStatus === "PENDING_ADMIN_ACTION" || ticket.resolution?.financialStatus === "AWAITING_TRADE_RESUME" ? <View style={s.notice}>
        <Text style={s.body}>{ticket.resolution.financialStatus === "AWAITING_TRADE_RESUME" ? "Chờ admin gỡ tạm giữ" : ticket.status === "RESOLVED_FAVOR_BUYER" ? "Chờ admin xác nhận hoàn tiền" : "Chờ admin xử lý ký quỹ"}</Text>
      </View> : null}
      <Text style={s.label}>Bộ bằng chứng đã nộp ({ticket.proofs.length}/10 ảnh — chạm ảnh để xem chi tiết)</Text>
      <View style={s.thumbRow}>
        {ticket.proofs.map(p => {
          const url = `/disputes/${id}/proofs/${p.id}/content`;
          return (
            <TouchableOpacity key={p.id} onPress={() => setZoomProofUrl(url)} style={s.thumbWrap}>
              <AuthorizedImage
                accessibilityLabel="Ảnh bằng chứng giao dịch"
                uri={url}
                style={s.thumb}
                resizeMode="cover"
              />
              <Text style={s.muted}>{new Date(p.uploadedAtUtc).toLocaleDateString('vi-VN')}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Modal visible={Boolean(zoomProofUrl)} onRequestClose={() => setZoomProofUrl(null)}>
        <SafeAreaView style={s.viewer}>
          <TouchableOpacity style={s.viewerClose} onPress={() => setZoomProofUrl(null)}><Text style={s.buttonText}>Đóng ảnh</Text></TouchableOpacity>
          {zoomProofUrl && (
            <AuthorizedImage
              uri={zoomProofUrl}
              style={s.viewerImg}
              resizeMode="contain"
            />
          )}
        </SafeAreaView>
      </Modal>
      {ticket.capabilities.canAddEvidence && <Upload tradeId={ticket.tradeTransactionId} submit={async ids => { try { const signature = [...ids].sort().join(',');
        if (attachment.current?.assets !== signature) attachment.current = { assets: signature, key: disputeRequestId() };
        await disputeWorkflow.attach(id, ticket.version, ids, attachment.current.key); await load(); } catch (e) { await load(); throw e; } }} />}
      <Text style={s.label}>Lịch sử xử lý</Text>{events.map(e => <View key={e.id} style={s.event}><Text style={s.label}>{eventNames[e.action] || e.action}</Text><Text style={s.muted}>{new Date(e.occurredAtUtc).toLocaleString('vi-VN')}</Text>{e.reason && <Text style={s.body}>{e.reason}</Text>}</View>)}
      <View style={s.choices}><Action title="Trang trước" disabled={page === 1} onPress={() => setPage(p => p - 1)} /><Action title="Trang sau" disabled={page >= pages} onPress={() => setPage(p => p + 1)} /></View>
    </> : !error && <ActivityIndicator color={Colors.primary} />}
    <Action title="Tải lại hồ sơ" onPress={() => void load()} />
    <Action title="Các hồ sơ phản ánh của tôi" onPress={() => router.push('/disputes' as never)} />
  </ScrollView></SafeAreaView>;
}
export function DisputeListScreen() {
  const router = useRouter(); const [items, setItems] = useState<DisputeView[]>();
  const [page, setPage] = useState(1); const [pages, setPages] = useState(1); const [error, setError] = useState('');
  const sequence = useRef(0); const alive = useRef(true);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    try { const result = await disputeWorkflow.list(page); if (alive.current && request === sequence.current) {
      setItems(result.items); setPages(result.totalPages); setError('');
    } } catch (e) { if (alive.current && request === sequence.current) setError(message(e)); }
  }, [page]);
  useEffect(() => {
    const sequenceRef = sequence;
    alive.current = true; let stopped = false; let timer: ReturnType<typeof setTimeout>;
    const poll = async () => { if (AppState.currentState === 'active') await load(); if (!stopped) timer = setTimeout(poll, 10000); };
    void poll(); const subscription = AppState.addEventListener('change', state => { if (state === 'active') void load(); });
    return () => { stopped = true; alive.current = false; sequenceRef.current++; clearTimeout(timer); subscription.remove(); };
  }, [load]);
  return <SafeAreaView edges={['top']} style={s.safe}><Header title="Hồ sơ phản ánh của tôi" showBack onBack={() => router.back()} /><ScrollView contentContainerStyle={s.content}>
    <Text style={s.body}>Các phản ánh liên quan đến giao dịch bạn mua hoặc bán. Mở hồ sơ để theo dõi và bổ sung bằng chứng.</Text>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!items && !error && <ActivityIndicator color={Colors.primary} />}
    {items?.map(d => <TouchableOpacity key={d.id} accessibilityRole="button" onPress={() => router.push(`/disputes/${d.id}` as never)} style={s.section}>
      <Text style={s.label}>{d.tradeTransactionCode}</Text><Text style={s.body} numberOfLines={3}>{d.reason}</Text><Text style={s.muted}>{names[d.status] || d.status}</Text>
    </TouchableOpacity>)}
    {items?.length === 0 && !error && <Text style={s.body}>Chưa có phản ánh. Bạn có thể gửi từ trang chi tiết giao dịch.</Text>}
    <View style={s.choices}><Action title="Trang trước" disabled={page <= 1} onPress={() => setPage(p => p - 1)} /><Action title="Trang sau" disabled={page >= pages} onPress={() => setPage(p => p + 1)} /></View>
    <Action title="Tải lại danh sách" onPress={() => void load()} />
  </ScrollView></SafeAreaView>;
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background }, content: { padding: 20, gap: 16, paddingBottom: 50 },
  title: { fontSize: 21, fontWeight: '700', color: Colors.primary }, label: { fontSize: 15, fontWeight: '600', color: Colors.text },
  body: { color: Colors.text, fontSize: 15, lineHeight: 23 }, muted: { color: Colors.textSecondary, fontSize: 13, lineHeight: 20 },
  error: { color: Colors.danger, fontSize: 14, lineHeight: 22 }, button: { minHeight: 46, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: Colors.textInverse, fontWeight: '600', fontSize: 14 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  choice: { borderWidth: 1, borderColor: Colors.line, borderRadius: 8, padding: 12, minHeight: 44 }, selected: { backgroundColor: Colors.accentLight, borderColor: Colors.accent },
  input: { backgroundColor: Colors.surface, color: Colors.text, padding: 14, minHeight: 140, borderWidth: 1, borderColor: Colors.line, borderRadius: 8, textAlignVertical: 'top', fontSize: 16 },
  section: { gap: 12, borderTopWidth: 1, borderColor: Colors.line, paddingTop: 16 }, notice: { backgroundColor: Colors.warningLight, padding: 16, borderRadius: 8 },
  photo: { width: '100%', height: 240, backgroundColor: Colors.surfaceAlt, marginTop: 6 }, event: { borderLeftWidth: 2, borderColor: Colors.line, paddingLeft: 14, gap: 6 },
  thumbRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumbWrap: { alignItems: 'center', gap: 4 },
  thumb: { width: 92, height: 92, borderRadius: 8, backgroundColor: Colors.surfaceAlt },
  viewer: { flex: 1, backgroundColor: '#0F172A' },
  viewerClose: { padding: 18, alignSelf: 'flex-end' },
  viewerImg: { flex: 1, width: '100%' },
});
