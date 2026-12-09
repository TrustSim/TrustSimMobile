import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BorderRadius, Colors, Shadows } from '../../constants/theme';
import type { AuctionDto } from '../../services/auctionService';
import { getCarrierAccentColor } from '../chat/ChatAuctionCard';
import SimNumber from '../SimNumber';

export function auctionCardState(item: AuctionDto, now: number) {
  const status = String(item.auctionStatus).toUpperCase();
  const cancelled = status === 'CANCELLED' || status === '4';
  const ended = cancelled || status === 'END' || status === '3' || Date.parse(item.endAt) <= now;
  const live = !ended && (status === 'ACTIVE' || status === '2') && Date.parse(item.startAt) <= now;
  const registrationOpen =
    !ended &&
    !live &&
    Date.parse(item.registrationStartAt) <= now &&
    now < Date.parse(item.registrationEndAt);
  const registrationClosed = !ended && !live && Date.parse(item.registrationEndAt) <= now;

  return {
    cancelled,
    ended,
    live,
    registrationOpen,
    label: cancelled
      ? 'Đã hủy'
      : ended
        ? 'Đã kết thúc'
        : live
          ? 'Đang diễn ra'
          : registrationOpen
            ? 'Mở đăng ký'
            : registrationClosed
              ? 'Sắp diễn ra'
              : 'Sắp mở đăng ký',
    cta: live
      ? 'Vào phiên'
      : item.isUserRegistered
        ? 'Xem phiên'
        : registrationOpen
          ? 'Đặt cọc ngay'
          : ended && !cancelled
            ? 'Xem kết quả'
            : 'Xem chi tiết',
    timeLabel: live
      ? 'Kết thúc'
      : registrationOpen
        ? 'Hạn đăng ký'
        : registrationClosed
          ? 'Bắt đầu phiên'
          : 'Mở đăng ký',
    time: live
      ? item.endAt
      : registrationOpen
        ? item.registrationEndAt
        : registrationClosed
          ? item.startAt
          : item.registrationStartAt,
  };
}

