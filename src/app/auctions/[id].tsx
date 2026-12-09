import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { auctionService, AuctionDto } from '../../services/auctionService';
import { signatureService } from '../../services/signatureService';
import AuctionAlertManager from '../../components/auction/AuctionAlertManager';
import { auctionCardState } from '../../components/auction/AuctionCard';
import { getCarrierAccentColor } from '../../components/chat/ChatAuctionCard';
import SimNumber from '../../components/SimNumber';
import { Config } from '../../constants/Config';
import { BorderRadius, Colors, Spacing } from '../../constants/theme';

function formatDateTime(value?: string): string {
  if (!value) return 'Chưa công bố';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Chưa công bố';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatCountdown(targetIso: string | undefined, now: number): string {
  if (!targetIso) return '00:00:00';
  const diff = Math.max(0, Date.parse(targetIso) - now);
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const hms = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  return days > 0 ? `${days} ngày ${hms}` : hms;
}

export default function AuctionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [auction, setAuction] = useState<AuctionDto>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setAuction(await auctionService.detail(id));
    } catch {
      setAuction(undefined);
      setError('Không tìm thấy hoặc không tải được phiên. Kéo xuống để thử lại.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const canRegister =
    auction?.auctionStatus === 'SCHEDULE' &&
    !auction.isUserRegistered &&
    now >= Date.parse(auction.registrationStartAt) &&
    now <= Date.parse(auction.registrationEndAt) &&
    now < Date.parse(auction.startAt);

  async function register() {
    setBusy(true);
    try {
      const eligibilityRes = await signatureService.getSigningEligibility();
      if (eligibilityRes.success && eligibilityRes.data && !eligibilityRes.data.canParticipateInAuction) {
        Alert.alert(
          'Chưa đủ điều kiện đấu giá',
          'Bạn bắt buộc phải thiết lập Mã PIN 6 số và kích hoạt ít nhất 1 Chữ ký số trước khi tham gia đấu giá SIM.',
          [
            { text: 'Để sau', style: 'cancel' },
            { text: 'Thiết lập ngay', onPress: () => router.push('/signatures' as any) },
          ]
        );
        return;
      }

      await auctionService.register(id);
      await load();
      Alert.alert('Đã đăng ký', 'Tiền cọc được xử lý theo quy tắc của phiên.');
    } catch (e) {
      const response = e as { response?: { data?: { message?: string } } };
      const msg = response.response?.data?.message || 'Vui lòng kiểm tra ví, trạng thái phiên và thử lại.';
      if (msg.includes('MISSING_PIN') || msg.includes('MISSING_ACTIVE_SIGNATURE')) {
        Alert.alert('Chưa đủ điều kiện đấu giá', msg, [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Thiết lập ngay', onPress: () => router.push('/signatures' as any) },
        ]);
      } else {
        Alert.alert('Không thể đăng ký', msg);
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  const handleOpenWebAuction = useCallback(async () => {
    const targetId = auction?.id || id;
    if (!targetId) return;
    const url = `${Config.WEB_BASE_URL}/auctions/${targetId}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert('Không thể mở trình duyệt', `Vui lòng truy cập trên Web: ${url}`);
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Không thể mở liên kết', `Vui lòng mở thủ công trên Web: ${url}`);
    }
  }, [auction?.id, id]);

  const state = auction ? auctionCardState(auction, now) : null;
  const isDutch = auction ? ['DUTCH', '1'].includes(String(auction.auctionType).toUpperCase()) : false;
  const primaryPrice = auction
    ? state?.live
      ? auction.currentPrice
      : state?.ended && !state.cancelled && (auction.totalBids ?? 0) > 0
        ? auction.currentPrice
        : auction.startingPrice
    : 0;
  const carrierColor = getCarrierAccentColor(auction?.carrierName);
  const metaTags = auction
    ? [auction.formatRhythmName, ...(auction.categories || [])].filter(Boolean)
    : [];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          style={styles.topBtn}
        >
          <MaterialCommunityIcons name="arrow-left" size={23} color={Colors.navy} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 6 }}>
          <Text style={styles.topTitle} numberOfLines={1}>
            Chi tiết phiên đấu giá
          </Text>
          {auction?.auctionCode ? (
            <Text style={styles.topCode}>{auction.auctionCode}</Text>
          ) : null}
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Làm mới phiên"
          onPress={() => void load()}
          style={styles.refreshBtn}
        >
          <MaterialCommunityIcons name="refresh" size={18} color={Colors.navy} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={Colors.navy} />}
      >
        {loading && !auction ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={Colors.navy} />
            <Text style={styles.loadingText}>Đang tải thông tin phiên đấu giá…</Text>
          </View>
        ) : null}

        {!!error ? (
          <View style={styles.errorCard}>
            <MaterialCommunityIcons name="alert-circle-outline" size={26} color={Colors.danger} />
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
          </View>
        ) : null}

        {auction && state ? (
          <>
            {/* Card 1: SIM Hero + Live Price & Countdown */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <View style={styles.carrierRow}>
                  <View style={[styles.carrierDot, { backgroundColor: carrierColor }]} />
                  <Text style={styles.carrierName}>{auction.carrierName || 'Nhà mạng'}</Text>
                  <Text style={styles.dot}>·</Text>
                  <Text style={styles.auctionType}>
                    {isDutch ? 'Đấu giá giảm dần' : 'Đấu giá tăng dần'}
                  </Text>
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
                  {state.live ? <View style={styles.livePulse} /> : null}
                  <Text
                    style={[
                      styles.statusPillText,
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

              <Text accessibilityRole="header" style={styles.simNumber}>
                <SimNumber value={auction.simPhoneNumber} />
              </Text>

              {metaTags.length > 0 || (auction.totalBids ?? 0) > 0 ? (
                <Text style={styles.metaLine}>
                  {[
                    metaTags.join(' · '),
                    (auction.totalBids ?? 0) > 0 ? `${auction.totalBids} lượt trả giá` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}

              <View style={styles.priceTimeGrid}>
                <View style={styles.metricCol}>
                  <Text style={styles.metricLabel}>
                    {state.live
                      ? isDutch
                        ? 'Giá mua hiện tại'
                        : 'Giá hiện tại'
                      : state.ended && !state.cancelled && (auction.totalBids ?? 0) > 0
                        ? 'Giá chốt phiên'
                        : 'Giá khởi điểm'}
                  </Text>
                  <Text style={styles.priceValue}>{primaryPrice.toLocaleString('vi-VN')} ₫</Text>
                  {state.live && auction.startingPrice > 0 ? (
                    <Text style={styles.metricSub}>
                      Khởi điểm: {auction.startingPrice.toLocaleString('vi-VN')} ₫
                    </Text>
                  ) : null}
                </View>

                <View style={[styles.metricCol, styles.metricColRight]}>
                  <Text style={styles.metricLabel}>
                    {state.ended ? 'Trạng thái' : state.live ? 'Thời gian còn lại' : state.timeLabel}
                  </Text>
                  <Text style={[styles.countdownValue, state.live && { color: Colors.crimson }]}>
                    {state.ended ? 'Đã kết thúc' : formatCountdown(state.time, now)}
                  </Text>
                  <Text style={styles.metricSub}>{formatDateTime(state.time)}</Text>
                </View>
              </View>
            </View>

            {/* Card 2: Participation & Deposit Summary */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Tham gia phiên đấu giá</Text>
                {auction.isUserRegistered ? (
                  <View style={styles.registeredBadge}>
                    <MaterialCommunityIcons name="check-circle" size={13} color={Colors.success} />
                    <Text style={styles.registeredBadgeText}>Đã đặt cọc</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.summaryBox}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Giá khởi điểm</Text>
                  <Text style={styles.summaryValue}>
                    {auction.startingPrice.toLocaleString('vi-VN')} ₫
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tiền cọc đăng ký</Text>
                  <Text style={styles.summaryValue}>
                    {auction.depositAmount > 0
                      ? `${auction.depositAmount.toLocaleString('vi-VN')} ₫`
                      : 'Miễn cọc'}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Trạng thái đăng ký</Text>
                  <Text
                    style={[
                      styles.summaryValue,
                      {
                        color: auction.isUserRegistered
                          ? Colors.success
                          : canRegister
                            ? Colors.indigo
                            : Colors.textSecondary,
                      },
                    ]}
                  >
                    {auction.isUserRegistered
                      ? 'Bạn đã đăng ký phiên này'
                      : canRegister
                        ? 'Cổng đăng ký đang mở'
                        : 'Chưa mở / đã đóng đăng ký'}
                  </Text>
                </View>
              </View>

              {state.live ? (
                <View style={styles.liveCompanionBox}>
                  <View style={styles.liveCompanionTop}>
                    <View style={styles.liveCompanionDot} />
                    <Text style={styles.liveCompanionTitle}>
                      Phiên đang mở trả giá trực tiếp
                    </Text>
                  </View>
                  <Text style={styles.liveCompanionDesc}>
                    {auction.isUserRegistered
                      ? 'Bạn đã đặt cọc thành công. Mở phòng đấu giá trên Web TrustSim để tham gia trả giá thời gian thực.'
                      : 'Cổng đặt cọc đã đóng. Bạn vẫn có thể theo dõi diễn biến giá trực tiếp trên Web TrustSim.'}
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Mở phòng đấu giá trên Web TrustSim"
                    style={styles.liveCompanionCta}
                    activeOpacity={0.88}
                    onPress={() => void handleOpenWebAuction()}
                  >
                    <MaterialCommunityIcons name="open-in-new" size={16} color={Colors.navy} />
                    <Text style={styles.liveCompanionCtaText}>Mở phòng đấu giá trên Web</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {canRegister ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  disabled={busy || loading}
                  style={[styles.primaryCta, (busy || loading) && { opacity: 0.6 }]}
                  onPress={() =>
                    Alert.alert(
                      'Xác nhận đặt cọc đăng ký',
                      `Khóa ${auction.depositAmount.toLocaleString('vi-VN')} ₫ theo quy tắc phiên? Tiền cọc được hoàn 100% nếu bạn không trúng.`,
                      [
                        { text: 'Hủy', style: 'cancel' },
                        { text: 'Đặt cọc & đăng ký', onPress: () => void register() },
                      ]
                    )
                  }
                >
                  {busy ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <MaterialCommunityIcons name="gavel" size={17} color="#fff" />
                  )}
                  <Text style={styles.primaryCtaText}>
                    {busy
                      ? 'Đang đăng ký…'
                      : `Đặt cọc & đăng ký · ${auction.depositAmount.toLocaleString('vi-VN')} ₫`}
                  </Text>
                </TouchableOpacity>
              ) : !state.live && !state.ended && auction.isUserRegistered ? (
                <View style={styles.registeredNoticeBox}>
                  <MaterialCommunityIcons name="check-circle-outline" size={18} color={Colors.success} />
                  <Text style={styles.registeredNoticeText}>
                    Bạn đã đặt cọc thành công. Khi đến giờ mở phiên, hãy vào Web TrustSim để trả giá trực tiếp.
                  </Text>
                </View>
              ) : null}

              <Text style={styles.escrowNote}>
                Tiền giao dịch được ký quỹ an toàn tại TrustSim và chỉ giải ngân sau khi sang tên SIM chính chủ thành công.
              </Text>
            </View>

            {/* Card 3: Schedule & Parameters */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Lịch trình & quy định phiên</Text>
              <View style={styles.scheduleList}>
                <View style={styles.scheduleRow}>
                  <Text style={styles.scheduleLabel}>Mở đăng ký</Text>
                  <Text style={styles.scheduleValue}>{formatDateTime(auction.registrationStartAt)}</Text>
                </View>
                <View style={styles.scheduleRow}>
                  <Text style={styles.scheduleLabel}>Hạn đăng ký</Text>
                  <Text style={styles.scheduleValue}>{formatDateTime(auction.registrationEndAt)}</Text>
                </View>
                <View style={styles.scheduleRow}>
                  <Text style={styles.scheduleLabel}>Bắt đầu phiên</Text>
                  <Text style={styles.scheduleValue}>{formatDateTime(auction.startAt)}</Text>
                </View>
                <View style={styles.scheduleRow}>
                  <Text style={styles.scheduleLabel}>Kết thúc dự kiến</Text>
                  <Text style={styles.scheduleValue}>{formatDateTime(auction.endAt)}</Text>
                </View>
                {!isDutch && auction.minBidStep ? (
                  <View style={styles.scheduleRow}>
                    <Text style={styles.scheduleLabel}>Bước giá tối thiểu</Text>
                    <Text style={styles.scheduleValue}>
                      +{auction.minBidStep.toLocaleString('vi-VN')} ₫
                    </Text>
                  </View>
                ) : null}
                {isDutch && auction.dutchDecreaseAmount ? (
                  <View style={styles.scheduleRow}>
                    <Text style={styles.scheduleLabel}>Mức giảm mỗi nhịp</Text>
                    <Text style={styles.scheduleValue}>
                      -{auction.dutchDecreaseAmount.toLocaleString('vi-VN')} ₫ /{' '}
                      {auction.dutchDecreaseIntervalSeconds || 60}s
                    </Text>
                  </View>
                ) : null}
                <View style={[styles.scheduleRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                  <Text style={styles.scheduleLabel}>Thời hạn thanh toán</Text>
                  <Text style={styles.scheduleValue}>{auction.paymentGracePeriodHours || 24} giờ</Text>
                </View>
              </View>
            </View>

            {/* Card 4: Auction Alert */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Nhận thông báo SIM tương tự</Text>
              <View style={{ marginTop: 10 }}>
                <AuctionAlertManager
                  label="Theo dõi SIM tương tự"
                  initial={{
                    name: `SIM tương tự ${auction.simPhoneNumber}`,
                    carrierId: auction.carrierId,
                    categoryId: auction.categoryIds?.[0],
                    auctionType: isDutch ? 1 : 0,
                    minPrice: Math.floor(auction.startingPrice / 2),
                    maxPrice: Math.ceil(auction.startingPrice * 2),
                  }}
                />
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderColor: Colors.line,
  },
  topBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '800', color: Colors.navy },
  topCode: { fontSize: 11, color: Colors.textMuted, marginTop: 1 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.cloud1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: Spacing.lg, gap: 14, paddingBottom: 40 },
  loadingBox: { paddingVertical: 48, alignItems: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: Colors.textSecondary },
  errorCard: {
    backgroundColor: Colors.dangerLight,
    borderColor: Colors.dangerBorder,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  errorText: { fontSize: 13.5, color: Colors.danger, textAlign: 'center', lineHeight: 20 },
  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 3.5,
    borderTopColor: Colors.navy,
    padding: 16,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  carrierRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  carrierDot: { width: 8, height: 8, borderRadius: 4 },
  carrierName: { fontSize: 13, fontWeight: '700', color: Colors.navy },
  dot: { color: Colors.textLight },
  auctionType: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusLive: { backgroundColor: Colors.successLight, borderWidth: 1, borderColor: Colors.successBorder },
  statusOpen: { backgroundColor: Colors.infoLight, borderWidth: 1, borderColor: Colors.infoBorder },
  statusNeutral: { backgroundColor: Colors.surfaceMuted },
  livePulse: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.success },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  statusLiveText: { color: Colors.success },
  statusOpenText: { color: Colors.info },
  statusNeutralText: { color: Colors.textSecondary },
  simNumber: {
    fontSize: 30,
    fontWeight: '800',
    color: Colors.navy,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    marginTop: 14,
  },
  metaLine: {
    fontSize: 12.5,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: 6,
  },
  priceTimeGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: Colors.line,
  },
  metricCol: { flex: 1 },
  metricColRight: { alignItems: 'flex-end' },
  metricLabel: { fontSize: 11.5, color: Colors.textMuted, fontWeight: '600' },
  priceValue: {
    fontSize: 21,
    fontWeight: '800',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  countdownValue: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
    marginTop: 5,
  },
  metricSub: { fontSize: 11, color: Colors.textMuted, marginTop: 4 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: Colors.navy },
  registeredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
  },
  registeredBadgeText: { fontSize: 11, fontWeight: '700', color: Colors.success },
  summaryBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },
  summaryDivider: { height: 1, backgroundColor: Colors.line },
  summaryLabel: { fontSize: 12.5, color: Colors.textSecondary },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    textAlign: 'right',
  },
  primaryCta: {
    marginTop: 14,
    minHeight: 46,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.navy,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryCtaText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  liveCompanionBox: {
    marginTop: 14,
    backgroundColor: Colors.navy,
    borderRadius: 16,
    padding: 15,
    gap: 10,
  },
  liveCompanionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveCompanionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34D399',
  },
  liveCompanionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  liveCompanionDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#CBD5E1',
  },
  liveCompanionCta: {
    marginTop: 2,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 16,
  },
  liveCompanionCtaText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: Colors.navy,
  },
  registeredNoticeBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successBorder,
    borderRadius: 12,
    padding: 12,
  },
  registeredNoticeText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.success,
    fontWeight: '600',
  },
  escrowNote: {
    marginTop: 12,
    fontSize: 11.5,
    lineHeight: 17,
    color: Colors.textMuted,
  },
  scheduleList: { marginTop: 8 },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: Colors.line,
  },
  scheduleLabel: { fontSize: 12.5, color: Colors.textSecondary },
  scheduleValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.navy,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
});
