import React, { useCallback, useRef, useState } from 'react';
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
import { Colors } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { walletService } from '../../services/walletService';
import { StatementItemDto, UnifiedStatementQueryFilter } from '../../types';

type LedgerFilter = 'ALL' | 'WALLET' | 'AUCTION_DEPOSIT' | 'ESCROW';
type PeriodFilter = 'THIS_MONTH' | 'LAST_MONTH' | 'THREE_MONTHS' | 'ALL' | 'CUSTOM';

function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseVietnameseDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function displayDate(value: string): string {
  return `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;
}

function periodDates(period: PeriodFilter): Pick<UnifiedStatementQueryFilter, 'fromDate' | 'toDate'> {
  const today = new Date();
  if (period === 'THIS_MONTH') return { fromDate: localDate(new Date(today.getFullYear(), today.getMonth(), 1)), toDate: localDate(today) };
  if (period === 'LAST_MONTH') return { fromDate: localDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)), toDate: localDate(new Date(today.getFullYear(), today.getMonth(), 0)) };
  if (period === 'THREE_MONTHS') return { fromDate: localDate(new Date(today.getFullYear(), today.getMonth() - 2, 1)), toDate: localDate(today) };
  return {};
}

function getStatementTitle(type: string, description?: string): string {
  switch (type) {
    case 'TOP_UP':
    case 'TOP_UP_CREDIT':
      return 'Nạp tiền vào ví (VietQR)';
    case 'WITHDRAW':
      return 'Rút tiền về ngân hàng';
    case 'AUCTION_DEPOSIT_LOCK':
      return 'Đặt cọc tham gia đấu giá';
    case 'AUCTION_PROGRESSIVE_DEPOSIT_LOCK':
      return 'Bổ sung tiền cọc đấu giá';
    case 'AUCTION_DEPOSIT_RELEASED':
      return 'Hoàn tiền cọc đấu giá';
    case 'AUCTION_DEPOSIT_FORFEITED':
      return 'Khấu trừ cọc vi phạm';
    case 'ESCROW_HOLD':
      return 'Chuyển vào tiền ký quỹ';
    case 'ESCROW_DEBIT':
      return 'Thanh toán từ tiền ký quỹ';
    case 'ESCROW_REFUNDED':
      return 'Hoàn tiền ký quỹ';
    case 'SELLER_PAYOUT':
      return 'Giải ngân tiền bán SIM';
    case 'AUCTION_COMPENSATION':
      return 'Nhận tiền bồi thường';
    case 'PENALTY':
      return 'Khấu trừ tiền phạt';
    default:
      return description || type || 'Giao dịch tài chính';
  }
}

function getTxStatusMeta(status?: string, direction?: string) {
  if (status === 'FAILED' || status === 'CANCELLED') return { label: 'Thất bại', dot: '#E11D48', color: '#E11D48' };
  if (status === 'PENDING') return { label: 'Đang xử lý', dot: '#F59E0B', color: '#D97706' };
  if (direction === 'LOCK') return { label: 'Tạm giữ', dot: '#4C5FD5', color: '#4C5FD5' };
  switch (status) {
    case 'COMPLETED':
    case 'SUCCESS':
      return { label: 'Hoàn tất', dot: '#10B981', color: '#059669' };
    default:
      return { label: 'Đang xử lý', dot: '#94A3B8', color: '#64748B' };
  }
}

export default function WalletScreen() {
  const router = useRouter();
  const { wallet, escrowBalance, refreshWallet } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [statementItems, setStatementItems] = useState<StatementItemDto[]>([]);
  const [filter, setFilter] = useState<LedgerFilter>('ALL');
  const [period, setPeriod] = useState<PeriodFilter>('THIS_MONTH');
  const [direction, setDirection] = useState<'ALL' | 'CREDIT' | 'DEBIT' | 'LOCK'>('ALL');
  const [searchText, setSearchText] = useState('');
  const [keyword, setKeyword] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [customDates, setCustomDates] = useState<{ fromDate: string; toDate: string } | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const requestId = useRef(0);

  const fetchRecentHistory = useCallback(async (nextPage = 1) => {
    const currentRequest = ++requestId.current;
    if (nextPage === 1) setLoading(true);
    else setLoadingMore(true);
    setHistoryError(null);
    try {
      const dates = period === 'CUSTOM' && customDates ? customDates : periodDates(period);
      const res = await walletService.getStatement({
        pageIndex: nextPage,
        pageSize: 20,
        sortBy: 1,
        sortOrder: 0,
        ...dates,
        ...(filter !== 'ALL' ? { sourceType: filter } : {}),
        ...(direction !== 'ALL' ? { direction } : {}),
        ...(keyword ? { keyword } : {}),
      });
      if (currentRequest !== requestId.current) return;
      if (res.success && res.data?.items) {
        setStatementItems((previous) => nextPage === 1 ? res.data.items : [...previous, ...res.data.items]);
        setPage(nextPage);
        setHasMore(res.data.hasNextPage);
        return;
      }
      setHistoryError(res.message || 'Không tải được lịch sử giao dịch.');
      if (nextPage === 1) setStatementItems([]);
    } catch {
      if (currentRequest !== requestId.current) return;
      setHistoryError('Không tải được lịch sử giao dịch. Vui lòng thử lại.');
      if (nextPage === 1) setStatementItems([]);
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [period, customDates, filter, direction, keyword]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([refreshWallet(), fetchRecentHistory(1)]);
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      refreshWallet();
      fetchRecentHistory(1);
      return () => { requestId.current += 1; };
    }, [refreshWallet, fetchRecentHistory])
  );

  const availableBal = wallet?.availableBalance ?? 0;
  const depositBal = wallet?.lockedBalance ?? 0;
  const escrowBal = wallet?.escrowBalance ?? escrowBalance ?? 0;

  const applyCustomDates = () => {
    const fromDate = parseVietnameseDate(customFrom);
    const toDate = parseVietnameseDate(customTo);
    if (!fromDate || !toDate || fromDate > toDate) {
      setHistoryError('Nhập khoảng ngày hợp lệ theo định dạng dd/mm/yyyy.');
      return;
    }
    setHistoryError(null);
    setCustomDates({ fromDate, toDate });
    setPeriod('CUSTOM');
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View pointerEvents="none" style={styles.cloudGlow} />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.navy} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Số dư là điểm nhìn đầu tiên. */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Số dư khả dụng</Text>

          <Text
            style={styles.heroBalanceValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
          >
            {availableBal.toLocaleString('vi-VN')}{' '}
            <Text style={styles.heroCurrency}>₫</Text>
          </Text>

          {/* Action Pills */}
          <View style={styles.heroBtnRow}>
            <TouchableOpacity
              style={styles.heroPrimaryBtn}
              onPress={() => router.push('/deposit')}
              activeOpacity={0.88}
            >
              <MaterialCommunityIcons name="plus" size={17} color="#001743" />
              <Text style={styles.heroPrimaryBtnText}>Nạp tiền</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.heroSecondaryBtn}
              onPress={() => router.push('/withdraw')}
              activeOpacity={0.85}
            >
              <MaterialCommunityIcons name="arrow-top-right" size={17} color="#FFFFFF" />
              <Text style={styles.heroSecondaryBtnText}>Rút tiền</Text>
            </TouchableOpacity>
          </View>

          {/* Docked 2-Column Sub-Balances */}
          <View style={styles.heroStatsBar}>
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatCaption}>Tiền ký quỹ</Text>
              <Text
                style={styles.heroStatAmount}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {escrowBal.toLocaleString('vi-VN')} ₫
              </Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStatCol}>
              <Text style={styles.heroStatCaption}>Cọc đấu giá</Text>
              <Text
                style={styles.heroStatAmount}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {depositBal.toLocaleString('vi-VN')} ₫
              </Text>
            </View>
          </View>
        </View>

        {/* Lịch sử theo tháng, truy vấn trực tiếp trên API. */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Biến động số dư</Text>
          <TouchableOpacity onPress={() => setShowFilters(!showFilters)} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel="Bộ lọc giao dịch">
            <MaterialCommunityIcons name="tune-variant" size={20} color={Colors.navy} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchRow}>
          <MaterialCommunityIcons name="magnify" size={20} color="#98A1B3" />
          <TextInput
            style={styles.searchInput}
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={() => setKeyword(searchText.trim())}
            returnKeyType="search"
            placeholder="Tìm mã hoặc nội dung giao dịch"
            placeholderTextColor="#98A1B3"
          />
          <TouchableOpacity onPress={() => setKeyword(searchText.trim())} accessibilityRole="button" accessibilityLabel="Tìm giao dịch">
            <Text style={styles.searchAction}>Tìm</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {([
            { key: 'THIS_MONTH', label: 'Tháng này' },
            { key: 'LAST_MONTH', label: 'Tháng trước' },
            { key: 'THREE_MONTHS', label: '3 tháng' },
            { key: 'ALL', label: 'Toàn bộ' },
          ] as { key: PeriodFilter; label: string }[]).map((item) => (
            <TouchableOpacity key={item.key} style={[styles.filterPill, period === item.key && styles.filterPillActive]} onPress={() => setPeriod(item.key)} activeOpacity={0.8}>
              <Text style={[styles.filterPillText, period === item.key && styles.filterPillTextActive]}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {period === 'CUSTOM' && customDates && (
          <Text style={styles.customRangeText}>Từ {displayDate(customDates.fromDate)} đến {displayDate(customDates.toDate)}</Text>
        )}

        {showFilters && (
          <View style={styles.advancedFilters}>
            <Text style={styles.filterLabel}>Khoảng ngày</Text>
            <View style={styles.dateRow}>
              <TextInput style={styles.dateInput} value={customFrom} onChangeText={setCustomFrom} placeholder="Từ dd/mm/yyyy" placeholderTextColor="#98A1B3" keyboardType="numbers-and-punctuation" />
              <TextInput style={styles.dateInput} value={customTo} onChangeText={setCustomTo} placeholder="Đến dd/mm/yyyy" placeholderTextColor="#98A1B3" keyboardType="numbers-and-punctuation" />
            </View>
            <TouchableOpacity onPress={applyCustomDates} style={styles.applyDateButton}><Text style={styles.applyDateText}>Áp dụng khoảng ngày</Text></TouchableOpacity>
            <Text style={styles.filterLabel}>Dòng tiền</Text>
            <View style={styles.directionRow}>
              {([{ key: 'ALL', label: 'Tất cả' }, { key: 'CREDIT', label: 'Tiền vào' }, { key: 'DEBIT', label: 'Tiền ra' }, { key: 'LOCK', label: 'Tạm giữ' }] as { key: 'ALL' | 'CREDIT' | 'DEBIT' | 'LOCK'; label: string }[]).map((item) => (
                <TouchableOpacity key={item.key} style={[styles.filterPill, direction === item.key && styles.filterPillActive]} onPress={() => setDirection(item.key)}><Text style={[styles.filterPillText, direction === item.key && styles.filterPillTextActive]}>{item.label}</Text></TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'WALLET', label: 'Nạp / Rút' },
              { key: 'AUCTION_DEPOSIT', label: 'Cọc đấu giá' },
              { key: 'ESCROW', label: 'Tiền ký quỹ' },
            ] as { key: LedgerFilter; label: string }[]
          ).map((item) => {
            const active = filter === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(item.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {historyError && <Text style={styles.errorText}>{historyError}</Text>}
        {loading ? (
          <View style={styles.emptyPanel}><ActivityIndicator color={Colors.navy} /><Text style={styles.emptyTitle}>Đang tải giao dịch...</Text></View>
        ) : historyError && statementItems.length === 0 ? (
          <TouchableOpacity style={styles.emptyPanel} onPress={() => fetchRecentHistory(1)}>
            <Text style={styles.emptyTitle}>Thử tải lại giao dịch</Text>
          </TouchableOpacity>
        ) : statementItems.length === 0 ? (
          <View style={styles.emptyPanel}>
            <View style={styles.emptyIconCircle}>
              <MaterialCommunityIcons
                name="receipt-text-outline"
                size={24}
                color="#001743"
              />
            </View>
            <Text style={styles.emptyTitle}>Không có giao dịch trong khoảng này</Text>
          </View>
        ) : (
          <View style={styles.txStack}>
            {statementItems.map((tx, idx) => {
              const isCredit = tx.direction === 'CREDIT';
              const isLock = tx.direction === 'LOCK';
              const txDate = tx.createdAt
                ? new Date(tx.createdAt).toLocaleString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '—';

              const iconName = isCredit
                ? 'arrow-bottom-left'
                : isLock
                ? 'shield-lock-outline'
                : 'arrow-top-right';

              const statusMeta = getTxStatusMeta(tx.status, tx.direction);

              return (
                <View key={tx.id || idx} style={styles.txCard}>
                  <View style={styles.txTopRow}>
                    <View style={styles.txIconSquircle}>
                      <MaterialCommunityIcons name={iconName} size={19} color="#001743" />
                    </View>
                    <View style={styles.txMetaCol}>
                      <Text style={styles.txTitle} numberOfLines={2}>
                        {getStatementTitle(tx.transactionType, tx.description)}
                      </Text>
                      <View style={styles.txStatusRow}>
                        <View style={[styles.txStatusDot, { backgroundColor: statusMeta.dot }]} />
                        <Text style={[styles.txStatusText, { color: statusMeta.color }]}>
                          {statusMeta.label}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.txBottomRow}>
                    <Text style={styles.txSub} numberOfLines={1}>{txDate}</Text>
                    <Text style={[styles.txAmount, { color: isCredit ? '#059669' : '#001743' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                      {isCredit ? '+' : '-'}{Math.abs(tx.amount).toLocaleString('vi-VN')} ₫
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        {hasMore && !loading && (
          <TouchableOpacity style={styles.loadMoreButton} onPress={() => fetchRecentHistory(page + 1)} disabled={loadingMore}>
            {loadingMore ? <ActivityIndicator color={Colors.navy} /> : <Text style={styles.loadMoreText}>Xem thêm giao dịch</Text>}
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F7F8FD',
  },
  cloudGlow: {
    position: 'absolute',
    top: 80,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: '#DFE5FF',
    opacity: 0.78,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 114,
  },

  // Balance hero
  heroCard: {
    backgroundColor: '#001743',
    borderRadius: 20,
    padding: 22,
    marginBottom: 24,
    shadowColor: '#001743',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.68)',
    marginBottom: 8,
  },
  heroBalanceValue: {
    fontSize: 31,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.8,
    marginBottom: 20,
  },
  heroCurrency: {
    fontSize: 20,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.6)',
  },
  heroBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  heroPrimaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 9999,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroPrimaryBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#001743',
  },
  heroSecondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroSecondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroStatsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  heroStatCol: {
    flex: 1,
  },
  heroStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    marginHorizontal: 12,
  },
  heroStatCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 2,
  },
  heroStatAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },

  // 3. Statement Header & Filters
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#001743',
    letterSpacing: -0.4,
  },
  searchRow: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(0,23,67,0.08)',
    borderRadius: 13,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0B1630',
    paddingVertical: 0,
  },
  searchAction: {
    color: '#001743',
    fontWeight: '700',
    fontSize: 13,
  },
  advancedFilters: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(0,23,67,0.08)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  filterLabel: {
    color: '#5B6477',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  dateRow: { flexDirection: 'row', gap: 8 },
  dateInput: {
    flex: 1,
    height: 42,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: '#F7F8FD',
    borderWidth: 1,
    borderColor: 'rgba(0,23,67,0.08)',
    color: '#0B1630',
    fontSize: 12,
  },
  applyDateButton: { alignSelf: 'flex-end', paddingVertical: 10, marginBottom: 8 },
  applyDateText: { color: '#001743', fontSize: 12, fontWeight: '700' },
  directionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  errorText: { color: '#B42332', fontSize: 12, marginBottom: 12 },
  customRangeText: { fontSize: 12, color: '#5B6477', marginBottom: 12 },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 9999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0, 23, 67, 0.06)',
  },
  filterPillActive: {
    backgroundColor: '#001743',
    borderColor: '#001743',
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },

  // 4. Transaction Cards
  emptyPanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(0, 23, 67, 0.05)',
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F1F4FB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#64748B',
  },
  txStack: {
    gap: 10,
  },
  txCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(0, 23, 67, 0.05)',
    shadowColor: '#001743',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 1,
    gap: 12,
  },
  txTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  txBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,23,67,0.06)',
    paddingTop: 10,
    gap: 8,
  },
  loadMoreButton: { alignItems: 'center', paddingVertical: 16 },
  loadMoreText: { color: '#001743', fontSize: 13, fontWeight: '700' },
  txIconSquircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#F1F4FB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  txMetaCol: {
    flex: 1,
  },
  txTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#001743',
  },
  txSub: {
    flexShrink: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  txAmount: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  txStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  txStatusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  txStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
