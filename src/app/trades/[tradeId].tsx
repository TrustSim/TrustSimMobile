import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/theme';
import { contractService } from '../../services/contractService';
import ContractPreviewScreen from '../contract/[tradeId]';
import SimHandoverScreen from '../handover/[tradeId]';

/** One trade entry point; the visible stage follows the current backend state. */
export default function TradeDetailScreen() {
  const { tradeId } = useLocalSearchParams<{ tradeId: string }>();
  const router = useRouter();
  const [stage, setStage] = useState<'signature' | 'progress' | null>(null);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    let active = true;
    let loaded = false;
    let syncing = false;
    if (!tradeId) return;
    setStage(null);
    setError('');
    const syncStage = async () => {
      if (syncing) return;
      syncing = true;
      try {
        const tradeResult = await contractService.getById(tradeId);
        if (!active) return;
        const trade = tradeResult.data;
        if (!trade) { setError('Không tìm thấy giao dịch hoặc bạn chưa có quyền xem.'); return; }
        loaded = true;
        const awaitingSignature = ['PendingSignature', 'PendingContractSigning', 'PENDING_SIGNATURE', 'PENDING_CONTRACT_SIGNING'].includes(trade.status);
        if (!awaitingSignature) { setStage('progress'); return; }
        const preview = await contractService.preview(tradeId).then((response) => response.data).catch(() => null);
        if (!active) return;
        const fullySigned = Boolean(preview?.isFullySigned || (preview?.buyerSigned && preview?.sellerSigned));
        setStage(fullySigned ? 'progress' : 'signature');
      } catch { if (active && !loaded) setError('Không thể tải giao dịch. Vui lòng thử lại.'); }
      finally { syncing = false; }
    };
    void syncStage();
    const timer = setInterval(() => { void syncStage(); }, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [tradeId]));

  if (stage === 'signature') return <ContractPreviewScreen />;
  if (stage === 'progress') return <SimHandoverScreen />;
  return <SafeAreaView style={styles.screen} edges={['top', 'bottom']}><View style={styles.center}>{error ? <><Text style={styles.error}>{error}</Text><TouchableOpacity onPress={() => router.back()}><Text style={styles.back}>Quay lại</Text></TouchableOpacity></> : <ActivityIndicator color={Colors.navy} />}</View></SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  error: { color: Colors.textSecondary, textAlign: 'center', fontSize: 14 },
  back: { color: Colors.navy, fontWeight: '700', fontSize: 14 },
});
