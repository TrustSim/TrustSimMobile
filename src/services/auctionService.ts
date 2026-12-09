import { apiClient } from './apiClient';
import { ApiResponse, PagedResult } from '../types';

export interface AuctionDto {
  id: string; auctionCode?: string; simPhoneNumber: string; carrierName: string; carrierId?: string; categoryIds?: string[];
  auctionType: string; auctionStatus: string; startingPrice: number; currentPrice: number;
  minBidStep?: number; extensionDurationSeconds?: number; paymentGracePeriodHours?: number;
  startAt: string; endAt: string; registrationStartAt: string; registrationEndAt: string;
  depositAmount: number; isUserRegistered: boolean;
  totalBids?: number; formatRhythmName?: string; categories?: string[];
  dutchDecreaseIntervalSeconds?: number; dutchDecreaseAmount?: number; reservePrice?: number;
}
export interface AuctionAlertInput {
  name: string; isEnabled: boolean; auctionType?: number | null; carrierId?: string | null;
  categoryId?: string | null; minPrice?: number | null; maxPrice?: number | null; expectedVersion?: number;
}
export interface AuctionAlertPreference extends AuctionAlertInput { id: string; version: number; lastSentAt?: string; }
export interface Carrier { id: string; carrierName: string; }
export interface Category { id: string; categoryName: string; }
function unwrap<T>(r: ApiResponse<T>): T { if (!r.success || r.data == null) throw new Error(r.message || 'Không tải được dữ liệu.'); return r.data; }
function normalize(p: AuctionAlertPreference): AuctionAlertPreference {
  const type = String(p.auctionType ?? '');
  return { ...p, auctionType: type === 'ENGLISH' || type === '0' ? 0 : type === 'DUTCH' || type === '1' ? 1 : null };
}
export type ActiveAuctionStatusFilter = 'SCHEDULE' | 'ACTIVE';

export function isEndedOrHiddenAuction(item: AuctionDto, now = Date.now()): boolean {
  const status = String(item.auctionStatus ?? '').toUpperCase();
  if (
    status === 'END' ||
    status === '3' ||
    status === 'CANCELLED' ||
    status === '4' ||
    status === 'DRAFT' ||
    status === '0'
  ) {
    return true;
  }
  const endMs = Date.parse(item.endAt);
  return Number.isFinite(endMs) && endMs <= now;
}

export const auctionService = {
  async list(
    pageIndex = 1,
    type?: number,
    keyword?: string,
    pageSize = 20,
    status?: ActiveAuctionStatusFilter
  ) {
    return unwrap((await apiClient.get<ApiResponse<PagedResult<AuctionDto>>>('/auctions', {
      params: {
        pageIndex,
        pageSize,
        type,
        keyword: keyword || undefined,
        status: status || undefined,
      },
    })).data);
  },
  async detail(id: string) { return unwrap((await apiClient.get<ApiResponse<AuctionDto>>(`/auctions/${id}`)).data); },
  async register(id: string) { return unwrap((await apiClient.post<ApiResponse<boolean>>(`/auctions/${id}/register`)).data); },
  async carriers() { return unwrap((await apiClient.get<ApiResponse<Carrier[]>>('/Carriers')).data); },
  async categories() { return unwrap((await apiClient.get<ApiResponse<Category[]>>('/Categories')).data); },
};
export const auctionAlertService = {
  async list() { return unwrap((await apiClient.get<ApiResponse<AuctionAlertPreference[]>>('/AuctionAlerts')).data).map(normalize); },
  async save(input: AuctionAlertInput, id?: string) {
    const url = `/AuctionAlerts${id ? `/${id}` : ''}`;
    const r = id ? await apiClient.put<ApiResponse<AuctionAlertPreference>>(url, input) : await apiClient.post<ApiResponse<AuctionAlertPreference>>(url, input);
    return normalize(unwrap(r.data));
  },
  async remove(p: AuctionAlertPreference) { return unwrap((await apiClient.delete<ApiResponse<boolean>>(`/AuctionAlerts/${p.id}`, { params: { expectedVersion: p.version } })).data); },
};
