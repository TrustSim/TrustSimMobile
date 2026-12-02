import apiClient from './apiClient';
import { Config } from '../constants/Config';
import {
  ApiResponse,
  ContractIntegrityResultDto,
  ContractPreviewDto,
  ContractSignResultDto,
  PagedResult,
  SignaturePointDto,
  TradeTransactionDto,
} from '../types';

export const contractService = {
  // Get current user's trade transactions / contracts
  async getMyContracts(filter?: {
    pageIndex?: number;
    pageSize?: number;
  }): Promise<ApiResponse<PagedResult<TradeTransactionDto>>> {
    const res = await apiClient.get<ApiResponse<PagedResult<TradeTransactionDto>>>(
      '/tradetransactions',
      {
        params: filter,
      }
    );
    return res.data;
  },

  // Get a single trade transaction by ID
  async getById(tradeId: string): Promise<ApiResponse<TradeTransactionDto>> {
    const res = await apiClient.get<ApiResponse<TradeTransactionDto>>(
      `/tradetransactions/${tradeId}`
    );
    return res.data;
  },

  // Preview 3-party contract content and signature status
  async preview(tradeId: string): Promise<ApiResponse<ContractPreviewDto>> {
    const res = await apiClient.get<ApiResponse<ContractPreviewDto>>(
      `/contracts/${tradeId}/preview`
    );
    return res.data;
  },

  // Sign e-Contract In-App with 6-digit PIN + Handwritten Signature + SoftHSMv2
  async inAppSign(
    tradeId: string,
    payload: {
      pin: string;
      signatureImageBase64?: string;
      strokes?: SignaturePointDto[][];
    }
  ): Promise<ApiResponse<ContractSignResultDto>> {
    const res = await apiClient.post<ApiResponse<ContractSignResultDto>>(
      `/contracts/${tradeId}/inapp-sign`,
      payload
    );
    return res.data;
  },

  // Get direct CDN or streaming URL for downloading signed PAdES PDF
  getDownloadUrl(tradeId: string): string {
    return `${Config.API_BASE_URL}/contracts/${tradeId}/download`;
  },

  // Verify contract document integrity & PAdES X.509 digital seal
  async verifyIntegrity(
    tradeId: string,
    clientSha256: string
  ): Promise<ApiResponse<ContractIntegrityResultDto>> {
    const res = await apiClient.post<ApiResponse<ContractIntegrityResultDto>>(
      `/contracts/${tradeId}/verify-integrity`,
      {
        clientSha256,
      }
    );
    return res.data;
  },
};
