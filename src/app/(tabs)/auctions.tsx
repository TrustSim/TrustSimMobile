import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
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
import AuctionAlertManager from '../../components/auction/AuctionAlertManager';
import AuctionCard from '../../components/auction/AuctionCard';
import {
  BorderRadius,
  Colors,
  FLOATING_NAV_SPACE,
  Shadows,
  Spacing,
} from '../../constants/theme';
import {
  ActiveAuctionStatusFilter,
  AuctionDto,
  auctionService,
  isEndedOrHiddenAuction,
} from '../../services/auctionService';

type AuctionTypeFilter = undefined | 0 | 1;

const TYPE_FILTERS: { value: AuctionTypeFilter; label: string }[] = [
  { value: undefined, label: 'Mọi kiểu' },
  { value: 0, label: 'Tăng dần' },
  { value: 1, label: 'Giảm dần' },
];

export default function AuctionsScreen() {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [statusTab, setStatusTab] = useState<ActiveAuctionStatusFilter>('SCHEDULE');
  const [type, setType] = useState<AuctionTypeFilter>(undefined);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AuctionDto[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [counts, setCounts] = useState({ SCHEDULE: 0, ACTIVE: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedKeyword(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  useFocusEffect(
    useCallback(() => {
      setRevision((v) => v + 1);
    }, [])
  );

  // Load counts for both active tabs (Sắp mở phiên & Đang diễn ra) — never ended auctions
  useEffect(() => {
    let active = true;
    const kw = debouncedKeyword || undefined;
    Promise.allSettled([
      auctionService.list(1, type, kw, 1, 'SCHEDULE'),
      auctionService.list(1, type, kw, 1, 'ACTIVE'),
    ]).then(([schedRes, activeRes]) => {
      if (!active) return;
      setCounts({
        SCHEDULE: schedRes.status === 'fulfilled' ? schedRes.value.totalCount ?? 0 : 0,
        ACTIVE: activeRes.status === 'fulfilled' ? activeRes.value.totalCount ?? 0 : 0,
      });
    });
    return () => {
      active = false;
    };
  }, [type, debouncedKeyword, revision]);

  // Load paginated list for current status tab
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    auctionService
      .list(page, type, debouncedKeyword || undefined, 15, statusTab)
      .then((data) => {
        if (!active) return;
        const filtered = (data.items || []).filter((item) => !isEndedOrHiddenAuction(item));
        setItems(filtered);
        setHasNext(Boolean(data.hasNextPage));
      })
      .catch(() => {
        if (active) setError('Không tải được danh sách phiên đấu giá. Kéo xuống để thử lại.');
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      active = false;
    };
  }, [page, type, debouncedKeyword, statusTab, revision]);

  const visibleItems = useMemo(
    () => items.filter((item) => !isEndedOrHiddenAuction(item, now)),
    [items, now]
  );

  const onRefresh = () => {
    setRefreshing(true);
    setNow(Date.now());
    setRevision((v) => v + 1);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedKeyword('');
    setType(undefined);
    setPage(1);
  };

  const totalOpenCount = counts.SCHEDULE + counts.ACTIVE;

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View pointerEvents="none" style={styles.cloudGlow} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.navy} />
        }
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <MaterialCommunityIcons name="arrow-left" size={21} color={Colors.navy} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={styles.pageTitle}>Sàn đấu giá</Text>
            <Text style={styles.pageSubtitle}>Theo dõi & đặt cọc trước giờ mở phiên</Text>
          </View>

          <View style={styles.totalPill}>
            <Text style={styles.totalPillText}>{totalOpenCount} phiên</Text>
          </View>
        </View>

        {/* Search Input */}
        <View style={styles.searchBox}>
          <MaterialCommunityIcons name="magnify" size={20} color={Colors.textMuted} />
          <TextInput
            value={searchInput}
            onChangeText={setSearchInput}
            placeholder="Tìm số SIM (VD: 6868, 8888...)"
            placeholderTextColor={Colors.textLight}
            style={styles.searchInput}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Tìm số SIM đấu giá"
          />
          {searchInput.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearchInput('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Xóa từ khóa tìm kiếm"
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* 2 Status Tabs ONLY: Sắp mở phiên & Đang diễn ra */}
        <View style={styles.segmentedBar}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setStatusTab('SCHEDULE');
              setPage(1);
            }}
            style={[styles.segmentBtn, statusTab === 'SCHEDULE' && styles.segmentBtnActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: statusTab === 'SCHEDULE' }}
          >
            <Text
              style={[styles.segmentText, statusTab === 'SCHEDULE' && styles.segmentTextActive]}
            >
              Sắp mở phiên
            </Text>
            <View
              style={[styles.segmentBadge, statusTab === 'SCHEDULE' && styles.segmentBadgeActive]}
            >
              <Text
                style={[
                  styles.segmentBadgeText,
                  statusTab === 'SCHEDULE' && styles.segmentBadgeTextActive,
                ]}
              >
                {counts.SCHEDULE}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setStatusTab('ACTIVE');
              setPage(1);
            }}
            style={[styles.segmentBtn, statusTab === 'ACTIVE' && styles.segmentBtnActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: statusTab === 'ACTIVE' }}
          >
            {counts.ACTIVE > 0 ? (
              <View
                style={[
                  styles.liveIndicator,
                  statusTab === 'ACTIVE' && styles.liveIndicatorOnDark,
                ]}
              />
            ) : null}
            <Text style={[styles.segmentText, statusTab === 'ACTIVE' && styles.segmentTextActive]}>
              Đang diễn ra
            </Text>
            <View
              style={[styles.segmentBadge, statusTab === 'ACTIVE' && styles.segmentBadgeActive]}
            >
              <Text
                style={[
                  styles.segmentBadgeText,
                  statusTab === 'ACTIVE' && styles.segmentBadgeTextActive,
                ]}
              >
                {counts.ACTIVE}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Auction Type Chips */}
        <View style={styles.chipRow}>
          {TYPE_FILTERS.map((opt) => {
            const active = type === opt.value;
            return (
              <TouchableOpacity
                key={opt.label}
                onPress={() => {
                  setType(opt.value);
                  setPage(1);
                }}
                activeOpacity={0.8}
                style={[styles.filterChip, active && styles.filterChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Companion Mode Info Strip */}
        <View style={styles.companionBanner}>
          <MaterialCommunityIcons
            name={statusTab === 'ACTIVE' ? 'monitor-cellphone' : 'shield-check-outline'}
            size={18}
            color={Colors.indigo}
          />
          <Text style={styles.companionBannerText}>
            {statusTab === 'ACTIVE'
              ? 'Trả giá thời gian thực được thực hiện trên Web TrustSim. Chọn phiên để xem chi tiết hoặc mở phòng đấu giá.'
              : 'Đặt cọc trực tiếp trên ứng dụng trước hạn đăng ký để đủ điều kiện tham gia trả giá.'}
          </Text>
        </View>

        {/* Alert Preference Trigger */}
        <View style={styles.alertWrap}>
          <AuctionAlertManager
            label="Nhận thông báo khi có SIM phù hợp"
            initial={{ auctionType: type }}
          />
        </View>

        {/* Loading / Error / List */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={Colors.navy} />
            <Text style={styles.loadingText}>Đang tải danh sách phiên đấu giá…</Text>
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <MaterialCommunityIcons name="alert-circle-outline" size={24} color={Colors.danger} />
            <Text accessibilityRole="alert" style={styles.errorText}>
              {error}
            </Text>
            <TouchableOpacity onPress={onRefresh} style={styles.retryBtn} activeOpacity={0.85}>
              <Text style={styles.retryBtnText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : visibleItems.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <MaterialCommunityIcons name="gavel" size={32} color={Colors.navy} />
            </View>
            <Text style={styles.emptyTitle}>
              {debouncedKeyword || type !== undefined
                ? 'Không tìm thấy phiên phù hợp'
                : statusTab === 'ACTIVE'
                  ? 'Hiện chưa có phiên đang diễn ra'
                  : 'Chưa có phiên sắp mở'}
            </Text>
            <Text style={styles.emptyDesc}>
              {debouncedKeyword || type !== undefined
                ? 'Thử thay đổi từ khóa hoặc bộ lọc kiểu đấu giá để xem thêm phiên khác.'
                : statusTab === 'ACTIVE'
                  ? 'Bạn có thể chuyển sang tab Sắp mở phiên để xem lịch và đặt cọc trước.'
                  : 'Các phiên đấu giá SIM mới sẽ xuất hiện tại đây ngay khi được mở lịch.'}
            </Text>
            {debouncedKeyword || type !== undefined ? (
              <TouchableOpacity
                onPress={handleClearFilters}
                style={styles.emptyActionBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.emptyActionBtnText}>Xóa bộ lọc</Text>
              </TouchableOpacity>
            ) : statusTab === 'ACTIVE' && counts.SCHEDULE > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setStatusTab('SCHEDULE');
                  setPage(1);
                }}
                style={styles.emptyActionBtn}
                activeOpacity={0.85}
              >
                <Text style={styles.emptyActionBtnText}>
                  Xem {counts.SCHEDULE} phiên sắp mở
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <>
            {visibleItems.map((item) => (
              <AuctionCard
                key={item.id}
                item={item}
                now={now}
                onOpen={() => router.push(`/auctions/${item.id}` as never)}
              />
            ))}

            {page > 1 || hasNext ? (
              <View style={styles.paginationRow}>
                <TouchableOpacity
                  disabled={page <= 1}
                  accessibilityRole="button"
                  accessibilityLabel="Trang trước"
                  style={[styles.pageBtn, page <= 1 && styles.pageBtnDisabled]}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <MaterialCommunityIcons name="chevron-left" size={18} color={Colors.navy} />
                  <Text style={styles.pageBtnText}>Trước</Text>
                </TouchableOpacity>

                <Text style={styles.pageIndicator}>Trang {page}</Text>

                <TouchableOpacity
                  disabled={!hasNext}
                  accessibilityRole="button"
                  accessibilityLabel="Trang sau"
                  style={[styles.pageBtn, !hasNext && styles.pageBtnDisabled]}
                  onPress={() => setPage((p) => p + 1)}
                >
                  <Text style={styles.pageBtnText}>Sau</Text>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.navy} />
                </TouchableOpacity>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.cloud1,
  },
  cloudGlow: {
    position: 'absolute',
    top: 40,
    right: -90,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#DFE5FF',
    opacity: 0.85,
  },
  scroll: {
    paddingHorizontal: Spacing.xl,
    paddingTop: 10,
    paddingBottom: FLOATING_NAV_SPACE + 24,
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.navy,
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  totalPill: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  totalPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.indigo,
    fontVariant: ['tabular-nums'],
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 12,
    ...Shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.navy,
    paddingVertical: 0,
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  segmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: Colors.navy,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.textInverse,
  },
  segmentBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.cloud1,
  },
  segmentBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  segmentBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.indigo,
    fontVariant: ['tabular-nums'],
  },
  segmentBadgeTextActive: {
    color: Colors.textInverse,
  },
  liveIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  liveIndicatorOnDark: {
    backgroundColor: '#34D399',
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.indigo,
    borderColor: Colors.indigo,
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.textInverse,
  },
  companionBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  companionBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17.5,
    color: Colors.textSecondary,
  },
  alertWrap: {
    marginBottom: 4,
  },
  loadingWrap: {
    paddingVertical: 44,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  errorCard: {
    marginTop: 12,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.dangerBorder,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    fontSize: 13.5,
    color: Colors.danger,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.navy,
  },
  retryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textInverse,
  },
  emptyCard: {
    marginTop: 12,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 32,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  emptyIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.cloud1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.navy,
    textAlign: 'center',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyActionBtn: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.navy,
  },
  emptyActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textInverse,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  pageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pageBtnDisabled: {
    opacity: 0.45,
  },
  pageBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.navy,
  },
  pageIndicator: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
