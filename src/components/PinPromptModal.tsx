import React, { useEffect, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './Button';
import { BorderRadius, Colors, Spacing } from '../constants/theme';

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
  subtitle = 'Vui lòng nhập mã PIN 6 chữ số để xác nhận thao tác này:',
  confirmLabel = 'Xác Nhận',
  loading = false,
  error = null,
  onClose,
  onConfirm,
}) => {
  const [pin, setPin] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setPin('');
      setLocalError(null);
    }
  }, [visible]);

  const handleConfirm = () => {
    const trimmed = pin.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setLocalError('Mã PIN phải gồm đúng 6 chữ số.');
      return;
    }
    setLocalError(null);
    onConfirm(trimmed);
  };

  const displayError = error || localError;

  return (
    <Modal visible={visible} animationType="fade" transparent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="lock-closed" size={20} color={Colors.primary} />
              <Text style={styles.title}>{title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>{subtitle}</Text>

          <TextInput
            style={styles.pinInput}
            placeholder="● ● ● ● ● ●"
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            value={pin}
            onChangeText={(txt) => {
              setPin(txt.replace(/[^0-9]/g, ''));
              setLocalError(null);
            }}
            autoFocus
          />

          {displayError && <Text style={styles.errorText}>{displayError}</Text>}

          <View style={styles.actions}>
            <Button
              title="Hủy"
              variant="outline"
              size="md"
              onPress={onClose}
              style={{ flex: 1, marginRight: Spacing.sm }}
            />
            <Button
              title={confirmLabel}
              variant="primary"
              size="md"
              loading={loading}
              onPress={handleConfirm}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  closeBtn: {
    padding: 4,
  },
  subtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: Spacing.md,
  },
  pinInput: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 10,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  errorText: {
    fontSize: 12,
    color: Colors.danger,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    marginTop: Spacing.sm,
  },
});
