import apiClient from './apiClient';
import type { ApiResponse } from '../types';

export interface AiConsultationResponse {
  sessionId: string;
  replyContent: string;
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
};
