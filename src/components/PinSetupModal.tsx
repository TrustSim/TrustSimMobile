import React, { useEffect, useRef, useState } from 'react';
import { PIN_LENGTH, PinKeypadSheet } from './PinKeypadSheet';

type SetupStep = 'OLD_PIN' | 'NEW_PIN' | 'CONFIRM_PIN';

interface PinSetupModalProps {
  visible: boolean;
  mode: 'setup' | 'change';
  loading?: boolean;
  onClose: () => void;
  onSubmit: (payload: { oldPin?: string; newPin: string }) => Promise<string | null>;
}

/**
 * Banking-style multi-step PIN setup / change modal:
 * - Setup mode (2 steps): Enter new 6-digit PIN -> Re-enter to confirm -> Auto-submit.
 * - Change mode (3 steps): Enter current PIN -> Enter new PIN -> Re-enter to confirm -> Auto-submit.
 */
export const PinSetupModal: React.FC<PinSetupModalProps> = ({
  visible,
  mode,
  loading = false,
  onClose,
  onSubmit,
}) => {
  const initialStep: SetupStep = mode === 'change' ? 'OLD_PIN' : 'NEW_PIN';
  const [step, setStep] = useState<SetupStep>(initialStep);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [currentInput, setCurrentInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    if (visible) {
      clearTimer();
      setStep(mode === 'change' ? 'OLD_PIN' : 'NEW_PIN');
      setOldPin('');
      setNewPin('');
      setCurrentInput('');
      setError(null);
      setSubmitting(false);
    }
    return clearTimer;
  }, [visible, mode]);

  const triggerError = (message: string, targetStep?: SetupStep) => {
    setError(message);
    setCurrentInput('');
    if (targetStep) {
      setStep(targetStep);
      if (targetStep === 'OLD_PIN') {
        setOldPin('');
        setNewPin('');
      } else if (targetStep === 'NEW_PIN') {
        setNewPin('');
      }
    }
    setShakeKey((k) => k + 1);
  };

  const handleCompleteStep = async (entered: string) => {
    if (step === 'OLD_PIN') {
      setOldPin(entered);
      setCurrentInput('');
      setError(null);
      setStep('NEW_PIN');
      return;
    }

    if (step === 'NEW_PIN') {
      if (mode === 'change' && entered === oldPin) {
        triggerError('Mã PIN mới phải khác mã PIN hiện tại.');
        return;
      }
      setNewPin(entered);
      setCurrentInput('');
      setError(null);
      setStep('CONFIRM_PIN');
      return;
    }

    // CONFIRM_PIN
    if (entered !== newPin) {
      triggerError('Mã PIN xác nhận không khớp. Vui lòng nhập lại.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const serverError = await onSubmit({
        oldPin: mode === 'change' ? oldPin : undefined,
        newPin,
      });
      if (serverError) {
        // In change mode, backend failure usually means wrong current PIN -> return to step 1
        triggerError(serverError, mode === 'change' ? 'OLD_PIN' : 'NEW_PIN');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (loading || submitting || currentInput.length >= PIN_LENGTH) return;
    const next = currentInput + digit;
    setCurrentInput(next);
    if (error) setError(null);

    if (next.length === PIN_LENGTH) {
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void handleCompleteStep(next);
      }, 140);
    }
  };

  const handleBackspace = () => {
    if (loading || submitting || currentInput.length === 0) return;
    clearTimer();
    setCurrentInput((prev) => prev.slice(0, -1));
  };

  const handleBack = () => {
    clearTimer();
    setCurrentInput('');
    setError(null);
    if (step === 'CONFIRM_PIN') {
      setNewPin('');
      setStep('NEW_PIN');
    } else if (step === 'NEW_PIN' && mode === 'change') {
      setOldPin('');
      setStep('OLD_PIN');
    }
  };

  const totalSteps = mode === 'change' ? 3 : 2;
  const currentStepNumber =
    mode === 'change'
      ? step === 'OLD_PIN'
        ? 1
        : step === 'NEW_PIN'
          ? 2
          : 3
      : step === 'NEW_PIN'
        ? 1
        : 2;

  const copy =
    step === 'OLD_PIN'
      ? {
          title: 'Nhập Mã PIN Hiện Tại',
          subtitle: 'Nhập mã PIN 6 số đang sử dụng để xác minh danh tính trước khi đổi',
        }
      : step === 'NEW_PIN'
        ? {
            title: mode === 'change' ? 'Tạo Mã PIN Mới' : 'Thiết Lập Mã PIN 6 Số',
            subtitle: 'Nhập 6 chữ số làm mã PIN cá nhân cho chữ ký số và ký hợp đồng',
          }
        : {
            title: 'Xác Nhận Lại Mã PIN',
            subtitle: 'Nhập lại chính xác 6 chữ số bạn vừa tạo để hoàn tất',
          };

  const canGoBack =
    step === 'CONFIRM_PIN' || (step === 'NEW_PIN' && mode === 'change');

  return (
    <PinKeypadSheet
      visible={visible}
      title={copy.title}
      subtitle={copy.subtitle}
      value={currentInput}
      stepInfo={{ current: currentStepNumber, total: totalSteps }}
      loading={loading || submitting}
      loadingLabel={mode === 'change' ? 'Đang cập nhật mã PIN…' : 'Đang lưu mã PIN…'}
      error={error}
      shakeKey={shakeKey}
      canGoBack={canGoBack}
      secondaryActionLabel={step === 'CONFIRM_PIN' ? 'Nhập lại mã PIN mới' : undefined}
      onSecondaryAction={step === 'CONFIRM_PIN' ? handleBack : undefined}
      onBack={handleBack}
      onClose={() => {
        clearTimer();
        onClose();
      }}
      onDigit={handleDigit}
      onBackspace={handleBackspace}
    />
  );
};
