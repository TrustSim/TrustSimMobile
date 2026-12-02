import apiClient from './apiClient';
import type { ApiResponse, PagedResult } from '../types';

export type ConversationType = 'DIRECT' | 'SUPPORT';
export type SupportStatus = 'NONE' | 'PENDING' | 'CLAIMED' | 'RESOLVED';

export interface ChatConversation {
  id: string;
  type: ConversationType;
  supportStatus: SupportStatus;
  displayTitle: string;
  lastMessagePreview?: string;
  lastMessageAt?: string;
  unreadCount: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  messageType: 'TEXT' | 'IMAGE' | 'PDF_DOCUMENT' | 'SYSTEM';
  attachmentUrl?: string;
  attachmentFileName?: string;
  isAttachmentExpired?: boolean;
  createdDate: string;
  isRead: boolean;
}

function dataOrThrow<T>(response: ApiResponse<T>, fallback: string): T {
  if (response.success && response.data) return response.data;
  throw new Error(response.message || fallback);
}

export const chatService = {
  async list(type?: ConversationType, supportStatus?: SupportStatus): Promise<PagedResult<ChatConversation>> {
    const response = await apiClient.get<ApiResponse<PagedResult<ChatConversation>>>('/chat/conversations', {
      params: {
        pageIndex: 1,
        pageSize: 100,
        type: type || undefined,
        supportStatus: supportStatus || undefined,
      },
    });
    return dataOrThrow(response.data, 'Không thể tải hội thoại');
  },
  async messages(id: string, pageIndex = 1): Promise<PagedResult<ChatMessage>> {
    const response = await apiClient.get<ApiResponse<PagedResult<ChatMessage>>>(
      `/chat/conversations/${encodeURIComponent(id)}/messages`,
      { params: { pageIndex, pageSize: 50 } }
    );
    return dataOrThrow(response.data, 'Không thể tải tin nhắn');
  },
  async direct(targetUserId: string): Promise<ChatConversation> {
    const response = await apiClient.post<ApiResponse<ChatConversation>>('/chat/conversations/direct', {
      targetUserId,
    });
    return dataOrThrow(response.data, 'Không thể mở hội thoại');
  },
  async support(initialMessage?: string): Promise<ChatConversation> {
    const response = await apiClient.post<ApiResponse<ChatConversation>>('/chat/conversations/support', {
      initialMessage,
    });
    return dataOrThrow(response.data, 'Không thể mở hội thoại hỗ trợ');
  },
  async resolve(id: string): Promise<ChatConversation> {
    const response = await apiClient.post<ApiResponse<ChatConversation>>(
      `/chat/conversations/${encodeURIComponent(id)}/resolve`,
      {}
    );
    return dataOrThrow(response.data, 'Không thể kết thúc hội thoại');
  },
  async send(id: string, content: string): Promise<ChatMessage> {
    const body = new FormData();
    body.append('Content', content.trim());
    const response = await apiClient.post<ApiResponse<ChatMessage>>(
      `/chat/conversations/${encodeURIComponent(id)}/messages`,
      body
    );
    return dataOrThrow(response.data, 'Không thể gửi tin nhắn');
  },
  async read(id: string): Promise<void> {
    await apiClient.post(`/chat/conversations/${encodeURIComponent(id)}/read`, {});
  },
};
