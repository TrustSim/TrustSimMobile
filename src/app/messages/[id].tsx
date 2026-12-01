import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { chatService, type ChatConversation, type ChatMessage } from '../../services/chatService';
import { auctionService, type AuctionDto } from '../../services/auctionService';
import { extractErrorMessage } from '../../services/apiClient';
import { ChatKeyboardView } from '../../components/ChatKeyboardView';
import { ChatAuctionCard } from '../../components/chat/ChatAuctionCard';

const PHONE_REGEX = /\b0[35789](?:[\s.-]?\d){8}\b/g;
const AUCTION_LINK_REGEX = /\/auctions\/([0-9a-fA-F-]{36})/g;

function extractMentionedAuctions(
  content: string,
  byPhone: Map<string, AuctionDto>,
  byId: Map<string, AuctionDto>
): AuctionDto[] {
  const found: AuctionDto[] = [];
  const seenIds = new Set<string>();

  for (const match of content.matchAll(AUCTION_LINK_REGEX)) {
    const id = match[1]?.toLowerCase();
    const auction = id ? byId.get(id) : undefined;
    if (auction && !seenIds.has(auction.id)) {
      seenIds.add(auction.id);
      found.push(auction);
    }
  }

  for (const match of content.matchAll(PHONE_REGEX)) {
    const digits = match[0].replace(/\D/g, '');
    const auction = byPhone.get(digits);
    if (auction && !seenIds.has(auction.id)) {
      seenIds.add(auction.id);
      found.push(auction);
    }
  }

  return found.slice(0, 3);
}

