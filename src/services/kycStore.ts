import type { EkycSubmitResultDto } from '../types';
class KycStore {
  review: EkycSubmitResultDto | null = null;
  reviewUserId: string | null = null;
  setReview(result: EkycSubmitResultDto, userId: string) { this.review = result; this.reviewUserId = userId; }
  frontUri: string | null = null;
  backUri: string | null = null;
  selfieUri: string | null = null;

  setFront(uri: string) {
    this.frontUri = uri;
  }

  setBack(uri: string) {
    this.backUri = uri;
  }

  setSelfie(uri: string) {
    this.selfieUri = uri;
  }

  clear() {
    this.review = null;
    this.reviewUserId = null;
    this.frontUri = null;
    this.backUri = null;
    this.selfieUri = null;
  }
}

export const kycStore = new KycStore();
