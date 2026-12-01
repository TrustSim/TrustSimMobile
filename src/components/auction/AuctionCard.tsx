import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import type { AuctionDto } from '../../services/auctionService';
import SimNumber from '../SimNumber';

export function auctionCardState(item: AuctionDto, now: number) {
  const status = String(item.auctionStatus).toUpperCase();
  const cancelled = status === 'CANCELLED' || status === '4';
  const ended = cancelled || status === 'END' || status === '3' || Date.parse(item.endAt) <= now;
  const live = !ended && (status === 'ACTIVE' || status === '2') && Date.parse(item.startAt) <= now;
  const registrationOpen = !ended && !live && Date.parse(item.registrationStartAt) <= now && now < Date.parse(item.registrationEndAt);
  const registrationClosed = !ended && !live && Date.parse(item.registrationEndAt) <= now;
  return {
    cancelled, ended, live, registrationOpen,
    label: cancelled ? 'Đã hủy' : ended ? 'Đã kết thúc' : live ? 'Đang diễn ra' : registrationOpen ? 'Đang nhận đăng ký' : registrationClosed ? 'Đã đóng đăng ký' : 'Sắp mở đăng ký',
    cta: live ? 'Vào phiên' : registrationOpen ? 'Xem & đăng ký' : ended && !cancelled ? 'Xem kết quả' : 'Xem phiên',
    timeLabel: live ? 'Kết thúc' : registrationOpen ? 'Hạn đăng ký' : registrationClosed ? 'Bắt đầu phiên' : 'Mở đăng ký',
    time: live ? item.endAt : registrationOpen ? item.registrationEndAt : registrationClosed ? item.startAt : item.registrationStartAt,
  };
}

export default function AuctionCard({ item, now, onOpen }: { item: AuctionDto; now: number; onOpen: () => void }) {
  const state = auctionCardState(item, now);
  const dutch = ['DUTCH', '1'].includes(String(item.auctionType).toUpperCase());
  const price = state.live ? item.currentPrice : state.ended && !state.cancelled && (item.totalBids ?? 0) > 0 ? item.currentPrice : item.startingPrice;
  const date = new Date(state.time);
  const time = Number.isFinite(date.getTime()) ? date.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'Chưa công bố';
  const interval = (item.dutchDecreaseIntervalSeconds ?? 0) * 1000;
  const elapsed = now - Date.parse(item.startAt);
  const nextDrop = interval > 0 ? now + interval - elapsed % interval : NaN;
  const showNextDrop = state.live && dutch && (item.dutchDecreaseAmount ?? 0) > 0 && nextDrop < Date.parse(item.endAt);
  return <View style={styles.card}>
    <View style={styles.row}>
      <Text style={styles.carrier}>{item.carrierName}</Text>
      <Text style={[styles.badge, state.live && styles.live]}>{state.label}</Text>
    </View>
    <Text style={styles.number}><SimNumber value={item.simPhoneNumber} /></Text>
    <Text style={styles.meta}>{[item.formatRhythmName, dutch ? 'Đấu giá Hà Lan' : 'Đấu giá Anh'].filter(Boolean).join(' · ')}</Text>
    <View style={[styles.row, styles.priceRow]}>
      <View style={styles.column}><Text style={styles.meta}>{state.live ? dutch ? 'Giá mua hiện tại' : 'Giá hiện tại' : state.ended && !state.cancelled && (item.totalBids ?? 0) > 0 ? 'Giá cuối phiên' : 'Giá khởi điểm'}</Text><Text style={styles.price}>{price.toLocaleString('vi-VN')} ₫</Text></View>
      {!state.ended && <View style={styles.column}><Text style={styles.meta}>{state.timeLabel}</Text><Text style={styles.time}>{time}</Text></View>}
    </View>
    {showNextDrop && <Text style={[styles.meta, { marginBottom: 12 }]}>Mốc giảm tiếp: {new Date(nextDrop).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · xem giá mới trong phiên</Text>}
    <View style={styles.row}>
      <Text style={[styles.meta, styles.column]}>{item.totalBids !== undefined ? `${item.totalBids} lượt trả giá` : 'Chi tiết & quy chế phiên'}</Text>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${state.cta} ${item.simPhoneNumber}`} style={({ pressed }) => [styles.button, pressed && styles.pressed]}><Text style={styles.buttonText}>{state.cta}</Text><MaterialCommunityIcons name="arrow-right" size={16} color={Colors.textInverse} /></Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, borderTopWidth: 3, borderTopColor: Colors.navy, borderRadius: 16, borderTopRightRadius: 28, padding: 16, marginTop: 16, boxShadow: '0 4px 16px rgba(0,23,67,0.05)' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  column: { flexShrink: 1 },
  carrier: { color: Colors.navy, fontWeight: '700', fontSize: 14 },
  badge: { color: Colors.textSecondary, backgroundColor: Colors.surfaceMuted, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, fontSize: 12, flexShrink: 1 },
  live: { color: '#166534', backgroundColor: Colors.successLight },
  number: { color: Colors.navy, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 16, marginBottom: 8 },
  meta: { color: Colors.textSecondary, fontSize: 12, lineHeight: 18 },
  priceRow: { borderTopWidth: 1, borderTopColor: Colors.border, marginTop: 16, paddingTop: 12, marginBottom: 12 },
  price: { fontSize: 20, fontWeight: '800', color: Colors.navy, fontVariant: ['tabular-nums'], marginTop: 4 },
  time: { color: Colors.navy, fontWeight: '600', fontSize: 13, marginTop: 4 },
  button: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, backgroundColor: Colors.navy },
  buttonText: { color: Colors.textInverse, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.78 },
});
