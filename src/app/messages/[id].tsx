import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Linking, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { chatService, type ChatConversation, type ChatMessage } from '../../services/chatService';
import { extractErrorMessage } from '../../services/apiClient';

export default function ChatConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [page, setPage] = useState(1);
  const [hasOlder, setHasOlder] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [list, pageResult] = await Promise.all([chatService.list(), chatService.messages(id)]);
      const current = list.items.find((item) => item.id === id && item.type === 'DIRECT');
      if (!current) throw new Error('Hội thoại giao dịch không tồn tại.');
      setConversation(current);
      setMessages(pageResult.items);
      setPage(1);
      setHasOlder(pageResult.hasNextPage);
      void chatService.read(id).catch(() => {});
    } catch (error) {
      Alert.alert('Không thể mở hội thoại', extractErrorMessage(error), [{ text: 'Quay lại', onPress: () => router.back() }]);
    } finally { setLoading(false); }
  }, [id, router]);

  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => {
      if (!id) return;
      void chatService.messages(id).then((result) => {
        setMessages((items) => [...result.items, ...items.filter((item) => !result.items.some((fresh) => fresh.id === item.id))]);
        void chatService.read(id).catch(() => {});
      }).catch(() => {});
    }, 8000);
    return () => clearInterval(timer);
  }, [id, load]));

  const send = async () => {
    if (!id || !draft.trim() || sending) return;
    const content = draft.trim();
    setSending(true);
    try {
      const message = await chatService.send(id, content);
      setMessages((items) => [message, ...items.filter((item) => item.id !== message.id)]);
      setDraft('');
    } catch (error) { Alert.alert('Không thể gửi tin nhắn', extractErrorMessage(error)); }
    finally { setSending(false); }
  };

  const loadOlder = async () => {
    if (!id || !hasOlder) return;
    try { const older = await chatService.messages(id, page + 1); setMessages((items) => [...items, ...older.items.filter((message) => !items.some((item) => item.id === message.id))]); setPage(page + 1); setHasOlder(older.hasNextPage); }
    catch (error) { Alert.alert('Không thể tải tin cũ', extractErrorMessage(error)); }
  };

  const canReply = Boolean(conversation) && (conversation?.type === 'DIRECT' || conversation?.supportStatus !== 'RESOLVED');
  const keepComposerVisible = () => requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
  return <SafeAreaView style={styles.screen} edges={['top']}><KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
    <View style={styles.header}><TouchableOpacity onPress={() => router.back()} accessibilityLabel="Quay lại"><MaterialCommunityIcons name="arrow-left" size={24} color={Colors.navy} /></TouchableOpacity><View style={{ flex: 1, marginLeft: 14 }}><Text numberOfLines={1} style={styles.title}>{conversation?.displayTitle || 'Hội thoại'}</Text><Text style={styles.subtitle}>Trò chuyện giao dịch</Text></View></View>
    {loading ? <ActivityIndicator style={{ flex: 1 }} color={Colors.navy} /> : <FlatList ref={listRef} style={styles.list} contentContainerStyle={styles.listContent} data={messages} keyExtractor={(item) => item.id} inverted keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" ListFooterComponent={hasOlder ? <TouchableOpacity onPress={loadOlder} style={styles.older}><Text style={styles.olderText}>Tải tin nhắn cũ</Text></TouchableOpacity> : undefined} ListEmptyComponent={<Text style={styles.empty}>Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện.</Text>} renderItem={({ item }) => {
      const mine = item.senderId.toLowerCase() === user?.userId?.toLowerCase();
      if (item.messageType === 'SYSTEM') return <Text style={styles.system}>{item.content}</Text>;
      return <View style={[styles.messageRow, mine && styles.messageMine]}><View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}><Text style={[styles.messageText, mine && styles.messageTextMine]}>{item.content}</Text>{item.attachmentUrl && <TouchableOpacity disabled={item.isAttachmentExpired} onPress={() => Linking.openURL(item.attachmentUrl!)}><Text style={[styles.attachment, mine && { color: '#DCE5FF' }]}>{item.isAttachmentExpired ? 'Tệp đã hết hạn' : item.attachmentFileName || 'Mở tệp đính kèm'}</Text></TouchableOpacity>}<Text style={[styles.messageTime, mine && styles.messageTimeMine]}>{new Date(item.createdDate).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}{mine ? item.isRead ? '  ✓✓' : '  ✓' : ''}</Text></View></View>;
    }} />}
    {canReply && <View style={styles.composer}><TextInput style={styles.input} value={draft} onChangeText={setDraft} onFocus={keepComposerVisible} placeholder="Nhập tin nhắn…" placeholderTextColor={Colors.textMuted} multiline maxLength={2000} textAlignVertical="center" /><TouchableOpacity style={[styles.send, (!draft.trim() || sending) && { opacity: 0.45 }]} onPress={send} disabled={!draft.trim() || sending} accessibilityLabel="Gửi tin nhắn">{sending ? <ActivityIndicator color="#fff" size="small" /> : <MaterialCommunityIcons name="send" size={19} color="#fff" />}</TouchableOpacity></View>}
  </KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background }, header: { height: 60, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: Colors.line, backgroundColor: '#fff' },
  title: { color: Colors.navy, fontSize: 15, fontWeight: '700' }, subtitle: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  list: { flex: 1 }, listContent: { padding: 16, flexGrow: 1 },
  messageRow: { flexDirection: 'row', marginVertical: 5 }, messageMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '82%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 12 }, bubbleMine: { backgroundColor: Colors.navy }, bubbleOther: { backgroundColor: '#fff', borderWidth: 1, borderColor: Colors.line },
  messageText: { color: Colors.ink, fontSize: 14, lineHeight: 21 }, messageTextMine: { color: '#fff' },
  messageTime: { color: Colors.textMuted, textAlign: 'right', fontSize: 10, marginTop: 5 }, messageTimeMine: { color: '#C7D0FF' }, attachment: { color: Colors.indigo, textDecorationLine: 'underline', marginTop: 7, fontSize: 12 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderTopWidth: 1, borderColor: Colors.line, backgroundColor: '#fff' },
  input: { flex: 1, minHeight: 42, maxHeight: 110, borderWidth: 1, borderColor: '#DCE3F1', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9, color: Colors.ink, fontSize: 14 },
  send: { height: 42, width: 42, borderRadius: 9, backgroundColor: Colors.navy, alignItems: 'center', justifyContent: 'center' },
  closed: { padding: 18, alignItems: 'center', backgroundColor: '#fff' }, closedText: { color: Colors.textMuted, fontSize: 12 },
  older: { alignItems: 'center', padding: 14 }, olderText: { color: Colors.indigo, fontWeight: '700', fontSize: 12 }, empty: { textAlign: 'center', color: Colors.textMuted, fontSize: 13, marginTop: 80 }, system: { textAlign: 'center', color: Colors.textMuted, fontSize: 11, marginVertical: 12 },
});
