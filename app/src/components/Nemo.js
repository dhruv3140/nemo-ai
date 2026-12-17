import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C } from '../theme';

// Nemo: a small pebble with two eyes. Three states, all animated with the
// built-in Animated API so it behaves the same on web and on device.
export default function Nemo({ size = 120, state = 'idle', tone = 'coral', style }) {
  const bob = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const mouth = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  const w = size;
  const h = size * 0.94;
  const eyeW = size * 0.1;
  const eyeH = size * 0.15;
  const gap = size * 0.19;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);

  useEffect(() => {
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      Animated.sequence([
        Animated.timing(blink, { toValue: 0.08, duration: 90, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 110, useNativeDriver: true }),
        Animated.delay(120),
        Animated.timing(blink, { toValue: 0.08, duration: 90, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 110, useNativeDriver: true }),
      ]).start(() => {
        if (!cancelled) setTimeout(run, 3200 + Math.random() * 1800);
      });
    };
    const t = setTimeout(run, 1500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [blink]);

  useEffect(() => {
    if (state === 'speaking') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(mouth, { toValue: 1, duration: 180, useNativeDriver: false }),
          Animated.timing(mouth, { toValue: 0.2, duration: 220, useNativeDriver: false }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
    Animated.timing(mouth, { toValue: 0, duration: 200, useNativeDriver: false }).start();
    return undefined;
  }, [state, mouth]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 2200, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [glow]);

  const colors =
    tone === 'mint'
      ? ['#9CF3C8', '#3FCB92']
      : tone === 'violet'
      ? ['#C9B6FF', '#8B6BF0']
      : ['#FFC08A', '#FF8A5B'];

  const translateY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.035] });
  const glowScale = glow.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.03] });
  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.11] });
  const mouthH = mouth.interpolate({ inputRange: [0, 1], outputRange: [size * 0.035, size * 0.1] });

  return (
    <View style={[{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }, style]}>
      {size >= 60 ? <Animated.View
        style={{
          position: 'absolute',
          width: w * 1.28,
          height: w * 1.28,
          borderRadius: w,
          backgroundColor: tone === 'mint' ? C.accent : C.coral,
          opacity: glowOpacity,
          transform: [{ scale: glowScale }],
        }}
      /> : null}
      <Animated.View style={{ transform: [{ translateY }] }}>
        <LinearGradient
          colors={colors}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={{
            width: w,
            height: h,
            borderRadius: w * 0.42,
            borderTopLeftRadius: w * 0.5,
            borderTopRightRadius: w * 0.5,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              position: 'absolute',
              top: h * 0.12,
              left: w * 0.16,
              width: w * 0.26,
              height: w * 0.16,
              borderRadius: w * 0.13,
              backgroundColor: 'rgba(255,255,255,0.35)',
              transform: [{ rotate: '-18deg' }],
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: -h * 0.02 }}>
            <Animated.View
              style={{
                width: eyeW,
                height: eyeH,
                borderRadius: eyeW,
                backgroundColor: '#3A2016',
                transform: [{ scaleY: blink }],
                marginRight: gap,
              }}
            />
            <Animated.View
              style={{
                width: eyeW,
                height: eyeH,
                borderRadius: eyeW,
                backgroundColor: '#3A2016',
                transform: [{ scaleY: blink }],
              }}
            />
          </View>
          {state === 'speaking' ? (
            <Animated.View
              style={{
                marginTop: h * 0.07,
                width: size * 0.16,
                height: mouthH,
                borderRadius: size * 0.08,
                backgroundColor: '#3A2016',
                opacity: 0.9,
              }}
            />
          ) : (
            <View
              style={{
                marginTop: h * 0.08,
                width: size * 0.16,
                height: size * 0.035,
                borderRadius: size * 0.04,
                backgroundColor: 'rgba(58,32,22,0.35)',
              }}
            />
          )}
        </LinearGradient>
      </Animated.View>
      {state === 'thinking' ? <ThinkingDots size={size} /> : null}
    </View>
  );
}

function ThinkingDots({ size }) {
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  const c = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const mk = (v, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, { toValue: 1, duration: 320, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 320, useNativeDriver: true }),
          Animated.delay(360 - delay),
        ])
      );
    const loops = [mk(a, 0), mk(b, 140), mk(c, 280)];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [a, b, c]);

  const dot = (v) => ({
    width: size * 0.055,
    height: size * 0.055,
    borderRadius: size * 0.03,
    backgroundColor: C.coral,
    marginHorizontal: size * 0.018,
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.04] }) }],
  });

  return (
    <View style={{ position: 'absolute', top: -size * 0.06, flexDirection: 'row' }}>
      <Animated.View style={dot(a)} />
      <Animated.View style={dot(b)} />
      <Animated.View style={dot(c)} />
    </View>
  );
}
