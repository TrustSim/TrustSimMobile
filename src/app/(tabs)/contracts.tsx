import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/theme';
import { ContractTimeline } from '../../components/trust/ContractTimeline';
import { contractService } from '../../services/contractService';
import { chatService } from '../../services/chatService';
import { useAuth } from '../../context/AuthContext';
import type { TradeTransactionDto } from '../../types';

function getTradeStage(status?: string) {
  if (status === 'PendingEscrow') return { label: 'Chờ ký quỹ', step: 1, color: '#A16207', bg: '#FFFBEB' };
  if (status === 'PendingSignature') return { label: 'Chờ ký OTP', step: 2, color: Colors.indigo, bg: '#EEF1FF' };
  if (status === 'PendingTransfer') return { label: 'Đang sang tên', step: 3, color: Colors.navy, bg: Colors.cloud1 };
  if (status === 'Completed') return { label: 'Đã hoàn tất', step: 4, color: '#118A4A', bg: '#E8F8EF' };
  if (status === 'Disputed') return { label: 'Đang tranh chấp', step: 0, color: '#A16207', bg: '#FFFBEB' };
  return { label: status?.startsWith('Cancelled') ? 'Đã hủy' : 'Đang xử lý', step: 0, color: Colors.textSecondary, bg: Colors.cloud1 };
}