export default function AuctionCard({
  item,
  now,
  onOpen,
}: {
  item: AuctionDto;
  now: number;
  onOpen: () => void;
}) {
  const state = auctionCardState(item, now);
  const dutch = ['DUTCH', '1'].includes(String(item.auctionType).toUpperCase());
  const price = state.live
    ? item.currentPrice
    : state.ended && !state.cancelled && (item.totalBids ?? 0) > 0
      ? item.currentPrice
      : item.startingPrice;
  const date = new Date(state.time);
  const formattedTime = Number.isFinite(date.getTime())
    ? date.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      })
    : 'Chưa công bố';

  const interval = (item.dutchDecreaseIntervalSeconds ?? 0) * 1000;
  const elapsed = now - Date.parse(item.startAt);
  const nextDrop = interval > 0 ? now + interval - (elapsed % interval) : NaN;
  const showNextDrop =
    state.live &&
    dutch &&
    (item.dutchDecreaseAmount ?? 0) > 0 &&
    Number.isFinite(nextDrop) &&
    nextDrop < Date.parse(item.endAt);

  const carrierColor = getCarrierAccentColor(item.carrierName);

  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${state.cta} phiên SIM ${item.simPhoneNumber}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {/* Top Row: Carrier + Type + Status Badge */}
      <View style={styles.topRow}>
        <View style={styles.carrierCluster}>
          <View style={[styles.carrierDot, { backgroundColor: carrierColor }]} />
          <Text style={styles.carrierText} numberOfLines={1}>
            {item.carrierName || 'Nhà mạng'}
          </Text>
          <View style={styles.typePill}>
            <Text style={styles.typePillText}>{dutch ? 'Giảm dần' : 'Tăng dần'}</Text>
          </View>
        </View>

        <View
          style={[
            styles.statusPill,
            state.live
              ? styles.statusLive
              : state.registrationOpen
                ? styles.statusOpen
                : styles.statusNeutral,
          ]}
        >
          {state.live ? <View style={styles.liveDot} /> : null}
          <Text
            style={[
              styles.statusText,
              state.live
                ? styles.statusLiveText
                : state.registrationOpen
                  ? styles.statusOpenText
                  : styles.statusNeutralText,
            ]}
          >
            {state.label}
          </Text>
        </View>
      </View>

      {/* SIM Phone Number */}
      <View style={styles.numberBlock}>
        <Text style={styles.simNumber} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          <SimNumber value={item.simPhoneNumber} />
        </Text>
        <View style={styles.subTagRow}>
          {item.formatRhythmName ? (
            <Text style={styles.rhythmText} numberOfLines={1}>
              {item.formatRhythmName}
            </Text>
          ) : null}
          {item.isUserRegistered ? (
            <View style={styles.registeredPill}>
              <MaterialCommunityIcons name="check-circle" size={12} color={Colors.success} />
              <Text style={styles.registeredPillText}>Đã đặt cọc</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Price & Schedule Metrics */}
      <View style={styles.metricsBox}>
        <View style={styles.metricCol}>
          <Text style={styles.metricLabel}>
            {state.live
              ? dutch
                ? 'Giá mua hiện tại'
                : 'Giá hiện tại'
              : 'Giá khởi điểm'}
          </Text>
          <Text style={styles.priceValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {price.toLocaleString('vi-VN')} ₫
          </Text>
          <Text style={styles.depositSub}>
            Cọc:{' '}
            {item.depositAmount > 0 ? `${item.depositAmount.toLocaleString('vi-VN')} ₫` : 'Miễn cọc'}
          </Text>
        </View>

        {!state.ended ? (
          <View style={[styles.metricCol, styles.metricColRight]}>
            <Text style={styles.metricLabel}>{state.timeLabel}</Text>
            <Text style={styles.timeValue}>{formattedTime}</Text>
            <Text style={styles.depositSub}>
              {state.live
                ? `${item.totalBids ?? 0} lượt trả giá`
                : state.registrationOpen
                  ? 'Đang mở cọc'
                  : 'Chờ mở phiên'}
            </Text>
          </View>
        ) : null}
      </View>

      {showNextDrop ? (
        <View style={styles.dropHintRow}>
          <MaterialCommunityIcons name="trending-down" size={14} color={Colors.indigo} />
          <Text style={styles.dropHintText}>
            Mốc giảm tiếp:{' '}
            {new Date(nextDrop).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </Text>
        </View>
      ) : null}

      {/* Footer Row */}
      <View style={styles.footerRow}>
        <Text style={styles.footerCaption} numberOfLines={1}>
          {state.live
            ? 'Trả giá trực tiếp trên Web TrustSim'
            : item.isUserRegistered
              ? 'Sẵn sàng tham gia khi phiên mở'
              : 'Xem lịch trình & quy chế phiên'}
        </Text>

        <View style={[styles.ctaPill, state.live && styles.ctaPillLive]}>
          <Text style={styles.ctaText}>{state.cta}</Text>
          <MaterialCommunityIcons name="arrow-right" size={15} color={Colors.textInverse} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginTop: 12,
    ...Shadows.card,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.992 }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  carrierCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  carrierDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  carrierText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.navy,
    flexShrink: 1,
  },
  typePill: {
    backgroundColor: Colors.cloud1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  typePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.indigo,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    flexShrink: 0,
  },
  statusLive: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
  },
  statusOpen: {
    backgroundColor: Colors.infoLight,
    borderWidth: 1,
    borderColor: Colors.infoBorder,
  },
  statusNeutral: {
    backgroundColor: Colors.surfaceMuted,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusLiveText: {
    color: Colors.success,
  },
  statusOpenText: {
    color: Colors.info,
  },
  statusNeutralText: {
    color: Colors.textSecondary,
  },
  numberBlock: {
    marginTop: 12,
  },
  simNumber: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.navy,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  subTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  rhythmText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  registeredPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
  },
  registeredPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },
  metricsBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: Colors.line,
  },
  metricCol: {
    flex: 1,
  },
  metricColRight: {
    alignItems: 'flex-end',
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  priceValue: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
    marginTop: 3,
  },
  timeValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
    marginTop: 5,
  },
  depositSub: {
    fontSize: 11.5,
    color: Colors.textSecondary,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  dropHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: Colors.cloud1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dropHintText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.indigo,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: Colors.line,
  },
  footerCaption: {
    flex: 1,
    fontSize: 12,
    color: Colors.textMuted,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.navy,
  },
  ctaPillLive: {
    backgroundColor: Colors.indigo,
  },
  ctaText: {
    color: Colors.textInverse,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
