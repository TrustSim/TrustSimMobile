import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import apiClient from './apiClient';
import type { ApiResponse, PagedResult } from '../types';

export interface DisputeView {
  id: string; tradeTransactionId: string; tradeTransactionCode: string; reason: string; category: string;
  status: string; version: number; createdDate: string; updatedAt: string; serverTimeUtc: string;
  adminResolutionNotes?: string; resolvedAt?: string;
  capabilities: { canAddEvidence: boolean };
  hold?: { isActive: boolean };
  evidenceRequest?: { party: 'BUYER' | 'SELLER' | 'BOTH'; instructions: string; dueAt: string; isAnswered: boolean };
  resolution?: { financialStatus: string; settlement?: { action: 'BUYER_REFUND' | 'SELLER_PAYOUT'; recipientAmount: number } | null };
  proofs: { id: string; fileName: string; uploadedAtUtc: string }[];
}
export interface Eligibility { canCreateDispute: boolean; reason?: string; existingDisputeId?: string; isOnHold: boolean }
export interface DisputeEvent { id: string; action: string; reason?: string; occurredAtUtc: string }
export const disputeRequestId = () => {
  const crypto = (globalThis as unknown as { crypto?: { randomUUID?: () => string } }).crypto;
  return crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16); return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
};
async function get<T>(path: string): Promise<T> {
  const res = await apiClient.get<ApiResponse<T>>(`/disputes${path}`);
  if (!res.data.success || !res.data.data) throw new Error(res.data.message);
  return res.data.data;
}
export const disputeWorkflow = {
  eligibility: (tradeId: string) => get<Eligibility>(`/eligibility?tradeId=${encodeURIComponent(tradeId)}`),
  detail: (id: string) => get<DisputeView>(`/${id}`),
  events: (id: string, pageIndex = 1) => get<PagedResult<DisputeEvent>>(`/${id}/events?pageIndex=${pageIndex}&pageSize=20`),
  list: (pageIndex = 1) => get<PagedResult<DisputeView>>(`?pageIndex=${pageIndex}&pageSize=20`),
  async create(tradeTransactionId: string, reason: string, category: string, createRequestId: string, assetIds: string[]) {
    const res = await apiClient.post<ApiResponse<DisputeView>>('/disputes', { tradeTransactionId, reason, category, createRequestId, assetIds });
    if (!res.data.success || !res.data.data) throw new Error(res.data.message);
    return res.data.data;
  },
  async upload(tradeId: string, asset: ImagePickerAsset) {
    const form = new FormData(); form.append('tradeId', tradeId);
    if (Platform.OS === 'web') form.append('file', await (await fetch(asset.uri)).blob(), asset.fileName || 'evidence.jpg');
    else form.append('file', { uri: asset.uri, name: asset.fileName || 'evidence.jpg', type: asset.mimeType || 'image/jpeg' } as unknown as Blob);
    const res = await apiClient.post<ApiResponse<{ assetId: string }>>('/disputes/evidence-uploads', form);
    if (!res.data.data) throw new Error(res.data.message);
    return res.data.data.assetId;
  },
  async attach(id: string, expectedVersion: number, assetIds: string[], requestId: string) {
    const res = await apiClient.post<ApiResponse<DisputeView>>(`/disputes/${id}/proofs`, { expectedVersion, assetIds, requestId });
    if (!res.data.data) throw new Error(res.data.message); return res.data.data;
  },
};
