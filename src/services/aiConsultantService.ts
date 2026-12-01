import apiClient from './apiClient';
import type { ApiResponse, PagedResult } from '../types';

export interface ConsultationSimSuggestion {
  simNumberId?: string;
  phoneNumber: string;
  price: number;
  carrierName: string;
  highlightReason: string;
}

export interface AiConsultationResponse {
  sessionId: string;
  messageId?: string;
  replyContent: string;
  suggestedSims?: ConsultationSimSuggestion[];
  referencedDocuments?: string[];
}

export interface ConsultationSessionDto {
  id: string;
  sessionTitle: string;
  targetBudgetMin?: number;
  targetBudgetMax?: number;
  userBirthYear?: number;
  userCareer?: string;
  fengShuiElement?: string;
  createdDate: string;
  lastMessageDate?: string;
  messageCount?: number;
}

export interface ConsultationMessageDto {
  id: string;
  sessionId?: string;
  senderRole: 'USER' | 'ASSISTANT' | number;
  messageContent: string;
  suggestedSims?: ConsultationSimSuggestion[];
  createdDate: string;
}

export const aiConsultantService = {
  async chat(message: string, sessionId?: string): Promise<AiConsultationResponse> {
    const response = await apiClient.post<ApiResponse<AiConsultationResponse>>('/ai/consultant/chat', {
      message,
      sessionId,
    });
    if (response.data.success && response.data.data) return response.data.data;
    throw new Error(response.data.message || 'Không thể nhận phản hồi từ AI.');
  },

  async getSessions(params?: {
    pageIndex?: number;
    pageSize?: number;
    keyword?: string;
  }): Promise<PagedResult<ConsultationSessionDto>> {
    const pageIndex = params?.pageIndex ?? 1;
    const pageSize = params?.pageSize ?? 25;
    const response = await apiClient.get<ApiResponse<PagedResult<ConsultationSessionDto>>>('/ai/consultant/sessions', {
      params: {
        pageIndex,
        pageSize,
        keyword: params?.keyword || undefined,
        sortBy: 'CreatedDate',
        sortOrder: 'Desc',
      },
    });
    if (response.data.success && response.data.data) return response.data.data;
    return {
      items: [],
      pageIndex,
      pageSize,
      totalCount: 0,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    };
  },

  async getSessionMessages(
    sessionId: string,
    params?: { pageIndex?: number; pageSize?: number }
  ): Promise<PagedResult<ConsultationMessageDto>> {
    const pageIndex = params?.pageIndex ?? 1;
    const pageSize = params?.pageSize ?? 50;
    const response = await apiClient.get<ApiResponse<PagedResult<ConsultationMessageDto>>>(
      `/ai/consultant/sessions/${encodeURIComponent(sessionId)}/messages`,
      {
        params: {
          pageIndex,
          pageSize,
          sortBy: 'CreatedDate',
          sortOrder: 'Desc',
        },
      }
    );
    if (response.data.success && response.data.data) return response.data.data;
    return {
      items: [],
      pageIndex,
      pageSize,
      totalCount: 0,
      totalPages: 0,
      hasPreviousPage: false,
      hasNextPage: false,
    };
  },
};
