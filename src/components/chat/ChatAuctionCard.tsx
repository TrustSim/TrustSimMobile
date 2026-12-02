import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import type { AuctionDto } from '../../services/auctionService';
import type { ConsultationSimSuggestion } from '../../services/aiConsultantService';
import { auctionCardState } from '../auction/AuctionCard';
import SimNumber from '../SimNumber';

export function getCarrierAccentColor(carrier?: string): string {
  const lower = (carrier || '').toLowerCase();
  if (lower.includes('viettel')) return Colors.viettel;
  if (lower.includes('vina')) return Colors.vinaphone;
  if (lower.includes('mobi')) return Colors.mobifone;
  return Colors.navy;
}

export function ChatAuctionCard({
  auction,
  now,
  highlightReason,
  onPress,
}: {
  auction: AuctionDto;
  now: number;
  highlightReason?: string;
  onPress: () => void;
}) {
  const state = auctionCardState(auction, now);
  const dutch = ['DUTCH', '1'].includes(String(auction.auctionType).toUpperCase());
  const displayPrice = state.live
    ? auction.currentPrice
    : state.ended && !state.cancelled && (auction.totalBids ?? 0) > 0
      ? auction.currentPrice
      : auction.startingPrice;
  const carrierColor = getCarrierAccentColor(auction.carrierName);
  const dateObj = new Date(state.time);
  const formattedTime = Number.isFinite(dateObj.getTime())
    ? dateObj.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
    : '';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Xem phiên đấu giá ${auction.simPhoneNumber}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.carrierWrap}>
          <View style={[styles.carrierBar, { backgroundColor: carrierColor }]} />
          <Text style={styles.carrier} numberOfLines={1}>
            {auction.carrierName || 'Nhà mạng'}
          </Text>
          <Text style={styles.dot}>·</Text>
          <Text style={styles.typeLabel} numberOfLines={1}>
            {dutch ? 'Hà Lan' : 'Kiểu Anh'}
          </Text>
        </View>
        <View style={[styles.statusBadge, state.live ? styles.statusLive : styles.statusDefault]}>
          {state.live ? <View style={styles.liveDot} /> : null}
          <Text style={[styles.statusText, state.live && styles.statusTextLive]} numberOfLines={1}>
            {state.label}
          </Text>
        </View>
      </View>

      <Text style={styles.phoneNumber}>
        <SimNumber value={auction.simPhoneNumber} />
      </Text>

      {highlightReason ? (
        <Text style={styles.reason} numberOfLines={2}>
          {highlightReason}
        </Text>
      ) : auction.formatRhythmName ? (
        <Text style={styles.meta} numberOfLines={1}>
          {auction.formatRhythmName}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.priceBox}>
          <Text style={styles.priceLabel}>
            {state.live ? 'Giá hiện tại' : state.ended ? 'Giá chốt' : 'Giá khởi điểm'}
          </Text>
          <Text style={styles.priceValue}>{displayPrice.toLocaleString('vi-VN')} ₫</Text>
          {formattedTime && !state.ended ? (
            <Text style={styles.timeHint}>
              {state.timeLabel}: {formattedTime}
            </Text>
          ) : null}
        </View>
        <View style={styles.cta}>
          <Text style={styles.ctaText}>{state.live ? 'Vào phiên' : 'Xem phiên'}</Text>
          <MaterialCommunityIcons name="arrow-right" size={14} color="#fff" />
        </View>
      </View>
    </Pressable>
  );
}

export function ChatSuggestedSimCard({
  sim,
  matchedAuction,
  now,
  onPress,
}: {
  sim: ConsultationSimSuggestion;
  matchedAuction?: AuctionDto;
  now: number;
  onPress: () => void;
}) {
  if (matchedAuction) {
    return (
      <ChatAuctionCard
        auction={matchedAuction}
        now={now}
        highlightReason={sim.highlightReason}
        onPress={onPress}
      />
    );
  }

  const carrierColor = getCarrierAccentColor(sim.carrierName);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Xem SIM ${sim.phoneNumber}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.carrierWrap}>
          <View style={[styles.carrierBar, { backgroundColor: carrierColor }]} />
          <Text style={styles.carrier} numberOfLines={1}>
            {sim.carrierName || 'SIM số đẹp'}
          </Text>
        </View>
        <View style={styles.aiTag}>
          <MaterialCommunityIcons name="auto-fix" size={11} color={Colors.indigo} />
          <Text style={styles.aiTagText}>Đề xuất AI</Text>
        </View>
      </View>

      <Text style={styles.phoneNumber}>
        <SimNumber value={sim.phoneNumber} />
      </Text>

      {sim.highlightReason ? (
        <Text style={styles.reason} numberOfLines={2}>
          {sim.highlightReason}
        </Text>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.priceBox}>
          <Text style={styles.priceLabel}>Giá tham khảo</Text>
          <Text style={styles.priceValue}>
            {sim.price > 0 ? `${sim.price.toLocaleString('vi-VN')} ₫` : 'Liên hệ sàn'}
          </Text>
        </View>
        <View style={styles.cta}>
          <Text style={styles.ctaText}>Xem sàn</Text>
          <MaterialCommunityIcons name="arrow-right" size={14} color="#fff" />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: '#D6DFF5',
    borderTopWidth: 3,
    borderTopColor: Colors.navy,
    borderRadius: 14,
    borderTopRightRadius: 22,
    padding: 12,
    marginTop: 6,
  },
  pressed: { opacity: 0.82 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  carrierWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  carrierBar: {
    width: 3,
    height: 13,
    borderRadius: 2,
  },
  carrier: {
    color: Colors.navy,
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  dot: { color: Colors.textLight, fontSize: 12 },
  typeLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusDefault: {
    backgroundColor: Colors.surfaceMuted,
  },
  statusLive: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  statusTextLive: {
    color: Colors.success,
  },
  aiTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Colors.chipBg,
  },
  aiTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.indigo,
  },
  phoneNumber: {
    color: Colors.navy,
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 8,
    marginBottom: 4,
  },
  reason: {
    color: Colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
    fontStyle: 'italic',
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: 11.5,
    lineHeight: 16,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  priceBox: { flex: 1, minWidth: 0 },
  priceLabel: {
    color: Colors.textMuted,
    fontSize: 10.5,
    fontWeight: '600',
  },
  priceValue: {
    color: Colors.crimson,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  timeHint: {
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 2,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.navy,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 9,
  },
  ctaText: {
    color: '#fff',
    fontSize: 11.5,
    fontWeight: '700',
  },
});
