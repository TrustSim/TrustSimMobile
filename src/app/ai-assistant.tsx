import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing } from '../constants/theme';
import {
  aiConsultantService,
  type ConsultationMessageDto,
  type ConsultationSessionDto,
  type ConsultationSimSuggestion,
} from '../services/aiConsultantService';
import { auctionService, type AuctionDto } from '../services/auctionService';
import { ChatKeyboardView } from '../components/ChatKeyboardView';
import { ChatAuctionCard, ChatSuggestedSimCard } from '../components/chat/ChatAuctionCard';

type UiMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedSims?: ConsultationSimSuggestion[];
};

const QUICK_PROMPTS = [
  {
    title: 'Tư vấn SIM phong thủy',
    desc: 'Hợp mệnh Kim, sinh năm 1990',
    prompt: 'Tư vấn giúp tôi số SIM phong thủy hợp người mệnh Kim, sinh năm 1990, hỗ trợ kinh doanh.',
  },
  {
    title: 'Tìm SIM đang đấu giá',
    desc: 'Gợi ý các phiên SIM đẹp nổi bật',
    prompt: 'Hãy gợi ý cho tôi các số SIM đẹp đang mở đấu giá trên sàn TrustSim hiện nay.',
  },
  {
    title: 'Thẩm định giá số SIM',
    desc: 'Phân tích thế số và giá thị trường',
    prompt: 'Hãy giúp tôi thẩm định giá và phân tích ý nghĩa số điện thoại 0988.888.888 trên thị trường.',
  },
  {
    title: 'Quy trình chuyển nhượng',
    desc: 'Cơ chế ký quỹ & ký hợp đồng chữ ký số In-App',
    prompt: 'Quy trình đấu giá, ký quỹ và chuyển nhượng quyền sở hữu SIM trên TrustSim diễn ra như thế nào?',
  },
];

const PHONE_REGEX = /\b0[35789](?:[\s.-]?\d){8}\b/g;

function normalizePhone(phone?: string): string {
  return (phone || '').replace(/\D/g, '');
}

