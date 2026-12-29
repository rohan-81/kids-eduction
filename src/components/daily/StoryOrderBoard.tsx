import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, ComponentRef, PointerEvent as WebPointerEvent } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import type { AppLanguage } from '../../types';
import { ClayButton } from '../clay';
import { CloudIcon } from '../cloud';
import { useCloudStyles } from '../games/useCloudStyles';
import { formatNumberDigits } from '../../utils/languageData';
import { cloudColors, cloudFont, cloudShadow } from '../../theme/cloudTheme';
import { webStyle } from '../../utils/webStyle';

type Frame = { id: string; image?: number };
type Zone = { x: number; y: number; width: number; height: number };
const copy = {
  gu: { instruction: 'ચિત્ર ખેંચીને ખાલી ખાને મૂકો અથવા ચિત્ર પર ટેપ કરો.', panel: 'તમારી વાર્તાનો ક્રમ', check: 'ક્રમ તપાસો', frame: 'ચિત્ર', slot: 'ખાનું', remove: 'ચિત્ર કાઢો' },
  hi: { instruction: 'चित्र खींचकर खाली खाने में रखो या चित्र पर टैप करो।', panel: 'तुम्हारी कहानी का क्रम', check: 'क्रम जाँचो', frame: 'चित्र', slot: 'खाना', remove: 'चित्र हटाओ' },
  en: { instruction: 'Drag a picture into a slot or tap it to place it.', panel: 'Your story order', check: 'Check the order', frame: 'Picture', slot: 'Slot', remove: 'Remove picture' },
};

export function arrangeStoryFrame(slots: (string | null)[], id: string, destination: number) {
  if (destination < 0 || destination >= slots.length) return slots;
  const next = [...slots];
  const previous = next.indexOf(id);
  if (previous !== -1) next[previous] = next[destination];
  next[destination] = id;
  return next;
}

function DraggableFrame({ frame, label, disabled, highlighted, onPress, onDrop, onDragChange, grid, inSlot }: {
  frame: Frame; label: string; disabled?: boolean; highlighted?: boolean;
  onPress: () => void; onDrop: (x: number, y: number) => void; onDragChange: (active: boolean) => void;
  grid?: boolean; inSlot?: boolean;
}) {
  const styles = useCloudStyles(baseStyles);
  const offset = useRef(new Animated.ValueXY()).current;
  const [dragging, setDragging] = useState(false);
  const webPointer = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const callbacks = useRef({ onDrop, onDragChange, disabled });
  useEffect(() => { callbacks.current = { onDrop, onDragChange, disabled }; }, [onDrop, onDragChange, disabled]);
  const responder = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  if (!responder.current) {
    const reset = () => {
      offset.setValue({ x: 0, y: 0 });
      setDragging(false);
      callbacks.current.onDragChange(false);
    };
    responder.current = PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => !callbacks.current.disabled && Math.hypot(gesture.dx, gesture.dy) > 6,
      onPanResponderGrant: () => {
        setDragging(true);
        callbacks.current.onDragChange(true);
      },
      onPanResponderMove: (_, gesture) => offset.setValue({ x: gesture.dx, y: gesture.dy }),
      onPanResponderRelease: (_, gesture) => {
        callbacks.current.onDrop(gesture.moveX, gesture.moveY);
        reset();
      },
      onPanResponderTerminate: reset,
      onPanResponderTerminationRequest: () => false,
    });
  }

  function movePointer(event: WebPointerEvent<HTMLElement>) {
    const start = webPointer.current;
    if (!start || event.pointerId !== start.id) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    if (!start.moved) {
      if (Math.hypot(x, y) <= 6) return;
      start.moved = true;
      suppressClick.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      onDragChange(true);
    }
    offset.setValue({ x, y });
  }

  function finishPointer(event: WebPointerEvent<HTMLElement>) {
    const start = webPointer.current;
    if (!start || event.pointerId !== start.id) return;
    webPointer.current = null;
    if (!start.moved) return;
    offset.setValue({ x: 0, y: 0 });
    setDragging(false);
    onDragChange(false);
    if (event.type === 'pointerup') onDrop(event.clientX, event.clientY);
  }

  const webHandlers = {
    onPointerDown(event: WebPointerEvent<HTMLElement>) {
      if (disabled || !event.isPrimary || event.button !== 0) return;
      suppressClick.current = false;
      webPointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    },
    onPointerMove: movePointer,
    onPointerUp: finishPointer,
    onPointerCancel: finishPointer,
    onLostPointerCapture(event: WebPointerEvent<HTMLElement>) {
      if (event.target === event.currentTarget) finishPointer(event);
    },
  } as unknown as Partial<ComponentProps<typeof View>>;

  return <Animated.View
    style={[inSlot ? styles.tileInSlot : styles.tile, !inSlot && grid && styles.tileGrid, webDragStyle,
      dragging && styles.dragging, { transform: offset.getTranslateTransform() }]}
    {...(Platform.OS === 'web' ? webHandlers : responder.current.panHandlers)}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={() => {
      if (!suppressClick.current) onPress();
      suppressClick.current = false;
    }}
      style={[styles.frame, highlighted && styles.highlighted]}>
      <Image source={frame.image} contentFit="cover" style={styles.image} />
    </Pressable>
  </Animated.View>;
}