export default function ContractsAndEvidenceScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);

  const [contracts, setContracts] = useState<TradeTransactionDto[]>([]);
  const [openingChatId, setOpeningChatId] = useState<string | null>(null);

  const openPartyChat = async (trade: TradeTransactionDto) => {
    const targetId = trade.buyerId === user?.userId ? trade.sellerId : trade.buyerId;
    if (!targetId) return;
    setOpeningChatId(trade.id);
    try {
      const conversation = await chatService.direct(targetId);
      router.push({ pathname: '/messages/[id]', params: { id: conversation.id } });
    } finally { setOpeningChatId(null); }
  };

  const fetchAllData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const contractsRes = await contractService.getMyContracts({ pageIndex: 1, pageSize: 20 });

      if (
        contractsRes.success &&
        contractsRes.data?.items
      ) {
        setContracts(contractsRes.data.items);
      } else {
        setContracts([]);
      }
    } catch {
      setContracts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchAllData(false);
    }, [fetchAllData])
  );

  return (
    <SafeAreaView edges={['top']} style={styles.safeArea}>
      <View pointerEvents="none" style={styles.cloudGlow} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchAllData(true)}
            tintColor={Colors.navy}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.intro}>
          <Text style={styles.introTitle}>Mỗi bước đều rõ ràng.</Text>
          <Text style={styles.introCopy}>Theo dõi tiền ký quỹ, chữ ký, bằng chứng sang tên và giải ngân trong cùng một hồ sơ.</Text>
        </View>

        <Text style={styles.tradeCount}>Giao dịch của bạn · {contracts.length}</Text>
        <View>
            {loading && contracts.length === 0 ? (
              <View style={styles.emptyPanel}>
                <ActivityIndicator size="small" color={Colors.navy} />
                <Text style={styles.emptyDesc}>Đang tải danh sách giao dịch...</Text>
              </View>
            ) : contracts.length === 0 ? (
              <View style={styles.emptyPanel}>
                <View style={styles.emptyIconCircle}>
                  <MaterialCommunityIcons
                    name="file-document-check-outline"
                    size={24}
                    color="#001743"
                  />
                </View>
                <Text style={styles.emptyTitle}>Chưa có giao dịch chuyển nhượng</Text>
                <Text style={styles.emptyDesc}>
                  Các giao dịch mua bán SIM từ ký quỹ đến giải ngân sẽ hiển thị tại đây.
                </Text>
              </View>
            ) : (
              <View style={styles.cardsStack}>
                {contracts.map((contract) => {
                  const id = contract.id;
                  const awaitingSign = contract.status === 'PendingSignature';
                  const pendingEscrow = contract.status === 'PendingEscrow';
                  const isCompleted =
                    contract.status === 'Completed' || contract.status === 'COMPLETED';
                  const primaryRoute = `/trades/${id}`;
                  const stage = getTradeStage(contract.status);

                  return (
                    <View key={id} style={styles.contractCard}>
                      <TouchableOpacity
                        onPress={() => router.push(primaryRoute as any)}
                        activeOpacity={0.85}
                      >
                        {/* Top Header Row */}
                        <View style={styles.cardHeaderRow}>
                          <Text style={styles.refCode}>
                            #{contract.tradeTransactionCode || id.slice(0, 8)}
                          </Text>
                          <View style={[styles.statusPill, { backgroundColor: stage.bg }]}>
                            <View style={[styles.statusDot, { backgroundColor: stage.color }]} />
                            <Text style={[styles.statusPillText, { color: stage.color }]}>
                              {stage.label}
                            </Text>
                          </View>
                        </View>

                        {/* Số SIM và khoản bảo chứng */}
                        <View style={styles.simDealStage}>
                          <View style={styles.simIconSquircle}>
                            <MaterialCommunityIcons name="sim" size={20} color="#001743" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.simCaption}>Số thuê bao</Text>
                            <Text style={styles.simPhone}>
                              {contract.simPhoneNumber || 'SIM Đấu giá'}
                            </Text>
                          </View>
                          <View style={styles.escrowCol}>
                            <Text style={styles.escrowLabel}>Giá trị giao dịch</Text>
                            <Text
                              style={styles.escrowVal}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.65}
                            >
                              {(contract.escrowAmount ?? 0).toLocaleString('vi-VN')} ₫
                            </Text>
                          </View>
                        </View>

                        <ContractTimeline
                          status={contract.status || 'PendingSignature'}
                          compact
                          style={styles.timelineRow}
                        />
                      </TouchableOpacity>

                      {/* Action Buttons */}
                      <View style={styles.actionRow}>
                        {awaitingSign ? (
                          <TouchableOpacity
                            style={[styles.primaryPillBtn, { flex: 1 }]}
                            onPress={() => router.push(primaryRoute as any)}
                            activeOpacity={0.88}
                          >
                            <MaterialCommunityIcons
                              name="shield-key-outline"
                              size={16}
                              color="#FFFFFF"
                            />
                            <Text style={styles.primaryPillBtnText}>Ký hợp đồng bằng OTP</Text>
                          </TouchableOpacity>
                        ) : pendingEscrow ? (
                          <TouchableOpacity style={[styles.primaryPillBtn, { flex: 1 }]} onPress={() => router.push(primaryRoute as any)} activeOpacity={0.88}>
                            <Text style={styles.primaryPillBtnText}>Theo dõi ký quỹ</Text>
                            <MaterialCommunityIcons name="arrow-right" size={16} color="#FFFFFF" />
                          </TouchableOpacity>
                        ) : (
                          <>
                            <TouchableOpacity
                              style={styles.secondaryPillBtn}
                              onPress={() => router.push(`/contract/${id}`)}
                              activeOpacity={0.8}
                            >
                              <MaterialCommunityIcons
                                name="file-check-outline"
                                size={15}
                                color="#001743"
                              />
                              <Text style={styles.secondaryPillBtnText}>Hợp đồng</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.primaryPillBtn}
                              onPress={() => router.push(primaryRoute as any)}
                              activeOpacity={0.88}
                            >
                              <MaterialCommunityIcons
                                name="camera-document"
                                size={15}
                                color="#FFFFFF"
                              />
                              <Text style={styles.primaryPillBtnText}>
                                {isCompleted ? 'Xem hồ sơ' : 'Theo dõi giao dịch'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.chatPillBtn}
                              onPress={() => openPartyChat(contract)}
                              disabled={openingChatId === id}
                              activeOpacity={0.88}
                            >
                              {openingChatId === id ? <ActivityIndicator size="small" color="#fff" /> : <MaterialCommunityIcons name="message-text-outline" size={15} color="#fff" />}
                              <Text style={styles.primaryPillBtnText}>Chat bên còn lại</Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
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
  cloudGlow: {
    position: 'absolute',
    top: -90,
    right: -100,
    width: 330,
    height: 330,
    borderRadius: 165,
    backgroundColor: Colors.cloud2,
    opacity: 0.7,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 114,
  },
  intro: { marginBottom: 24 },
  introTitle: { color: Colors.ink, fontSize: 27, fontWeight: '600', letterSpacing: -1.25, lineHeight: 31 },
  introCopy: { color: Colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 8, maxWidth: 310 },
  tradeCount: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 12 },

  segmentContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderColor: Colors.line,
    marginBottom: 22,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderColor: 'transparent',
  },
  segmentBtnActive: {
    borderColor: Colors.navy,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  segmentBtnTextActive: {
    color: Colors.navy,
    fontWeight: '700',
  },

  // Empty State
  emptyPanel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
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
    fontSize: 15,
    fontWeight: '800',
    color: '#001743',
  },
  emptyDesc: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  switchBackPill: {
    backgroundColor: '#F1F4FB',
    borderRadius: 9999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginTop: 14,
  },
  switchBackPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#001743',
  },

  // Contract & Dispute Cards
  cardsStack: {
    gap: 14,
  },
  contractCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 23, 67, 0.05)',
    shadowColor: '#001743',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.025,
    shadowRadius: 10,
    elevation: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  refCode: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748B',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  simDealStage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EEF1FA',
    borderRadius: 12,
    padding: 13,
  },
  simIconSquircle: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  simCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  simPhone: {
    fontSize: 18,
    fontWeight: '800',
    color: '#001743',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
    marginTop: 1,
  },
  escrowCol: {
    alignItems: 'flex-end',
  },
  escrowLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  escrowVal: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#001743',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  timelineRow: {
    marginTop: 12,
    marginBottom: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryPillBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F1F4FB',
    borderRadius: 11,
    minHeight: 42,
    paddingHorizontal: 12,
  },
  secondaryPillBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#001743',
  },
  primaryPillBtn: {
    flex: 1.35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#001743',
    borderRadius: 11,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  primaryPillBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  chatPillBtn: {
    alignItems: 'center',
    backgroundColor: Colors.indigo,
    borderRadius: 11,
    flex: 1.45,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 10,
  },
  disputeReasonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#001743',
    lineHeight: 21,
  },
  disputeDateText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  resolutionBox: {
    backgroundColor: '#EEF1FA',
    borderRadius: 16,
    padding: 12,
    marginTop: 10,
  },
  resolutionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#001743',
  },
  resolutionText: {
    fontSize: 12.5,
    color: '#334155',
    marginTop: 3,
    lineHeight: 18,
  },
});
