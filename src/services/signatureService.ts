import apiClient from './apiClient';
import {
  ApiResponse,
  PinStatusDto,
  SignaturePointDto,
  SigningEligibilityDto,
  UserDigitalSignatureDto,
} from '../types';

export const signatureService = {
  async getPinStatus(): Promise<ApiResponse<PinStatusDto>> {
    const res = await apiClient.get<ApiResponse<PinStatusDto>>('/users/me/pin/status');
    return res.data;
  },

  async setupPin(pin: string): Promise<ApiResponse<PinStatusDto>> {
    const res = await apiClient.post<ApiResponse<PinStatusDto>>('/users/me/pin/setup', { pin });
    return res.data;
  },

  async changePin(oldPin: string, newPin: string): Promise<ApiResponse<PinStatusDto>> {
    const res = await apiClient.post<ApiResponse<PinStatusDto>>('/users/me/pin/change', {
      oldPin,
      newPin,
    });
    return res.data;
  },

  async verifyPin(pin: string): Promise<ApiResponse<boolean>> {
    const res = await apiClient.post<ApiResponse<boolean>>('/users/me/pin/verify', { pin });
    return res.data;
  },

  async getSigningEligibility(): Promise<ApiResponse<SigningEligibilityDto>> {
    const res = await apiClient.get<ApiResponse<SigningEligibilityDto>>('/users/me/signing-eligibility');
    return res.data;
  },

  async getMySignatures(): Promise<ApiResponse<UserDigitalSignatureDto[]>> {
    const res = await apiClient.get<ApiResponse<UserDigitalSignatureDto[]>>('/users/me/signatures');
    return res.data;
  },

  async createSignature(payload: {
    signatureName: string;
    pin: string;
    activateImmediately?: boolean;
    requireHandwrittenMatch?: boolean;
    baselineSignatureImageBase64?: string;
    baselineStrokes?: SignaturePointDto[][];
  }): Promise<ApiResponse<UserDigitalSignatureDto>> {
    const res = await apiClient.post<ApiResponse<UserDigitalSignatureDto>>(
      '/users/me/signatures',
      payload
    );
    return res.data;
  },

  async updateSignature(
    signatureId: string,
    payload: {
      signatureName: string;
      pin: string;
      requireHandwrittenMatch?: boolean;
      baselineSignatureImageBase64?: string;
      baselineStrokes?: SignaturePointDto[][];
    }
  ): Promise<ApiResponse<UserDigitalSignatureDto>> {
    const res = await apiClient.put<ApiResponse<UserDigitalSignatureDto>>(
      `/users/me/signatures/${signatureId}`,
      payload
    );
    return res.data;
  },

  async activateSignature(
    signatureId: string,
    pin: string
  ): Promise<ApiResponse<UserDigitalSignatureDto>> {
    const res = await apiClient.post<ApiResponse<UserDigitalSignatureDto>>(
      `/users/me/signatures/${signatureId}/activate`,
      { pin }
    );
    return res.data;
  },

  async deleteSignature(signatureId: string, pin: string): Promise<ApiResponse<boolean>> {
    const res = await apiClient.delete<ApiResponse<boolean>>(
      `/users/me/signatures/${signatureId}`,
      { data: { pin } }
    );
    return res.data;
  },
};