export default function ChatConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [auctions, setAuctions] = useState<AuctionDto[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [openingNewSupport, setOpeningNewSupport] = useState(false);
  const [page, setPage] = useState(1);
  const [hasOlder, setHasOlder] = useState(false);
  const [now] = useState(() => Date.now());
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const auctionIndex = useMemo(() => {
    const byPhone = new Map<string, AuctionDto>();
    const byId = new Map<string, AuctionDto>();
    for (const a of auctions) {
      byId.set(a.id.toLowerCase(), a);
      const digits = (a.simPhoneNumber || '').replace(/\D/g, '');
      if (digits.length === 10 && !byPhone.has(digits)) {
        byPhone.set(digits, a);
      }
    }
    return { byPhone, byId };
  }, [auctions]);

  useEffect(() => {
    void auctionService
      .list(1, undefined, undefined, 50)
      .then((res) => setAuctions(res.items))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [list, pageResult] = await Promise.all([chatService.list(), chatService.messages(id)]);
      const current = list.items.find((item) => item.id === id);
      if (!current) throw new Error('Cuộc hội thoại không tồn tại hoặc bạn không có quyền truy cập.');
      setConversation(current);
      setMessages(pageResult.items);
      setPage(1);
      setHasOlder(pageResult.hasNextPage);
      void chatService.read(id).catch(() => {});
    } catch (error) {
      Alert.alert('Không thể mở hội thoại', extractErrorMessage(error), [
        { text: 'Quay lại', onPress: () => router.back() },
      ]);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useFocusEffect(
    useCallback(() => {
      void load();
      const timer = setInterval(() => {
        if (!id) return;
        void chatService
          .messages(id)
          .then((result) => {
            setMessages((items) => [
              ...result.items,
              ...items.filter((item) => !result.items.some((fresh) => fresh.id === item.id)),
            ]);
            void chatService.read(id).catch(() => {});
          })
          .catch(() => {});
      }, 8000);
      return () => clearInterval(timer);
    }, [id, load])
  );

  const send = async () => {
    if (!id || !draft.trim() || sending) return;
    const content = draft.trim();
    setSending(true);
    try {
      const message = await chatService.send(id, content);
      setMessages((items) => [message, ...items.filter((item) => item.id !== message.id)]);
      setDraft('');
      requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
    } catch (error) {
      Alert.alert('Không thể gửi tin nhắn', extractErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  const loadOlder = async () => {
    if (!id || !hasOlder) return;
    try {
      const older = await chatService.messages(id, page + 1);
      setMessages((items) => [
        ...items,
        ...older.items.filter((message) => !items.some((item) => item.id === message.id)),
      ]);
      setPage(page + 1);
      setHasOlder(older.hasNextPage);
    } catch (error) {
      Alert.alert('Không thể tải tin cũ', extractErrorMessage(error));
    }
  };

  const handleCreateNewSupport = async () => {
    setOpeningNewSupport(true);
    try {
      const next = await chatService.support();
      router.replace({ pathname: '/messages/[id]', params: { id: next.id } });
    } catch (error) {
      Alert.alert('Không thể tạo yêu cầu mới', extractErrorMessage(error));
    } finally {
      setOpeningNewSupport(false);
    }
  };

  const isSupport = conversation?.type === 'SUPPORT';
  const canReply = Boolean(conversation) && (!isSupport || conversation?.supportStatus !== 'RESOLVED');
  const subtitle = isSupport
    ? conversation?.supportStatus === 'PENDING'
      ? 'Đang chờ nhân viên tiếp nhận'
      : conversation?.supportStatus === 'RESOLVED'
        ? 'Phiên hỗ trợ đã kết thúc'
        : 'Hỗ trợ riêng tư với TrustSim'
    : 'Trò chuyện giao dịch';

  const keepComposerVisible = () =>
    requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ChatKeyboardView style={{ flex: 1 }} onKeyboardShow={keepComposerVisible}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Quay lại" style={styles.iconBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={Colors.navy} />
          </TouchableOpacity>
          <View style={[styles.headerAvatar, isSupport ? styles.headerAvatarSupport : styles.headerAvatarDirect]}>
            {isSupport ? (
              <MaterialCommunityIcons name="headset" size={18} color="#fff" />
            ) : (
              <Text style={styles.headerAvatarText}>
                {conversation?.displayTitle?.charAt(0)?.toUpperCase() || '?'}
              </Text>
            )}
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text numberOfLines={1} style={styles.title}>
              {conversation?.displayTitle || (isSupport ? 'Nhân viên TrustSim' : 'Hội thoại')}
            </Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/messages')}
            accessibilityLabel="Xem lịch sử trò chuyện"
            style={styles.historyBtn}
          >
            <MaterialCommunityIcons name="history" size={20} color={Colors.navy} />
          </TouchableOpacity>
        </View>

        {/* Messages */}
        {loading ? (
          <ActivityIndicator style={{ flex: 1 }} color={Colors.navy} />
        ) : (
          <FlatList
            ref={listRef}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            data={messages}
            keyExtractor={(item) => item.id}
            inverted
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            ListFooterComponent={
              hasOlder ? (
                <TouchableOpacity onPress={loadOlder} style={styles.older}>
                  <Text style={styles.olderText}>Tải tin nhắn cũ hơn</Text>
                </TouchableOpacity>
              ) : undefined
            }
            ListEmptyComponent={
              <Text style={styles.empty}>
                {isSupport
                  ? 'Hãy mô tả vấn đề của bạn để nhân viên TrustSim hỗ trợ nhanh nhất.'
                  : 'Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện.'}
              </Text>
            }
            renderItem={({ item }) => {
              const mine = item.senderId.toLowerCase() === user?.userId?.toLowerCase();
              if (item.messageType === 'SYSTEM') {
                return <Text style={styles.system}>{item.content}</Text>;
              }
              const mentionedAuctions = extractMentionedAuctions(
                item.content || '',
                auctionIndex.byPhone,
                auctionIndex.byId
              );
              return (
                <View style={[styles.messageGroup, mine && styles.messageGroupMine]}>
                  <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                    <Text style={[styles.messageText, mine && styles.messageTextMine]}>{item.content}</Text>
                    {item.attachmentUrl ? (
                      <TouchableOpacity
                        disabled={item.isAttachmentExpired}
                        onPress={() => Linking.openURL(item.attachmentUrl!)}
                      >
                        <Text style={[styles.attachment, mine && { color: '#DCE5FF' }]}>
                          {item.isAttachmentExpired
                            ? 'Tệp đã hết hạn'
                            : item.attachmentFileName || 'Mở tệp đính kèm'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    <Text style={[styles.messageTime, mine && styles.messageTimeMine]}>
                      {new Date(item.createdDate).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {mine ? (item.isRead ? '  ✓✓' : '  ✓') : ''}
                    </Text>
                  </View>

                  {mentionedAuctions.length > 0 ? (
                    <View style={styles.cardsWrap}>
                      {mentionedAuctions.map((auction) => (
                        <ChatAuctionCard
                          key={auction.id}
                          auction={auction}
                          now={now}
                          onPress={() => router.push(`/auctions/${auction.id}` as never)}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            }}
          />
        )}

        {/* Composer or Resolved footer */}
        {canReply ? (
          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              onFocus={keepComposerVisible}
              placeholder="Nhập tin nhắn…"
              placeholderTextColor={Colors.textMuted}
              multiline
              maxLength={2000}
              textAlignVertical="center"
            />
            <TouchableOpacity
              style={[styles.send, (!draft.trim() || sending) && { opacity: 0.45 }]}
              onPress={send}
              disabled={!draft.trim() || sending}
              accessibilityLabel="Gửi tin nhắn"
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <MaterialCommunityIcons name="send" size={18} color="#fff" />
              )}
            </TouchableOpacity>
          </View>
        ) : conversation ? (
          <View style={styles.closed}>
            <Text style={styles.closedText}>Phiên hỗ trợ này đã kết thúc.</Text>
            {isSupport ? (
              <TouchableOpacity
                style={styles.reopenBtn}
                onPress={handleCreateNewSupport}
                disabled={openingNewSupport}
              >
                {openingNewSupport ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.reopenBtnText}>Tạo yêu cầu hỗ trợ mới</Text>
                )}
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </ChatKeyboardView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: {
    height: 60,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: Colors.line,
    backgroundColor: '#fff',
  },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  headerAvatarSupport: { backgroundColor: Colors.navy },
  headerAvatarDirect: { backgroundColor: '#E6EBFF' },
  headerAvatarText: { color: Colors.navy, fontSize: 14, fontWeight: '800' },
  title: { color: Colors.navy, fontSize: 15, fontWeight: '700' },
  subtitle: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  historyBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.cloud1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { flex: 1 },
  listContent: { padding: 16, flexGrow: 1 },
  messageGroup: { alignItems: 'flex-start', marginVertical: 5 },
  messageGroupMine: { alignItems: 'flex-end' },
  bubble: { maxWidth: '84%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14 },
  bubbleMine: { backgroundColor: Colors.navy, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: '#fff', borderWidth: 1, borderColor: Colors.line, borderBottomLeftRadius: 4 },
  messageText: { color: Colors.ink, fontSize: 14, lineHeight: 20 },
  messageTextMine: { color: '#fff' },
  messageTime: { color: Colors.textMuted, textAlign: 'right', fontSize: 10, marginTop: 5 },
  messageTimeMine: { color: '#C7D0FF' },
  attachment: { color: Colors.indigo, textDecorationLine: 'underline', marginTop: 7, fontSize: 12 },
  cardsWrap: { width: '90%', maxWidth: 320, marginTop: 2 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: Colors.line,
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: '#DCE3F1',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
    color: Colors.ink,
    fontSize: 14,
    backgroundColor: Colors.surfaceAlt,
  },
  send: {
    height: 42,
    width: 42,
    borderRadius: 21,
    backgroundColor: Colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closed: {
    padding: 16,
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderColor: Colors.line,
  },
  closedText: { color: Colors.textSecondary, fontSize: 12.5 },
  reopenBtn: {
    backgroundColor: Colors.navy,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    minHeight: 40,
    justifyContent: 'center',
  },
  reopenBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  older: { alignItems: 'center', padding: 14 },
  olderText: { color: Colors.indigo, fontWeight: '700', fontSize: 12 },
  empty: { textAlign: 'center', color: Colors.textMuted, fontSize: 13, marginTop: 80, paddingHorizontal: 24 },
  system: { textAlign: 'center', color: Colors.textMuted, fontSize: 11, marginVertical: 12 },
});