function formatTime(value?: string): string {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function mapStoredMessages(items: ConsultationMessageDto[]): UiMessage[] {
  return items.map((item) => ({
    id: item.id,
    role: item.senderRole === 'USER' || item.senderRole === 0 ? 'user' : 'assistant',
    content: item.messageContent,
    suggestedSims: item.suggestedSims,
    timestamp: formatTime(item.createdDate),
  }));
}

function renderFormattedText(content: string, isUser: boolean) {
  const lines = content.split('\n');
  return lines.map((line, lineIndex) => {
    const parts = line.split(/(\*\*.*?\*\*)/g);
    return (
      <Text
        key={lineIndex}
        style={[
          styles.bubbleText,
          isUser && styles.userText,
          lineIndex > 0 && { marginTop: line.trim() === '' ? 6 : 3 },
        ]}
      >
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <Text key={pIdx} style={[styles.boldText, isUser && styles.userText]}>
                {part.slice(2, -2)}
              </Text>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
      </Text>
    );
  });
}

export default function AiAssistantScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId?: string }>();
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | undefined>(undefined);
  const [activeSessionTitle, setActiveSessionTitle] = useState<string | undefined>(undefined);
  const [messagePage, setMessagePage] = useState(1);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // History modal state
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sessions, setSessions] = useState<ConsultationSessionDto[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [sessionSearch, setSessionSearch] = useState('');

  // Auctions cache to enrich suggested SIMs / mentioned numbers into clickable Auction Cards
  const [auctions, setAuctions] = useState<AuctionDto[]>([]);
  const [now] = useState(() => Date.now());
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const auctionByPhone = useMemo(() => {
    const map = new Map<string, AuctionDto>();
    for (const a of auctions) {
      const digits = normalizePhone(a.simPhoneNumber);
      if (digits.length === 10 && !map.has(digits)) {
        map.set(digits, a);
      }
    }
    return map;
  }, [auctions]);

  useEffect(() => {
    void auctionService
      .list(1, undefined, undefined, 50)
      .then((res) => setAuctions(res.items))
      .catch(() => {});
  }, []);

  const scrollToEnd = useCallback((animated = true) => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated }));
  }, []);

  const openSession = useCallback(async (sessionId: string, title?: string) => {
    setLoadingMessages(true);
    try {
      const result = await aiConsultantService.getSessionMessages(sessionId, {
        pageIndex: 1,
        pageSize: 50,
      });
      setActiveSessionId(sessionId);
      setActiveSessionTitle(title);
      setMessages(mapStoredMessages([...result.items].reverse()));
      setMessagePage(1);
      setHasOlderMessages(result.hasNextPage);
      setHistoryOpen(false);
      setTimeout(() => scrollToEnd(false), 80);
    } catch {
      // keep current state on failure
    } finally {
      setLoadingMessages(false);
    }
  }, [scrollToEnd]);

  // If navigated with ?sessionId=... from unified Chat History, load it immediately
  useEffect(() => {
    if (params.sessionId && params.sessionId !== activeSessionId) {
      void openSession(params.sessionId);
    }
  }, [params.sessionId, activeSessionId, openSession]);

  const loadSessions = useCallback(async (keyword?: string) => {
    setHistoryLoading(true);
    try {
      const res = await aiConsultantService.getSessions({
        pageIndex: 1,
        pageSize: 30,
        keyword: keyword?.trim() || undefined,
      });
      setSessions(res.items);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!historyOpen) return;
    const timer = setTimeout(() => {
      void loadSessions(sessionSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [historyOpen, sessionSearch, loadSessions]);

  const loadOlderMessages = async () => {
    if (!activeSessionId || !hasOlderMessages || loadingMessages) return;
    setLoadingMessages(true);
    try {
      const nextPage = messagePage + 1;
      const result = await aiConsultantService.getSessionMessages(activeSessionId, {
        pageIndex: nextPage,
        pageSize: 50,
      });
      setMessages((prev) => [...mapStoredMessages([...result.items].reverse()), ...prev]);
      setMessagePage(nextPage);
      setHasOlderMessages(result.hasNextPage);
    } finally {
      setLoadingMessages(false);
    }
  };

  const startNewChat = () => {
    setActiveSessionId(undefined);
    setActiveSessionTitle(undefined);
    setMessages([]);
    setHasOlderMessages(false);
    setMessagePage(1);
    setHistoryOpen(false);
  };

  const send = async (overrideText?: string) => {
    const content = (overrideText ?? input).trim();
    if (!content || loading) return;

    const userMsg: UiMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: formatTime(),
    };
    setInput('');
    setMessages((items) => [...items, userMsg]);
    setLoading(true);
    scrollToEnd(true);

    try {
      const result = await aiConsultantService.chat(content, activeSessionId);
      setActiveSessionId(result.sessionId);
      if (!activeSessionTitle) {
        setActiveSessionTitle(content.length > 42 ? `${content.slice(0, 42)}…` : content);
      }
      setMessages((items) => [
        ...items,
        {
          id: result.messageId || `ai-${Date.now()}`,
          role: 'assistant',
          content: result.replyContent,
          suggestedSims: result.suggestedSims,
          timestamp: formatTime(),
        },
      ]);
      scrollToEnd(true);
    } catch (error: any) {
      setMessages((items) => [
        ...items,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: error?.message || 'AI đang bận, bạn thử lại sau nhé.',
          timestamp: formatTime(),
        },
      ]);
      scrollToEnd(true);
    } finally {
      setLoading(false);
    }
  };

  const getFallbackMatchedAuctions = (msg: UiMessage): AuctionDto[] => {
    if (msg.role !== 'assistant' || (msg.suggestedSims && msg.suggestedSims.length > 0)) return [];
    const matched: AuctionDto[] = [];
    const seen = new Set<string>();
    for (const m of msg.content.matchAll(PHONE_REGEX)) {
      const digits = normalizePhone(m[0]);
      const auction = auctionByPhone.get(digits);
      if (auction && !seen.has(auction.id)) {
        seen.add(auction.id);
        matched.push(auction);
      }
    }
    return matched.slice(0, 3);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ChatKeyboardView style={{ flex: 1 }} onKeyboardShow={() => scrollToEnd(true)}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Quay lại" style={styles.headerBack}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={Colors.navy} />
          </TouchableOpacity>

          <View style={styles.aiIcon}>
            <MaterialCommunityIcons name="auto-fix" size={18} color="#fff" />
          </View>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.title} numberOfLines={1}>
              {activeSessionTitle || 'AI Chuyên Gia'}
            </Text>
            <Text style={styles.subtitle}>Tư vấn SIM số, phong thủy & đấu giá</Text>
          </View>

          <TouchableOpacity
            onPress={() => setHistoryOpen(true)}
            accessibilityLabel="Lịch sử tư vấn AI"
            style={styles.headerAction}
          >
            <MaterialCommunityIcons name="history" size={20} color={Colors.navy} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={startNewChat}
            accessibilityLabel="Cuộc trò chuyện mới"
            style={styles.headerAction}
          >
            <MaterialCommunityIcons name="square-edit-outline" size={19} color={Colors.navy} />
          </TouchableOpacity>
        </View>

        {/* Chat Body */}
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          onContentSizeChange={() => {
            if (!loadingMessages) scrollToEnd(false);
          }}
        >
          {hasOlderMessages ? (
            <TouchableOpacity
              onPress={loadOlderMessages}
              disabled={loadingMessages}
              style={styles.loadOlderBtn}
            >
              <Text style={styles.loadOlderText}>
                {loadingMessages ? 'Đang tải…' : 'Tải tin nhắn cũ hơn'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {loadingMessages && messages.length === 0 ? (
            <ActivityIndicator color={Colors.indigo} style={{ marginTop: 40 }} />
          ) : messages.length === 0 ? (
            <View style={styles.welcomeWrap}>
              <View style={styles.welcomeCard}>
                <View style={styles.welcomeIcon}>
                  <MaterialCommunityIcons name="auto-fix" size={24} color="#fff" />
                </View>
                <Text style={styles.welcomeTitle}>Xin chào! Tôi là AI Chuyên Gia TrustSim</Text>
                <Text style={styles.welcomeCopy}>
                  Tôi có thể hỗ trợ tìm SIM hợp phong thủy, thẩm định giá thị trường và gợi ý các phiên đấu giá đang diễn ra.
                </Text>
              </View>

              <Text style={styles.promptHeading}>Gợi ý câu hỏi nhanh</Text>
              <View style={styles.promptGrid}>
                {QUICK_PROMPTS.map((qp, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.promptCard}
                    onPress={() => void send(qp.prompt)}
                    accessibilityRole="button"
                  >
                    <View style={styles.promptTop}>
                      <Text style={styles.promptTitle}>{qp.title}</Text>
                      <MaterialCommunityIcons name="arrow-top-right" size={15} color={Colors.indigo} />
                    </View>
                    <Text style={styles.promptDesc} numberOfLines={1}>
                      {qp.desc}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            messages.map((message) => {
              const isUser = message.role === 'user';
              const suggestedSims = message.suggestedSims ?? [];
              const fallbackAuctions = getFallbackMatchedAuctions(message);

              return (
                <View key={message.id} style={[styles.msgGroup, isUser && styles.msgGroupUser]}>
                  <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
                    {renderFormattedText(message.content, isUser)}
                    {message.timestamp ? (
                      <Text style={[styles.msgTime, isUser && styles.msgTimeUser]}>
                        {message.timestamp}
                      </Text>
                    ) : null}
                  </View>

                  {/* Rich SIM / Auction Suggestion Cards (matching Web FE) */}
                  {suggestedSims.length > 0 ? (
                    <View style={styles.cardsSection}>
                      <View style={styles.cardsLabelRow}>
                        <MaterialCommunityIcons name="fire" size={14} color={Colors.crimson} />
                        <Text style={styles.cardsLabel}>SIM & phiên đấu giá đề xuất</Text>
                      </View>
                      {suggestedSims.map((sim, sIdx) => {
                        const matched = auctionByPhone.get(normalizePhone(sim.phoneNumber));
                        return (
                          <ChatSuggestedSimCard
                            key={`${message.id}-sim-${sIdx}`}
                            sim={sim}
                            matchedAuction={matched}
                            now={now}
                            onPress={() =>
                              matched
                                ? router.push(`/auctions/${matched.id}` as never)
                                : router.push('/(tabs)/auctions' as never)
                            }
                          />
                        );
                      })}
                    </View>
                  ) : fallbackAuctions.length > 0 ? (
                    <View style={styles.cardsSection}>
                      <View style={styles.cardsLabelRow}>
                        <MaterialCommunityIcons name="gavel" size={13} color={Colors.navy} />
                        <Text style={styles.cardsLabel}>Phiên đấu giá liên quan</Text>
                      </View>
                      {fallbackAuctions.map((auction) => (
                        <ChatAuctionCard
                          key={`${message.id}-auc-${auction.id}`}
                          auction={auction}
                          now={now}
                          onPress={() => router.push(`/auctions/${auction.id}` as never)}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}

          {loading ? (
            <View style={styles.typing}>
              <ActivityIndicator size="small" color={Colors.indigo} />
              <Text style={styles.typingText}>AI đang phân tích & tra cứu dữ liệu sàn…</Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Keyboard-safe Composer */}
        <View style={styles.composer}>
          <TextInput
            value={input}
            onChangeText={setInput}
            onFocus={() => scrollToEnd(true)}
            placeholder="Hỏi AI về SIM, phong thủy hoặc đấu giá..."
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
            multiline
            maxLength={2000}
            textAlignVertical="center"
          />
          <TouchableOpacity
            style={[styles.send, (!input.trim() || loading) && styles.sendDisabled]}
            onPress={() => void send()}
            disabled={!input.trim() || loading}
            accessibilityLabel="Gửi câu hỏi cho AI"
          >
            <MaterialCommunityIcons name="arrow-up" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </ChatKeyboardView>

      {/* AI Chat History Modal */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Lịch sử tư vấn AI</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => {
                    setHistoryOpen(false);
                    router.push('/messages');
                  }}
                  style={styles.allChatLink}
                >
                  <Text style={styles.allChatLinkText}>Tất cả chat</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setHistoryOpen(false)} accessibilityLabel="Đóng">
                  <MaterialCommunityIcons name="close" size={22} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.modalSearchRow}>
              <MaterialCommunityIcons name="magnify" size={17} color={Colors.textMuted} />
              <TextInput
                value={sessionSearch}
                onChangeText={setSessionSearch}
                placeholder="Tìm theo tiêu đề phiên tư vấn..."
                placeholderTextColor={Colors.textMuted}
                style={styles.modalSearchInput}
              />
            </View>

            <TouchableOpacity style={styles.newSessionBtn} onPress={startNewChat}>
              <MaterialCommunityIcons name="plus" size={16} color="#fff" />
              <Text style={styles.newSessionBtnText}>Tạo cuộc trò chuyện mới</Text>
            </TouchableOpacity>

            <ScrollView
              style={styles.modalList}
              keyboardShouldPersistTaps="handled"
              refreshControl={
                <RefreshControl
                  refreshing={historyLoading}
                  onRefresh={() => void loadSessions(sessionSearch)}
                  tintColor={Colors.navy}
                />
              }
            >
              {historyLoading && sessions.length === 0 ? (
                <ActivityIndicator color={Colors.indigo} style={{ marginVertical: 28 }} />
              ) : sessions.length === 0 ? (
                <Text style={styles.modalEmpty}>Chưa có phiên tư vấn nào được lưu.</Text>
              ) : (
                sessions.map((s) => {
                  const isActive = s.id === activeSessionId;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      style={[styles.sessionRow, isActive && styles.sessionRowActive]}
                      onPress={() => void openSession(s.id, s.sessionTitle)}
                      disabled={loadingMessages}
                    >
                      <View style={styles.sessionIcon}>
                        <MaterialCommunityIcons
                          name="auto-fix"
                          size={16}
                          color={isActive ? '#fff' : Colors.indigo}
                        />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.sessionTitle} numberOfLines={1}>
                          {s.sessionTitle || 'Phiên tư vấn'}
                        </Text>
                        <Text style={styles.sessionMeta}>
                          {new Date(s.lastMessageDate || s.createdDate).toLocaleString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                          })}
                          {typeof s.messageCount === 'number' && s.messageCount > 0
                            ? ` · ${s.messageCount} tin nhắn`
                            : ''}
                        </Text>
                      </View>
                      {isActive ? (
                        <Text style={styles.activeTag}>Đang mở</Text>
                      ) : (
                        <MaterialCommunityIcons name="chevron-right" size={18} color={Colors.textLight} />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderBottomColor: Colors.line,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  headerBack: { width: 32, height: 34, alignItems: 'center', justifyContent: 'center' },
  aiIcon: {
    alignItems: 'center',
    backgroundColor: Colors.indigo,
    borderRadius: 12,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  title: { color: Colors.navy, fontSize: 15.5, fontWeight: '800' },
  subtitle: { color: Colors.textSecondary, fontSize: 11, marginTop: 1 },
  headerAction: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.cloud1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messages: { gap: 12, padding: Spacing.lg, paddingBottom: 24, flexGrow: 1 },
  loadOlderBtn: {
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.surface,
    marginBottom: 4,
  },
  loadOlderText: { color: Colors.indigo, fontSize: 12, fontWeight: '700' },
  welcomeWrap: { gap: 12 },
  welcomeCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 18,
    alignItems: 'center',
  },
  welcomeIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: Colors.indigo,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  welcomeTitle: { color: Colors.navy, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  welcomeCopy: {
    color: Colors.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },
  promptHeading: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 4,
    marginLeft: 2,
  },
  promptGrid: { gap: 8 },
  promptCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: 12,
  },
  promptTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  promptTitle: { color: Colors.navy, fontSize: 13.5, fontWeight: '700' },
  promptDesc: { color: Colors.textSecondary, fontSize: 11.5, marginTop: 3 },
  msgGroup: { alignItems: 'flex-start', gap: 4 },
  msgGroupUser: { alignItems: 'flex-end' },
  bubble: { borderRadius: 16, maxWidth: '86%', paddingHorizontal: 13, paddingVertical: 10 },
  aiBubble: {
    backgroundColor: Colors.surface,
    borderColor: Colors.line,
    borderWidth: 1,
    borderBottomLeftRadius: 4,
  },
  userBubble: {
    backgroundColor: Colors.navy,
    borderBottomRightRadius: 4,
  },
  bubbleText: { color: Colors.ink, fontSize: 14, lineHeight: 20 },
  boldText: { fontWeight: '800', color: Colors.navy },
  userText: { color: '#fff' },
  msgTime: { color: Colors.textMuted, fontSize: 10, marginTop: 5, textAlign: 'right' },
  msgTimeUser: { color: '#C7D0FF' },
  cardsSection: { width: '92%', maxWidth: 340, marginTop: 4 },
  cardsLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
  cardsLabel: { color: Colors.textSecondary, fontSize: 11, fontWeight: '700' },
  typing: { alignItems: 'center', flexDirection: 'row', gap: 8, paddingVertical: 4 },
  typingText: { color: Colors.textSecondary, fontSize: 12 },
  composer: {
    alignItems: 'flex-end',
    backgroundColor: Colors.surface,
    borderTopColor: Colors.line,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  input: {
    backgroundColor: Colors.surfaceAlt,
    borderColor: '#DCE3F1',
    borderRadius: 20,
    borderWidth: 1,
    color: Colors.navy,
    flex: 1,
    fontSize: 14,
    maxHeight: 110,
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  send: {
    alignItems: 'center',
    backgroundColor: Colors.navy,
    borderRadius: 21,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  sendDisabled: { opacity: 0.35 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 22, 48, 0.36)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    paddingBottom: 28,
    maxHeight: '78%',
  },
  modalHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 3,
    backgroundColor: Colors.border,
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: Colors.navy },
  allChatLink: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: Colors.chipBg,
  },
  allChatLinkText: { fontSize: 11.5, fontWeight: '700', color: Colors.indigo },
  modalSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  modalSearchInput: { flex: 1, fontSize: 13, color: Colors.ink, paddingVertical: 0 },
  newSessionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 11,
    backgroundColor: Colors.navy,
    marginBottom: 12,
  },
  newSessionBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  modalList: { maxHeight: 340 },
  modalEmpty: { textAlign: 'center', color: Colors.textMuted, fontSize: 13, paddingVertical: 32 },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.line,
    marginBottom: 8,
    backgroundColor: Colors.surface,
  },
  sessionRowActive: {
    borderColor: Colors.indigo,
    backgroundColor: Colors.cloud1,
  },
  sessionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.chipBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionTitle: { fontSize: 13.5, fontWeight: '700', color: Colors.navy },
  sessionMeta: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  activeTag: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.indigo,
    backgroundColor: '#fff',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
});