const webDragStyle = webStyle({ touchAction: 'none', userSelect: 'none' });

export function StoryOrderBoard({ frames, language, highlightedId, disabled, onSubmit, onDragChange }: {
  frames: Frame[]; language: AppLanguage; highlightedId?: string; disabled: boolean;
  onSubmit: (answer: string) => void; onDragChange: (active: boolean) => void;
}) {
  const styles = useCloudStyles(baseStyles);
  const { width } = useWindowDimensions();
  const twoByTwo = width < 600;
  const [slots, setSlots] = useState<(string | null)[]>(() => frames.map(() => null));
  const zones = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const text = copy[language];
  const complete = slots.every(Boolean);

  const drop = (id: string, x: number, y: number) => {
    zones.current.forEach((node, index) => {
      node?.measureInWindow((left, top, width, height) => {
        const zone: Zone = { x: left, y: top, width, height };
        if (x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height) {
          setSlots(previous => arrangeStoryFrame(previous, id, index));
        }
      });
    });
  };

  return <View style={styles.board}>
    {!complete && (
      <>
        <Text style={styles.instruction}>{text.instruction}</Text>
        <View style={[styles.row, styles.sourceRow, twoByTwo && styles.gridRow]}>
          {frames.map((frame, index) => {
            const placed = slots.includes(frame.id);
            return placed ? <View key={frame.id} style={[styles.tile, twoByTwo && styles.tileGrid, styles.sourcePlaceholder]} /> : (
              <DraggableFrame key={frame.id} frame={frame} disabled={disabled} highlighted={frame.id === highlightedId}
                grid={twoByTwo}
                label={text.frame + ' ' + formatNumberDigits(index + 1, language)}
                onDragChange={onDragChange}
                onDrop={(x, y) => drop(frame.id, x, y)}
                onPress={() => setSlots(previous => arrangeStoryFrame(previous, frame.id, previous.indexOf(null)))} />
            );
          })}
        </View>
      </>
    )}
    <Text style={styles.title}>{text.panel}</Text>
    <View style={[styles.row, twoByTwo && styles.gridRow]}>
      {slots.map((id, index) => {
        const frame = frames.find(item => item.id === id);
        const number = formatNumberDigits(index + 1, language);
        return <View key={index} ref={node => { zones.current[index] = node; }} collapsable={false} style={[styles.tile, twoByTwo && styles.tileGrid, styles.slot]}>
          {frame ? <DraggableFrame frame={frame} disabled={disabled} inSlot label={text.remove + ' · ' + text.slot + ' ' + number}
            onDragChange={onDragChange} onDrop={(x, y) => drop(frame.id, x, y)}
            onPress={() => setSlots(previous => previous.map((value, i) => i === index ? null : value))} /> : null}
          <View pointerEvents="none" style={styles.number}><Text style={styles.numberText}>{number}</Text></View>
        </View>;
      })}
    </View>
    <ClayButton title={text.check} tone="orange" disabled={!complete || disabled}
      icon={<CloudIcon name="check" color={cloudColors.navy} size={18} />}
      onPress={() => onSubmit(slots.join(','))} />
  </View>;
}

const baseStyles = StyleSheet.create({
  board: { gap: 10, padding: 12, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1.5, borderColor: '#FFFFFF', ...cloudShadow.card },
  instruction: { color: cloudColors.grey, fontSize: 15, lineHeight: 21, ...cloudFont('semibold'), textAlign: 'center' },
  title: { color: cloudColors.navy, fontSize: 16, ...cloudFont('extrabold'), textAlign: 'center' },
  row: { flexDirection: 'row', gap: 6, alignItems: 'stretch' },
  gridRow: { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  sourceRow: { zIndex: 2 },
  tile: { flex: 1, minWidth: 0, minHeight: 58, aspectRatio: 1.32 },
  tileGrid: { flexBasis: '48.5%', flexGrow: 0, minHeight: 56, aspectRatio: 1.75 },
  tileInSlot: { flex: 1, width: '100%', height: '100%' },
  dragging: { zIndex: 8, elevation: 6 },
  frame: { flex: 1, borderRadius: 18, borderWidth: 3, borderColor: '#FFFFFF', overflow: 'hidden', ...cloudShadow.small },
  highlighted: { borderColor: cloudColors.peach, borderWidth: 3 },
  image: { width: '100%', height: '100%' },
  sourcePlaceholder: { opacity: 0 },
  slot: {
    borderWidth: 2.5,
    borderColor: cloudColors.indigo,
    borderStyle: 'dashed',
    borderRadius: 18,
    backgroundColor: cloudColors.lav,
  },
  number: {
    position: 'absolute',
    left: 3,
    bottom: 3,
    borderRadius: 13,
    minWidth: 26,
    height: 26,
    backgroundColor: cloudColors.navy,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { fontSize: 14, color: '#FFFFFF', ...cloudFont('extrabold') },
});
