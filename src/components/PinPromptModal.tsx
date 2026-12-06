import React, { useEffect, useRef, useState } from 'react';
import { PIN_LENGTH, PinKeypadSheet } from './PinKeypadSheet';

interface PinPromptModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (pin: string) => void;
}

export const PinPromptModal: React.FC<PinPromptModalProps> = ({
  visible,
  title = 'Nhập Mã PIN Bảo Mật',
  subtitle = 'Nhập mã PIN 6 chữ số để xác nhận giao dịch này',
  loading = false,
  error = null,
  onClose,
  onConfirm,
}) => {
  const [pin, setPin] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const submitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevErrorRef = useRef<string | null>(null);

  const clearPendingTimer = () => {
    if (submitTimerRef.current) {
      clearTimeout(submitTimerRef.current);
      submitTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (visible) {
      clearPendingTimer();
      setPin('');
      setLocalError(null);
      prevErrorRef.current = null;
    }
    return clearPendingTimer;
  }, [visible]);

  // Shake and reset PIN boxes whenever backend returns a new error
  useEffect(() => {
    if (visible && error && error !== prevErrorRef.current) {
      setPin('');
      setShakeKey((k) => k + 1);
    }
    prevErrorRef.current = error;
  }, [visible, error]);

  const handleDigit = (digit: string) => {
    if (loading || pin.length >= PIN_LENGTH) return;
    const next = pin + digit;
    setPin(next);
    if (localError) setLocalError(null);

    if (next.length === PIN_LENGTH) {
      clearPendingTimer();
      submitTimerRef.current = setTimeout(() => {
        submitTimerRef.current = null;
        onConfirm(next);
      }, 130);
    }
  };

  const handleBackspace = () => {
    if (loading || pin.length === 0) return;
    clearPendingTimer();
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <PinKeypadSheet
      visible={visible}
      title={title}
      subtitle={subtitle}
      value={pin}
      loading={loading}
      loadingLabel="Đang xác thực mã PIN…"
      error={error || localError}
      shakeKey={shakeKey}
      onClose={() => {
        clearPendingTimer();
        onClose();
      }}
      onDigit={handleDigit}
      onBackspace={handleBackspace}
    />
  );
};
