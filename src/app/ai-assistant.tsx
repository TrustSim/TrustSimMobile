import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Spacing } from '../constants/theme';
import { aiConsultantService } from '../services/aiConsultantService';

type Message = { role: 'user' | 'assistant'; content: string };

export default function AiAssistantScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([{ role: 'assistant', content: 'Chào bạn, tôi là AI Chuyên Gia TrustSim. Tôi có thể hỗ trợ tìm SIM, định giá và giải đáp quy trình giao dịch.' }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const sessionId = useRef<string | undefined>(undefined);
  const send = async () => {
    const content = input.trim();
    if (!content || loading) return;
    setInput(''); setMessages((items) => [...items, { role: 'user', content }]); setLoading(true);
    try {
      const result = await aiConsultantService.chat(content, sessionId.current);
      sessionId.current = result.sessionId;
      setMessages((items) => [...items, { role: 'assistant', content: result.replyContent }]);
    } catch (error: any) { setMessages((items) => [...items, { role: 'assistant', content: error?.message || 'AI đang bận, bạn thử lại sau nhé.' }]); }
    finally { setLoading(false); }
  };
  return <SafeAreaView style={styles.safe} edges={['top']}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><View style={styles.header}><TouchableOpacity onPress={() => router.back()}><MaterialCommunityIcons name="arrow-left" size={25} color={Colors.navy} /></TouchableOpacity><View style={styles.aiIcon}><MaterialCommunityIcons name="auto-fix" size={17} color="#fff" /></View><View><Text style={styles.title}>AI Chuyên Gia</Text><Text style={styles.subtitle}>Tư vấn SIM số & giao dịch</Text></View></View><ScrollView contentContainerStyle={styles.messages}>{messages.map((message, index) => <View key={index} style={[styles.bubble, message.role === 'user' ? styles.userBubble : styles.aiBubble]}><Text style={[styles.bubbleText, message.role === 'user' && styles.userText]}>{message.content}</Text></View>)}{loading ? <View style={styles.typing}><ActivityIndicator size="small" color={Colors.indigo} /><Text style={styles.typingText}>AI đang soạn câu trả lời…</Text></View> : null}</ScrollView><View style={styles.composer}><TextInput value={input} onChangeText={setInput} placeholder="Hỏi AI về SIM hoặc giao dịch..." placeholderTextColor={Colors.textMuted} style={styles.input} multiline /><TouchableOpacity style={[styles.send, !input.trim() && styles.sendDisabled]} onPress={send} disabled={!input.trim() || loading}><MaterialCommunityIcons name="arrow-up" size={20} color="#fff" /></TouchableOpacity></View></KeyboardAvoidingView></SafeAreaView>;
}
const styles = StyleSheet.create({ safe:{flex:1,backgroundColor:Colors.background},header:{alignItems:'center',backgroundColor:Colors.surface,flexDirection:'row',gap:12,padding:Spacing.lg},aiIcon:{alignItems:'center',backgroundColor:Colors.indigo,borderRadius:12,height:34,justifyContent:'center',width:34},title:{color:Colors.navy,fontSize:16,fontWeight:'800'},subtitle:{color:Colors.textSecondary,fontSize:11,marginTop:2},messages:{gap:10,padding:Spacing.lg,paddingBottom:24},bubble:{borderRadius:16,maxWidth:'84%',padding:12},aiBubble:{alignSelf:'flex-start',backgroundColor:Colors.surface,borderColor:Colors.border,borderWidth:1},userBubble:{alignSelf:'flex-end',backgroundColor:Colors.navy},bubbleText:{color:Colors.ink,fontSize:14,lineHeight:20},userText:{color:'#fff'},typing:{alignItems:'center',flexDirection:'row',gap:8},typingText:{color:Colors.textSecondary,fontSize:12},composer:{alignItems:'flex-end',backgroundColor:Colors.surface,borderTopColor:Colors.border,borderTopWidth:1,flexDirection:'row',gap:8,padding:12},input:{backgroundColor:Colors.surfaceAlt,borderColor:Colors.border,borderRadius:18,borderWidth:1,color:Colors.navy,flex:1,fontSize:14,maxHeight:100,minHeight:44,paddingHorizontal:14,paddingTop:11},send:{alignItems:'center',backgroundColor:Colors.navy,borderRadius:22,height:44,justifyContent:'center',width:44},sendDisabled:{opacity:.35} });
