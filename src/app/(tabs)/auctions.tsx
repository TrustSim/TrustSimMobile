import React from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import AuctionCard from '../../components/auction/AuctionCard';
import AuctionAlertManager from '../../components/auction/AuctionAlertManager';
import { auctionService, AuctionDto } from '../../services/auctionService';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';

export default function AuctionsScreen() {
  const router = useRouter();
  const [now, setNow] = React.useState(Date.now);
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const [refreshing, setRefreshing] = React.useState(false);
  const [items, setItems] = React.useState<AuctionDto[]>([]);
  const [page, setPage] = React.useState(1);
  const [hasNext, setHasNext] = React.useState(false);
  const [type, setType] = React.useState<number>();
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [revision, reload] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    auctionService.list(page, type).then(data => {
      if (active) { setItems(data.items); setHasNext(data.hasNextPage); }
    }).catch(() => { if (active) setError('Không tải được phiên đấu giá. Kéo xuống để thử lại.'); })
      .finally(() => { if (active) { setLoading(false); setRefreshing(false); } });
    return () => { active = false; };
  }, [page, type, revision]);

  const onRefresh = async () => {
    setRefreshing(true);
    reload(value => value + 1);
  };

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.blue} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Header */}
        <View style={styles.header}>
          <Text style={styles.pageTitle}>Đấu Giá</Text>
          <TouchableOpacity onPress={() => { setType(value => value === undefined ? 0 : value === 0 ? 1 : undefined); setPage(1); }} style={styles.filterBtn} accessibilityRole="button" accessibilityLabel="Đổi bộ lọc kiểu đấu giá: tất cả, Anh, Hà Lan">
            <MaterialCommunityIcons name="filter-outline" size={20} color={Colors.navy} />
          </TouchableOpacity>
        </View>
        <Text style={styles.infoText}>Bộ lọc: {type === undefined ? 'Mọi kiểu đấu giá' : type === 0 ? 'Kiểu Anh' : 'Kiểu Hà Lan'}</Text>
        <AuctionAlertManager initial={{ auctionType: type }} />
        {loading && <ActivityIndicator accessibilityLabel="Đang tải phiên" color={Colors.blue} />}
        {!!error && <Text accessibilityRole="alert" style={styles.infoText}>{error}</Text>}
        {!loading && !error && items.map(item => <AuctionCard key={item.id} item={item} now={now} onOpen={() => router.push(`/auctions/${item.id}` as never)} />)}
        {!loading && !error && <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
          <TouchableOpacity disabled={page <= 1} accessibilityRole="button" accessibilityLabel="Trang trước" style={{ minHeight: 48, padding: 12, opacity: page <= 1 ? 0.5 : 1 }} onPress={() => setPage(p => p - 1)}><Text>Trước</Text></TouchableOpacity>
          <Text style={styles.infoText}>Trang {page}</Text>
          <TouchableOpacity disabled={!hasNext} accessibilityRole="button" accessibilityLabel="Trang sau" style={{ minHeight: 48, padding: 12, opacity: !hasNext ? 0.5 : 1 }} onPress={() => setPage(p => p + 1)}><Text>Sau</Text></TouchableOpacity>
        </View>}

        {/* Empty state — placeholder until auction service integrated */}
        {!loading && !error && items.length === 0 && <View style={styles.emptyContainer}>
          <View style={styles.emptyIconBox}>
            <MaterialCommunityIcons name="gavel" size={40} color={Colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>Chưa có phiên đấu giá</Text>
          <Text style={styles.emptyDesc}>
            Các phiên đấu giá SIM đang hoạt động sẽ xuất hiện tại đây.{'\n'}
            Kéo xuống để làm mới.
          </Text>
        </View>}

        {/* Info strip */}
        <View style={styles.infoCard}>
          <MaterialCommunityIcons name="information-outline" size={16} color={Colors.blue} />
          <Text style={styles.infoText}>
            Bạn cần xác thực danh tính (Trust ID) để đặt cọc tham gia đấu giá.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    padding: Spacing.lg,
    flexGrow: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.navy,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.xxxl,
  },
  emptyIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  emptyDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(22,102,197,0.06)',
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.lg,
  },
  infoText: {
    fontSize: 13,
    color: Colors.blue,
    flex: 1,
    lineHeight: 18,
  },
});

