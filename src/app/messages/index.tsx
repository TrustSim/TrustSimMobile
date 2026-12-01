import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { chatService, type ChatConversation } from '../../services/chatService';
import {
  aiConsultantService,
  type ConsultationSessionDto,
} from '../../services/aiConsultantService';
import { extractErrorMessage } from '../../services/apiClient';

type HistoryTab = 'ALL' | 'SUPPORT' | 'DIRECT' | 'AI';

type UnifiedHistoryItem =
  | {
      kind: 'HUMAN';
      id: string;
      sortTime: number;
      conversation: ChatConversation;
    }
  | {
      kind: 'AI';
      id: string;
      sortTime: number;
      session: ConsultationSessionDto;
    };

function formatShortTime(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  if (sameDay) {
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function getSupportStatusMeta(status: ChatConversation['supportStatus']) {
  switch (status) {
    case 'PENDING':
      return { label: 'Chờ tiếp nhận', bg: Colors.warningLight, color: Colors.warning };
    case 'CLAIMED':
      return { label: 'Đang hỗ trợ', bg: Colors.successLight, color: Colors.success };
    case 'RESOLVED':
      return { label: 'Đã kết thúc', bg: Colors.surfaceMuted, color: Colors.textSecondary };
    default:
      return null;
  }
}

export default function MessagesScreen() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [aiSessions, setAiSessions] = useState<ConsultationSessionDto[]>([]);
  const [activeTab, setActiveTab] = useState<HistoryTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creatingSupport, setCreatingSupport] = useState(false);

  const load = useCallback(async (silent = false) => {
    try {
      const [humanRes, aiRes] = await Promise.allSettled([
        chatService.list(),
        aiConsultantService.getSessions({ pageIndex: 1, pageSize: 30 }),
      ]);

      if (humanRes.status === 'fulfilled') {
        setConversations(humanRes.value.items);
      } else if (!silent) {
        Alert.alert('Không thể tải tin nhắn', extractErrorMessage(humanRes.reason));
      }

      if (aiRes.status === 'fulfilled') {
        setAiSessions(aiRes.value.items);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => void load(true), 15000);
      return () => clearInterval(timer);
    }, [load])
  );

  const handleRefresh = () => {
    setRefreshing(true);
    void load(true);
  };

  const handleStartSupport = async () => {
    setCreatingSupport(true);
    try {
      const created = await chatService.support();
      router.push({ pathname: '/messages/[id]', params: { id: created.id } });
    } catch (error) {
      Alert.alert('Không thể mở yêu cầu hỗ trợ', extractErrorMessage(error));
    } finally {
      setCreatingSupport(false);
    }
  };

  const unifiedItems = useMemo<UnifiedHistoryItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: UnifiedHistoryItem[] = [];

    if (activeTab === 'ALL' || activeTab === 'SUPPORT' || activeTab === 'DIRECT') {
      for (const conv of conversations) {
        if (activeTab === 'SUPPORT' && conv.type !== 'SUPPORT') continue;
        if (activeTab === 'DIRECT' && conv.type !== 'DIRECT') continue;
        if (
          q &&
          !(conv.displayTitle || '').toLowerCase().includes(q) &&
          !(conv.lastMessagePreview || '').toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({
          kind: 'HUMAN',
          id: `human-${conv.id}`,
          sortTime: conv.lastMessageAt ? Date.parse(conv.lastMessageAt) || 0 : 0,
          conversation: conv,
        });
      }
    }

    if (activeTab === 'ALL' || activeTab === 'AI') {
      for (const session of aiSessions) {
        if (q && !(session.sessionTitle || '').toLowerCase().includes(q)) continue;
        const ts = session.lastMessageDate || session.createdDate;
        list.push({
          kind: 'AI',
          id: `ai-${session.id}`,
          sortTime: ts ? Date.parse(ts) || 0 : 0,
          session,
        });
      }
    }

    list.sort((a, b) => b.sortTime - a.sortTime);
    return list;
  }, [activeTab, aiSessions, conversations, searchQuery]);

  const supportCount = conversations.filter((c) => c.type === 'SUPPORT').length;
  const directCount = conversations.filter((c) => c.type === 'DIRECT').length;
  const tabs: { key: HistoryTab; label: string; count: number }[] = [
    { key: 'ALL', label: 'Tất cả', count: conversations.length + aiSessions.length },
    { key: 'SUPPORT', label: 'Hỗ trợ', count: supportCount },
    { key: 'DIRECT', label: 'Giao dịch', count: directCount },
    { key: 'AI', label: 'AI Bot', count: aiSessions.length },
  ];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Quay lại" style={styles.iconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={Colors.navy} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={styles.title}>Lịch sử trò chuyện</Text>
          <Text style={styles.subtitle}>AI Chuyên Gia, Nhân viên hỗ trợ & Giao dịch</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          style={styles.quickBtnAi}
          onPress={() => router.push('/ai-assistant')}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="auto-fix" size={16} color={Colors.indigo} />
          <Text style={styles.quickBtnAiText}>Chat AI mới</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.quickBtnSupport}
          onPress={handleStartSupport}
          disabled={creatingSupport}
          accessibilityRole="button"
        >
          {creatingSupport ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <MaterialCommunityIcons name="headset" size={16} color="#fff" />
          )}
          <Text style={styles.quickBtnSupportText}>Hỗ trợ mới</Text>
        </TouchableOpacity>
      </View>

      {/* Search bar */}
      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={18} color={Colors.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Tìm theo tên hội thoại hoặc nội dung..."
          placeholderTextColor={Colors.textMuted}
          style={styles.searchInput}
        />
        {searchQuery.length > 0 ? (
          <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Xóa tìm kiếm">
            <MaterialCommunityIcons name="close-circle" size={17} color={Colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[styles.tabPill, active && styles.tabPillActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]} numberOfLines={1}>
                {tab.label}
              </Text>
              {tab.count > 0 ? (
                <Text style={[styles.tabCount, active && styles.tabCountActive]}>{tab.count}</Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Unified List */}
      <ScrollView
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.navy} />}
      >
        {loading ? (
          <ActivityIndicator color={Colors.navy} style={{ marginTop: 40 }} />
        ) : unifiedItems.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <MaterialCommunityIcons name="message-text-outline" size={28} color={Colors.indigo} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có lịch sử hội thoại</Text>
            <Text style={styles.emptyCopy}>
              {activeTab === 'AI'
                ? 'Bắt đầu trò chuyện với AI Chuyên Gia để tư vấn SIM và đấu giá.'
                : activeTab === 'SUPPORT'
                  ? 'Gửi yêu cầu hỗ trợ để kết nối trực tiếp với nhân viên TrustSim.'
                  : activeTab === 'DIRECT'
                    ? 'Trao đổi với người mua hoặc người bán sẽ xuất hiện tại đây.'
                    : 'Mọi hội thoại với AI, nhân viên hỗ trợ và đối tác giao dịch sẽ lưu tại đây.'}
            </Text>
          </View>
        ) : (
          unifiedItems.map((entry) => {
            if (entry.kind === 'AI') {
              const { session } = entry;
              return (
                <TouchableOpacity
                  key={entry.id}
                  style={styles.row}
                  onPress={() =>
                    router.push({ pathname: '/ai-assistant', params: { sessionId: session.id } })
                  }
                  accessibilityRole="button"
                >
                  <View style={[styles.avatar, styles.avatarAi]}>
                    <MaterialCommunityIcons name="auto-fix" size={20} color="#fff" />
                  </View>
                  <View style={styles.rowContent}>
                    <View style={styles.rowHead}>
                      <Text numberOfLines={1} style={styles.name}>
                        {session.sessionTitle || 'Phiên tư vấn AI'}
                      </Text>
                      <Text style={styles.time}>
                        {formatShortTime(session.lastMessageDate || session.createdDate)}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      <View style={styles.badgeAi}>
                        <Text style={styles.badgeAiText}>AI Chuyên Gia</Text>
                      </View>
                      {typeof session.messageCount === 'number' && session.messageCount > 0 ? (
                        <Text style={styles.previewMeta}>{session.messageCount} tin nhắn</Text>
                      ) : (
                        <Text style={styles.previewMeta}>Tư vấn SIM & đấu giá</Text>
                      )}
                    </View>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.textLight} />
                </TouchableOpacity>
              );
            }

            const { conversation } = entry;
            const isSupport = conversation.type === 'SUPPORT';
            const statusMeta = isSupport ? getSupportStatusMeta(conversation.supportStatus) : null;

            return (
              <TouchableOpacity
                key={entry.id}
                style={styles.row}
                onPress={() =>
                  router.push({ pathname: '/messages/[id]', params: { id: conversation.id } })
                }
                accessibilityRole="button"
              >
                <View style={[styles.avatar, isSupport ? styles.avatarSupport : styles.avatarDirect]}>
                  {isSupport ? (
                    <MaterialCommunityIcons name="headset" size={20} color="#fff" />
                  ) : (
                    <Text style={styles.avatarText}>
                      {conversation.displayTitle?.charAt(0)?.toUpperCase() || '?'}
                    </Text>
                  )}
                </View>

                <View style={styles.rowContent}>
                  <View style={styles.rowHead}>
                    <Text numberOfLines={1} style={styles.name}>
                      {conversation.displayTitle || (isSupport ? 'Nhân viên TrustSim' : 'Hội thoại')}
                    </Text>
                    <Text style={styles.time}>{formatShortTime(conversation.lastMessageAt)}</Text>
                  </View>

                  <Text numberOfLines={1} style={styles.preview}>
                    {conversation.lastMessagePreview ||
                      (conversation.supportStatus === 'PENDING'
                        ? 'Đang chờ nhân viên tiếp nhận...'
                        : 'Chưa có tin nhắn')}
                  </Text>

                  <View style={styles.metaRow}>
                    <View style={isSupport ? styles.badgeSupport : styles.badgeDirect}>
                      <Text style={isSupport ? styles.badgeSupportText : styles.badgeDirectText}>
                        {isSupport ? 'Hỗ trợ' : 'Giao dịch'}
                      </Text>
                    </View>
                    {statusMeta ? (
                      <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: statusMeta.color }]}>
                          {statusMeta.label}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                {conversation.unreadCount > 0 ? (
                  <View style={styles.unread}>
                    <Text style={styles.unreadText}>
                      {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
                    </Text>
                  </View>
                ) : (
                  <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.textLight} />
                )}
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderColor: Colors.line,
  },
  iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: Colors.navy, letterSpacing: -0.3 },
  subtitle: { fontSize: 11.5, color: Colors.textSecondary, marginTop: 2 },
  quickActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  quickBtnAi: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 11,
    backgroundColor: Colors.chipBg,
    borderWidth: 1,
    borderColor: '#D5DCFF',
  },
  quickBtnAiText: { fontSize: 12.5, fontWeight: '700', color: Colors.indigo },
  quickBtnSupport: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 11,
    backgroundColor: Colors.navy,
  },
  quickBtnSupportText: { fontSize: 12.5, fontWeight: '700', color: '#fff' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 4,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  searchInput: { flex: 1, fontSize: 13, color: Colors.ink, paddingVertical: 0 },
  tabsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  tabPillActive: {
    backgroundColor: Colors.navy,
    borderColor: Colors.navy,
  },
  tabText: { fontSize: 11.5, fontWeight: '700', color: Colors.textSecondary },
  tabTextActive: { color: '#fff' },
  tabCount: { fontSize: 10, fontWeight: '700', color: Colors.textMuted },
  tabCountActive: { color: '#C7D0FF' },
  list: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 28, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    marginBottom: 8,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  avatar: {
    height: 44,
    width: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarAi: { backgroundColor: Colors.indigo },
  avatarSupport: { backgroundColor: Colors.navy },
  avatarDirect: { backgroundColor: '#E6EBFF' },
  avatarText: { color: Colors.navy, fontSize: 16, fontWeight: '800' },
  rowContent: { flex: 1, minWidth: 0 },
  rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 14, fontWeight: '700', color: Colors.ink },
  time: { fontSize: 10.5, color: Colors.textMuted },
  preview: { fontSize: 12, color: Colors.textSecondary, marginTop: 3 },
  previewMeta: { fontSize: 11, color: Colors.textMuted },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  badgeAi: {
    backgroundColor: Colors.chipBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeAiText: { fontSize: 10, fontWeight: '700', color: Colors.indigo },
  badgeSupport: {
    backgroundColor: '#E8EEFF',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeSupportText: { fontSize: 10, fontWeight: '700', color: Colors.navy },
  badgeDirect: {
    backgroundColor: Colors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeDirectText: { fontSize: 10, fontWeight: '700', color: Colors.textSecondary },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeText: { fontSize: 10, fontWeight: '700' },
  unread: {
    backgroundColor: Colors.crimson,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  empty: {
    marginTop: 52,
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.chipBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.navy },
  emptyCopy: { fontSize: 12.5, color: Colors.textSecondary, textAlign: 'center', lineHeight: 18 },
});
