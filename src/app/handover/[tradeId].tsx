import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Modal, Platform, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { AuthorizedImage } from '../../components/AuthorizedImage';
import { Colors } from '../../constants/theme';
import { transferService } from '../../services/transferService';
import { contractService } from '../../services/contractService';
import { extractErrorMessage } from '../../services/apiClient';
import type { SimTransferProgressDto } from '../../types';

const labels: Record<string, string> = { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Cần nộp lại', WITHDRAWN: 'Đã thu hồi' };

export default function SimHandoverScreen() {
  const { tradeId } = useLocalSearchParams<{ tradeId: string }>();
  const router = useRouter();
  const [data, setData] = useState<SimTransferProgressDto | null>(null);
  const [tradeStatus, setTradeStatus] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);
  const mounted = useRef(false);
  const load = useCallback(async () => {
    try {
      const [result, trade] = await Promise.all([
        transferService.getProgress(tradeId),
        contractService.getById(tradeId),
      ]);
      if (!result.success || !result.data) throw new Error(result.message);
      if (mounted.current) { setData(result.data); setTradeStatus(trade.data?.status || ''); setError(''); }
    } catch (e) { if (mounted.current) setError(extractErrorMessage(e)); }
  }, [tradeId]);
  useFocusEffect(useCallback(() => {
    mounted.current = true;
    void load();
    const timer = setInterval(() => { void load(); }, 15000);
    return () => { mounted.current = false; clearInterval(timer); };
  }, [load]));
  const choose = async (camera: boolean) => {
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) { Alert.alert('Cần quyền camera', 'Cho phép camera để chụp giấy tờ chuyển nhượng.'); return; }
      }
      const result = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8 });
      if (!result.canceled) { idempotencyKey.current = null; setPhotos(items => [...items, ...result.assets]); }
    } catch (e) { Alert.alert('Không mở được ảnh', extractErrorMessage(e)); }
  };
  const submit = async () => {
    if (!data?.canSubmitProof || !photos.length || busy) return;
    setBusy(true); setPercent(0);
    idempotencyKey.current ??= `mobile-${tradeId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      const result = await transferService.submitBatch(tradeId, photos, data.isSeller ? 'SELLER_HANDOVER' : 'BUYER_RECEIPT', note, idempotencyKey.current, setPercent);
      if (!result.success) throw new Error(result.message);
      setData(result.data); setPhotos([]); setNote(''); idempotencyKey.current = null;
    } catch (e) { Alert.alert('Chưa gửi được hồ sơ', extractErrorMessage(e) + '\nẢnh đã chọn được giữ lại để thử lại.'); }
    finally { setBusy(false); }
  };
  const withdraw = (id: string, expectedVersion = 1) => Alert.alert('Thu hồi bộ hồ sơ?', 'Bộ hồ sơ sẽ dừng chờ duyệt. Bạn có thể nộp lại bộ mới.', [
    { text: 'Giữ hồ sơ', style: 'cancel' },
    { text: 'Thu hồi', onPress: async () => {
      try { const result = await transferService.withdrawProof(id, expectedVersion); if (!result.success) throw new Error(result.message); setData(result.data); }
      catch(e) { Alert.alert('Không thể thu hồi', extractErrorMessage(e)); }
    } },
  ]);
  const proofs = data?.proofs ?? [];
  const sellerApproved = proofs.some(p => p.proofType === 'SELLER_HANDOVER' && p.proofStatus === 'APPROVED');
  const buyerApproved = proofs.some(p => p.proofType === 'BUYER_RECEIPT' && p.proofStatus === 'APPROVED');
  const completed = data?.simTransferStatus === 'COMPLETED' || Boolean(data?.completedAt);
  const ownType = data?.isSeller ? 'SELLER_HANDOVER' : 'BUYER_RECEIPT';
  const ownPending = proofs.some(p => p.proofType === ownType && p.proofStatus === 'PENDING');
  return <SafeAreaView edges={['top']} style={s.screen}>
    <Header title="Chuyển nhượng SIM" showBack onBack={() => router.back()} />
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {!!error && <View style={s.error}><Text style={s.errorText}>{error}</Text><TouchableOpacity onPress={load}><Text style={s.link}>Thử lại</Text></TouchableOpacity></View>}
        {!data ? !error && <ActivityIndicator color={Colors.navy} /> : <>
          <View style={s.summary}><Text style={s.caption}>{data.tradeTransactionCode}</Text><Text style={s.phone}>{data.simPhoneNumber}</Text><Text style={s.amount}>{data.escrowAmount.toLocaleString('vi-VN')} ₫</Text><Text style={s.copy}>{completed ? 'Đã hoàn tất giao dịch' : 'Tiền giao dịch đang được giữ ký quỹ'}</Text>{data.deadline && !completed && <Text style={s.caption}>Thời hạn: {new Date(data.deadline).toLocaleString('vi-VN')}</Text>}</View>
          <View style={s.steps}>{[['Hồ sơ người bán', sellerApproved ? 'Đã duyệt' : data.hasPendingSellerProof ? 'Chờ TrustSim duyệt' : 'Chờ nộp'], ['Hồ sơ người mua', buyerApproved ? 'Đã duyệt' : data.hasPendingBuyerProof ? 'Chờ TrustSim duyệt' : sellerApproved ? 'Có thể nộp' : 'Chờ hồ sơ người bán'], ['Hoàn tất', completed ? 'Đã sang tên và giải ngân' : 'Sau khi hai bên được duyệt']].map(([title, text], i) => <View key={title} style={s.step}><Text style={s.stepNumber}>{i + 1}</Text><View style={s.fill}><Text style={s.title}>{title}</Text><Text style={s.copy}>{text}</Text></View></View>)}</View>
          {tradeStatus === 'PendingEscrow' ? <View style={s.section}><Text style={s.heading}>Chờ hoàn tất ký quỹ</Text><Text style={s.copy}>Hoàn tất ký quỹ trước khi ký hợp đồng và nộp hồ sơ chuyển nhượng.</Text><TouchableOpacity style={s.secondary} onPress={() => router.push('/(tabs)/wallet')}><Text style={s.link}>Xem ví của bạn</Text></TouchableOpacity></View> : tradeStatus.startsWith('Cancelled') || tradeStatus === 'Disputed' ? <Text style={s.notice}>Giao dịch đã dừng hoặc đang tranh chấp. Xem hồ sơ và liên hệ hỗ trợ để biết thông tin xử lý.</Text> : data.canSubmitProof && !completed ? <View style={s.section}>
            <Text style={s.heading}>{data.isSeller ? 'Nộp hồ sơ chuyển nhượng' : 'Nộp hồ sơ nhận SIM'}</Text>
            <Text style={s.copy}>{data.isSeller ? 'Sau khi sang tên tại cửa hàng, tải ảnh giấy tờ chuyển nhượng rõ nét.' : 'Tải ảnh giấy tờ nhận SIM và thông tin thuê bao để TrustSim kiểm tra.'}</Text>
            <View style={s.row}><TouchableOpacity disabled={busy} style={s.secondary} onPress={() => choose(true)}><MaterialCommunityIcons name="camera-outline" color={Colors.navy} size={20} /><Text style={s.link}>Chụp ảnh</Text></TouchableOpacity><TouchableOpacity disabled={busy} style={s.secondary} onPress={() => choose(false)}><MaterialCommunityIcons name="image-multiple-outline" color={Colors.navy} size={20} /><Text style={s.link}>Thư viện</Text></TouchableOpacity></View>
            <View style={s.gallery}>{photos.map((photo, index) => <View key={photo.uri + index}><TouchableOpacity onPress={() => setZoom(photo.uri)}><Image source={{uri:photo.uri}} style={s.thumbnail} /></TouchableOpacity><TouchableOpacity disabled={busy} onPress={() => { idempotencyKey.current = null; setPhotos(items => items.filter((_, i) => i !== index)); }}><Text style={s.remove}>Bỏ ảnh {index + 1}</Text></TouchableOpacity></View>)}</View>
            <TextInput style={s.input} value={note} editable={!busy} onChangeText={value => { idempotencyKey.current = null; setNote(value); }} multiline maxLength={500} placeholder="Ghi chú về bộ hồ sơ (tùy chọn)" placeholderTextColor={Colors.textMuted} />
            {busy && <Text style={s.copy}>Đang tải ảnh: {percent}%{percent === 100 ? ' · Đang lưu hồ sơ…' : ''}</Text>}
            <TouchableOpacity style={[s.primary, (!photos.length || busy) && s.disabled]} disabled={!photos.length || busy} onPress={submit}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>Nộp hồ sơ · {photos.length} ảnh</Text>}</TouchableOpacity>
          </View> : <Text style={s.notice}>{completed ? 'Hồ sơ hai bên đã được duyệt. SIM đã sang tên và ký quỹ đã được giải ngân.' : ownPending ? 'TrustSim đang kiểm tra hồ sơ của bạn. Có thể thu hồi bên dưới nếu cần thay ảnh.' : !sellerApproved ? 'Đang chờ người bán hoàn tất hồ sơ chuyển nhượng.' : 'Đang chờ người mua hoặc TrustSim hoàn tất kiểm tra hồ sơ.'}</Text>}
          <Text style={s.heading}>Xem lại bộ bằng chứng đã nộp ({proofs.length} bộ)</Text>
          {!proofs.length && <Text style={s.copy}>Chưa có bộ hồ sơ được nộp.</Text>}
          {proofs.map((proof, index) => <View key={proof.id || index} style={s.batch}><View style={s.between}><Text style={s.title}>{proof.proofType === 'SELLER_HANDOVER' ? 'Hồ sơ người bán' : 'Hồ sơ người mua'} · {(proof.images ?? []).length} ảnh</Text><Text style={[s.status, proof.proofStatus === 'APPROVED' ? s.success : proof.proofStatus === 'REJECTED' ? s.errorText : undefined]}>{labels[proof.proofStatus || ''] || proof.proofStatus}</Text></View><Text style={s.caption}>{new Date(proof.createdDate || proof.createdAt || '').toLocaleString('vi-VN')} (chạm ảnh để xem chi tiết)</Text>{!!proof.description && <Text style={s.copy}>{proof.description}</Text>}{!!proof.rejectionReason && <Text style={[s.notice,s.errorText]}>Lý do yêu cầu nộp lại: {proof.rejectionReason}</Text>}<View style={s.gallery}>{(proof.images ?? []).map(image => {
            const imgPath = (proof.id && image.id) ? `/simtransfers/proofs/${proof.id}/images/${image.id}/content` : image.imageUrl;
            return <TouchableOpacity key={image.id} onPress={() => setZoom(imgPath)}><AuthorizedImage uri={imgPath} fallbackUri={image.imageUrl} style={s.thumbnail} /></TouchableOpacity>;
          })}</View>{proof.proofStatus === 'PENDING' && proof.proofType === ownType && <TouchableOpacity style={s.secondary} onPress={() => proof.id && withdraw(proof.id, (proof as any).version ?? 1)}><Text style={s.link}>Thu hồi bộ hồ sơ</Text></TouchableOpacity>}</View>)}
          <TouchableOpacity style={s.secondary} onPress={() => router.push(`/contract/${tradeId}`)}><MaterialCommunityIcons name="file-document-outline" size={18} color={Colors.navy} /><Text style={s.link}>Xem hợp đồng và tài liệu</Text></TouchableOpacity>
          {<TouchableOpacity style={s.secondary} onPress={() => router.push(`/dispute/${tradeId}`)}><MaterialCommunityIcons name="shield-alert-outline" size={18} color={Colors.textSecondary} /><Text style={s.link}>Báo cáo bất thường</Text></TouchableOpacity>}
        </>}
      </ScrollView>
    </KeyboardAvoidingView>
    <Modal visible={Boolean(zoom)} onRequestClose={() => setZoom(null)}><SafeAreaView style={s.viewer}><TouchableOpacity style={s.close} onPress={() => setZoom(null)}><Text style={s.primaryText}>Đóng ảnh</Text></TouchableOpacity><ScrollView maximumZoomScale={4} minimumZoomScale={1} contentContainerStyle={s.fill}>{zoom && <AuthorizedImage uri={zoom} style={s.fill} resizeMode="contain" />}</ScrollView></SafeAreaView></Modal>
  </SafeAreaView>;
}
const s = StyleSheet.create({
 screen:{flex:1,backgroundColor:Colors.background},fill:{flex:1},content:{padding:20,paddingBottom:48,gap:18},summary:{gap:5},phone:{fontSize:30,fontWeight:'700',color:Colors.navy},amount:{fontSize:21,fontWeight:'700',color:Colors.navy,fontVariant:['tabular-nums']},caption:{fontSize:11,color:Colors.textMuted},copy:{fontSize:13,lineHeight:20,color:Colors.textSecondary},heading:{fontSize:18,fontWeight:'600',color:Colors.navy},title:{fontSize:13,fontWeight:'700',color:Colors.navy},steps:{borderTopWidth:1,borderBottomWidth:1,borderColor:Colors.border,paddingVertical:14,gap:16},step:{flexDirection:'row',gap:12,alignItems:'center'},stepNumber:{color:Colors.indigo,fontWeight:'700',width:20},section:{gap:14},row:{flexDirection:'row',gap:12},secondary:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,paddingHorizontal:14,paddingVertical:10,borderWidth:1,borderColor:Colors.border,borderRadius:10},link:{fontSize:13,fontWeight:'600',color:Colors.navy},primary:{backgroundColor:Colors.navy,minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:10},primaryText:{color:'#fff',fontSize:14,fontWeight:'700'},disabled:{opacity:.4},input:{minHeight:80,borderWidth:1,borderColor:Colors.border,borderRadius:10,padding:12,color:Colors.navy,textAlignVertical:'top'},gallery:{flexDirection:'row',flexWrap:'wrap',gap:10,marginVertical:8},thumbnail:{width:92,height:92,borderRadius:8},remove:{fontSize:12,color:Colors.textSecondary,paddingVertical:8},batch:{gap:8,borderTopWidth:1,borderColor:Colors.border,paddingTop:16},between:{flexDirection:'row',justifyContent:'space-between',gap:10,flexWrap:'wrap'},status:{fontSize:12,fontWeight:'700',color:Colors.indigo},success:{color:Colors.success},notice:{fontSize:13,lineHeight:20,backgroundColor:Colors.cloud1,padding:14,borderRadius:10,color:Colors.textSecondary},error:{gap:8,padding:14},errorText:{color:Colors.danger},viewer:{flex:1,backgroundColor:Colors.ink},close:{padding:20,alignSelf:'flex-end'}
});
