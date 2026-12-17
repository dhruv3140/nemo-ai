import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  PanResponder,
} from 'react-native';
import Svg, { Circle, Path, G, Rect, Line } from 'react-native-svg';
import { C, S, R, T, F, shadow } from '../theme';

/* ---------- text ---------- */

export function Txt({ variant = 'body', color, style, children, numberOfLines, ...rest }) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[T[variant], color ? { color } : null, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

/* ---------- surfaces ---------- */

export function Card({ style, children, tone = 'card', ...rest }) {
  return (
    <View
      style={[
        {
          backgroundColor: tone === 'hi' ? C.cardHi : C.card,
          borderRadius: R.lg,
          borderWidth: 1,
          borderColor: C.lineSoft,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

export function Row({ style, children, ...rest }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]} {...rest}>
      {children}
    </View>
  );
}

/* ---------- buttons ---------- */

export function Btn({
  label,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  style,
  icon,
  compact,
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const press = (to) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 0 }).start();

  const bg =
    kind === 'primary' ? C.accent : kind === 'ghost' ? 'transparent' : kind === 'soft' ? C.cardHi : C.card;
  const fg = kind === 'primary' ? C.accentInk : kind === 'ghost' ? C.dim : C.text;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPressIn={() => press(0.97)}
        onPressOut={() => press(1)}
        onPress={disabled || loading ? undefined : onPress}
        style={{
          backgroundColor: bg,
          borderRadius: R.pill,
          borderWidth: kind === 'ghost' ? 1 : 0,
          borderColor: C.line,
          paddingVertical: compact ? 10 : 16,
          paddingHorizontal: compact ? 16 : 22,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          opacity: disabled ? 0.45 : 1,
        }}
      >
        {icon ? <View style={{ marginRight: 8 }}>{icon}</View> : null}
        <Text
          style={{
            fontFamily: F.bold,
            fontSize: compact ? 14 : 16,
            color: fg,
            letterSpacing: 0.1,
          }}
        >
          {loading ? 'One moment…' : label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function Chip({ label, onPress, active, style, icon }) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: active ? C.accent : C.cardHi,
          borderColor: active ? C.accent : C.line,
          borderWidth: 1,
          borderRadius: R.pill,
          paddingHorizontal: 14,
          paddingVertical: 9,
        },
        style,
      ]}
    >
      {icon ? <View style={{ marginRight: 6 }}>{icon}</View> : null}
      <Text
        style={{
          fontFamily: F.bold,
          fontSize: 13.5,
          color: active ? C.accentInk : C.text,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------- icons ---------- */

const PATHS = {
  home: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  pie: 'M12 3a9 9 0 1 0 9 9h-9z M12 3v9h9A9 9 0 0 0 12 3z',
  chat: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4z',
  gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3 1a7.7 7.7 0 0 0-2.6-1.5L14 2h-4l-.5 2.6a7.7 7.7 0 0 0-2.6 1.5l-2.3-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-1a7.7 7.7 0 0 0 2.6 1.5L10 22h4l.5-2.6a7.7 7.7 0 0 0 2.6-1.5l2.3 1 2-3.4z',
  plus: 'M12 5v14 M5 12h14',
  arrow: 'M5 12h13 M13 6l6 6-6 6',
  back: 'M19 12H6 M11 6l-6 6 6 6',
  mic: 'M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3z M5.5 11.5a6.5 6.5 0 0 0 13 0 M12 18v3',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  home2: 'M3 11 12 4l9 7 M6 9.5V20h12V9.5',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6',
  bowl: 'M4 11h16a8 8 0 0 1-8 8 8 8 0 0 1-8-8z M8 7c0-1.5 1-2 1-3 M12 7c0-1.5 1-2 1-3 M16 7c0-1.5 1-2 1-3',
  car: 'M5 16v2 M19 16v2 M3 15h18v-4l-2-5H5L3 11z M6.5 11h11',
  bag: 'M5 8h14l1 12H4z M9 8V6a3 3 0 0 1 6 0v2',
  check: 'M4 12.5 9.5 18 20 6',
  spark: 'M12 3v4 M12 17v4 M3 12h4 M17 12h4 M6 6l2.5 2.5 M15.5 15.5 18 18 M18 6l-2.5 2.5 M8.5 15.5 6 18',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3.5 2',
  upload: 'M12 16V4 M7 9l5-5 5 5 M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2',
  google: 'M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5a4.3 4.3 0 0 1-1.9 2.8v2.3h3a9 9 0 0 0 2.9-6.8z',
  send: 'M4 12 20 4l-6 16-3-6z',
  close: 'M6 6l12 12 M18 6 6 18',
  trend: 'M4 16l5-5 4 4 7-8',
};

export function Icon({ name, size = 22, color = C.dim, strokeWidth = 1.8, fill = 'none' }) {
  const d = PATHS[name] || PATHS.target;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={d}
        stroke={color}
        strokeWidth={strokeWidth}
        fill={fill}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/* ---------- progress ring ---------- */

export function Ring({ size = 128, stroke = 12, progress = 0, color = C.accent, track = C.line, children, cap = true }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const [anim] = useState(new Animated.Value(0));
  const [shown, setShown] = useState(clamped);

  useEffect(() => {
    Animated.timing(anim, { toValue: clamped, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    const id = anim.addListener(({ value }) => setShown(value));
    return () => anim.removeListener(id);
  }, [clamped, anim]);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap={cap ? 'round' : 'butt'}
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - shown)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/* ---------- donut ---------- */

function polar(cx, cy, r, angle) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx, cy, r, startAngle, endAngle) {
  const start = polar(cx, cy, r, endAngle);
  const end = polar(cx, cy, r, startAngle);
  const large = endAngle - startAngle <= 180 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${large} 0 ${end.x} ${end.y}`;
}

export function Donut({ size = 180, stroke = 22, data = [], colors = [], gap = 3, children }) {
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const total = data.reduce((a, d) => a + d.amount, 0);
  let angle = 0;
  const [grow] = useState(new Animated.Value(0));
  const [scale, setScale] = useState(0);

  useEffect(() => {
    Animated.timing(grow, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    const id = grow.addListener(({ value }) => setScale(value));
    return () => grow.removeListener(id);
  }, [grow, total]);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={cx} cy={cy} r={r} stroke={C.line} strokeWidth={stroke} fill="none" />
        {total > 0 &&
          data.map((d, i) => {
            const sweep = (d.amount / total) * 360 * scale;
            const start = angle;
            angle += (d.amount / total) * 360;
            if (sweep < 1) return null;
            return (
              <Path
                key={d.id || i}
                d={arcPath(cx, cy, r, start + gap / 2, start + Math.max(sweep - gap / 2, gap / 2 + 0.5))}
                stroke={colors[i % colors.length]}
                strokeWidth={stroke}
                fill="none"
                strokeLinecap="round"
              />
            );
          })}
      </Svg>
      {children}
    </View>
  );
}

/* ---------- slider ---------- */

export function Slider({ value, min = 0, max = 10000, step = 100, onChange, color = C.accent, height = 34, testID }) {
  const [width, setWidth] = useState(0);
  const startValue = useRef(value);
  const pct = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startValue.current = value;
      },
      onPanResponderMove: (evt, gesture) => {
        if (!width) return;
        const next = startValue.current + (gesture.dx / width) * (max - min);
        const snapped = Math.round(next / step) * step;
        onChange(Math.max(min, Math.min(max, snapped)));
      },
    })
  ).current;

  useEffect(() => {
    responder.panHandlers && null;
  }, [responder]);

  return (
    <View
      testID={testID}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height, justifyContent: 'center' }}
      {...responder.panHandlers}
    >
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: 8, backgroundColor: color }} />
      </View>
      <View
        style={{
          position: 'absolute',
          left: Math.max(0, Math.min(width - 22, pct * width - 11)),
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: C.text,
          borderWidth: 4,
          borderColor: color,
        }}
      />
    </View>
  );
}

/* ---------- misc ---------- */

export function ProgressBar({ progress = 0, color = C.accent, track = C.line, height = 8 }) {
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View
        style={{
          width: `${clamped * 100}%`,
          height,
          borderRadius: height / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function Dots({ count = 5, active = 0, style }) {
  return (
    <Row style={[{ justifyContent: 'center' }, style]}>
      {Array.from({ length: count }).map((_, i) => (
        <View
          key={i}
          style={{
            width: i === active ? 22 : 7,
            height: 7,
            borderRadius: 4,
            marginHorizontal: 3,
            backgroundColor: i === active ? C.accent : C.line,
          }}
        />
      ))}
    </Row>
  );
}

export function Divider({ style }) {
  return <View style={[{ height: 1, backgroundColor: C.lineSoft }, style]} />;
}

export function Empty({ icon = 'spark', title, body, action }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: S.xxxl, paddingHorizontal: S.xl }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: C.cardHi,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: S.lg,
        }}
      >
        <Icon name={icon} size={24} color={C.dim} />
      </View>
      <Txt variant="h2" style={{ textAlign: 'center', marginBottom: 6 }}>
        {title}
      </Txt>
      {body ? (
        <Txt variant="small" style={{ textAlign: 'center', maxWidth: 260 }}>
          {body}
        </Txt>
      ) : null}
      {action ? <View style={{ marginTop: S.xl }}>{action}</View> : null}
    </View>
  );
}

export function Skeleton({ width = '100%', height = 16, style, radius = 8 }) {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View
      style={[{ width, height, borderRadius: radius, backgroundColor: C.cardHi, opacity: pulse }, style]}
    />
  );
}
