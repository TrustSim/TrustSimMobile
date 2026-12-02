import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './Button';
import { BorderRadius, Colors, Spacing } from '../constants/theme';

interface SignaturePadModalProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onConfirm: (base64Signature: string, strokes?: Point[][]) => void;
}

interface Point {
  x: number;
  y: number;
  t: number;
}

export const SignaturePadModal: React.FC<SignaturePadModalProps> = ({
  visible,
  title = 'Vẽ Chữ Ký Tay Điện Tử',
  subtitle = 'Vui lòng dùng ngón tay hoặc bút cảm ứng ký tên vào khung bên dưới:',
  onClose,
  onConfirm,
}) => {
  const [paths, setPaths] = useState<Point[][]>([]);
  const [currentPath, setCurrentPath] = useState<Point[]>([]);
  const [penColor, setPenColor] = useState<string>('#1E3A8A'); // Default Blue ink
  const currentPathRef = useRef<Point[]>([]);
  const gestureStartMsRef = useRef<number | null>(null);

  useEffect(() => {
    if (visible) {
      currentPathRef.current = [];
      gestureStartMsRef.current = null;
      setPaths([]);
      setCurrentPath([]);
    }
  }, [visible]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY, timestamp } = evt.nativeEvent;
        if (gestureStartMsRef.current === null) {
          gestureStartMsRef.current = timestamp;
        }
        const next = [{ x: locationX, y: locationY, t: Math.max(0, timestamp - gestureStartMsRef.current) }];
        currentPathRef.current = next;
        setCurrentPath(next);
      },
      onPanResponderMove: (evt) => {
        const { locationX, locationY, timestamp } = evt.nativeEvent;
        const startMs = gestureStartMsRef.current ?? timestamp;
        const next = [...currentPathRef.current, { x: locationX, y: locationY, t: Math.max(0, timestamp - startMs) }];
        currentPathRef.current = next;
        setCurrentPath(next);
      },
      onPanResponderRelease: () => {
        if (currentPathRef.current.length > 0) {
          const finished = [...currentPathRef.current];
          setPaths((prev) => [...prev, finished]);
        }
        currentPathRef.current = [];
        setCurrentPath([]);
      },
    })
  ).current;

  const handleClear = () => {
    currentPathRef.current = [];
    gestureStartMsRef.current = null;
    setPaths([]);
    setCurrentPath([]);
  };

  const buildSvgDataUri = (strokes: Point[][]): string => {
    const pathElements = strokes
      .filter((s) => s.length > 0)
      .map((stroke) => {
        const d = stroke
          .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
          .join(' ');
        return `<path d="${d}" fill="none" stroke="${penColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
      })
      .join('');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 200">${pathElements}</svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  };

  const handleSave = () => {
    const allStrokes = currentPath.length > 0 ? [...paths, currentPath] : paths;
    if (allStrokes.length === 0) {
      alert('Vui lòng ký tên của bạn vào khung trước khi lưu.');
      return;
    }
    const svgDataUri = buildSvgDataUri(allStrokes);
    onConfirm(svgDataUri, allStrokes);
  };

  const STROKE_WIDTH = 3;

  const renderStroke = (stroke: Point[], keyPrefix: string) => {
    if (stroke.length === 0) return null;
    if (stroke.length === 1) {
      const pt = stroke[0];
      return (
        <View
          key={`${keyPrefix}-dot`}
          style={{
            position: 'absolute',
            left: pt.x - STROKE_WIDTH / 2,
            top: pt.y - STROKE_WIDTH / 2,
            width: STROKE_WIDTH,
            height: STROKE_WIDTH,
            borderRadius: STROKE_WIDTH / 2,
            backgroundColor: penColor,
          }}
        />
      );
    }

    return stroke.slice(1).map((p2, idx) => {
      const p1 = stroke[idx];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const length = Math.hypot(dx, dy);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const segWidth = length + STROKE_WIDTH;

      return (
        <View
          key={`${keyPrefix}-${idx}`}
          style={{
            position: 'absolute',
            left: midX - segWidth / 2,
            top: midY - STROKE_WIDTH / 2,
            width: segWidth,
            height: STROKE_WIDTH,
            borderRadius: STROKE_WIDTH / 2,
            backgroundColor: penColor,
            transform: [{ rotate: `${angle}deg` }],
          }}
        />
      );
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.overlay}>
        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="pencil" size={20} color={Colors.primary} />
              <Text style={styles.title}>{title}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={styles.instruction}>
            {subtitle}
          </Text>

          {/* Canvas Area */}
          <View style={styles.canvasContainer} {...panResponder.panHandlers}>
            <View style={styles.signatureLine} />
            <Text style={styles.watermarkText}>(Ký bằng ngón tay hoặc bút cảm ứng)</Text>

            {/* Continuous line-segment rendering */}
            {paths.map((path, idx) => (
              <View key={idx} style={StyleSheet.absoluteFill} pointerEvents="none">
                {renderStroke(path, `p-${idx}`)}
              </View>
            ))}

            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              {renderStroke(currentPath, 'curr')}
            </View>
          </View>

          {/* Color & Tool Options */}
          <View style={styles.toolsRow}>
            <View style={styles.colorGroup}>
              <Text style={styles.toolLabel}>Màu mực:</Text>
              <TouchableOpacity
                style={[
                  styles.colorBtn,
                  { backgroundColor: '#1E3A8A' },
                  penColor === '#1E3A8A' && styles.colorSelected,
                ]}
                onPress={() => setPenColor('#1E3A8A')}
              />
              <TouchableOpacity
                style={[
                  styles.colorBtn,
                  { backgroundColor: '#0F172A' },
                  penColor === '#0F172A' && styles.colorSelected,
                ]}
                onPress={() => setPenColor('#0F172A')}
              />
            </View>

            <TouchableOpacity style={styles.clearBtn} onPress={handleClear}>
              <Ionicons name="trash-outline" size={16} color={Colors.danger} />
              <Text style={styles.clearBtnText}>Xóa làm lại</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.legalNotice}>
            Chữ ký tay này sẽ được gắn vào văn bản hợp đồng và biên bản bàn giao SIM để đảm bảo tính pháp lý.
          </Text>

          {/* Buttons */}
          <View style={styles.actionButtons}>
            <Button
              title="Lưu và Sử Dụng Chữ Ký"
              variant="primary"
              size="md"
              onPress={handleSave}
              style={styles.saveBtn}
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
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.lg,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginLeft: Spacing.xs,
  },
  closeBtn: {
    padding: Spacing.xs,
  },
  instruction: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  canvasContainer: {
    height: 220,
    backgroundColor: '#FAF5FF',
    borderWidth: 2,
    borderColor: '#E9D5FF',
    borderRadius: BorderRadius.md,
    borderStyle: 'dashed',
    position: 'relative',
    overflow: 'hidden',
  },
  signatureLine: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: '#CBD5E1',
  },
  watermarkText: {
    position: 'absolute',
    bottom: 15,
    width: '100%',
    textAlign: 'center',
    fontSize: 11,
    color: '#94A3B8',
  },
  pointDot: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  toolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
  },
  colorGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toolLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginRight: Spacing.sm,
  },
  colorBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: Spacing.xs,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorSelected: {
    borderColor: Colors.accent,
    transform: [{ scale: 1.15 }],
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.xs,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.danger,
    marginLeft: 4,
  },
  legalNotice: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: Spacing.sm,
    lineHeight: 16,
  },
  actionButtons: {
    marginTop: Spacing.lg,
  },
  saveBtn: {
    width: '100%',
  },
});
