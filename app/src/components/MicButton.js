import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { C, F, R } from '../theme';
import { Icon } from './ui';
import { startListening, speechSupport, MIC_MESSAGES } from '../speech';

// Idle -> listening -> captured -> filled. Failures always land on "Type it instead".
export default function MicButton({
  onCapture,
  onFailure,
  size = 52,
  label = 'Speak',
  tone = C.coral,
  compact = false,
}) {
  const [state, setState] = useState('idle');
  const [partial, setPartial] = useState('');
  const stopRef = useRef(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(null);

  useEffect(() => {
    if (state !== 'listening') {
      pulse.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [state, pulse]);

  useEffect(() => () => {
    if (stopRef.current) stopRef.current();
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const finishWithError = (code) => {
    setState('failed');
    setPartial('');
    onFailure && onFailure(MIC_MESSAGES[code] || MIC_MESSAGES.error);
    setTimeout(() => setState('idle'), 1600);
  };

  const begin = () => {
    if (state === 'listening') {
      if (stopRef.current) stopRef.current();
      return;
    }
    if (!speechSupport()) {
      finishWithError('unavailable');
      return;
    }
    setState('listening');
    setPartial('');
    stopRef.current = startListening({
      onPartial: (text) => setPartial(text),
      onFinal: (text) => {
        setState('captured');
        setPartial(text);
        // Show the recognised words for one beat, then fill the field.
        timerRef.current = setTimeout(() => {
          onCapture && onCapture(text);
          setState('idle');
          setPartial('');
        }, 900);
      },
      onError: (code) => finishWithError(code),
      onEnd: () => {
        if (state === 'listening') setState('idle');
      },
    });
  };

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });
  const active = state === 'listening';

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {active ? (
          <Animated.View
            style={{
              position: 'absolute',
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: tone,
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            }}
          />
        ) : null}
        <Pressable
          testID="mic-button"
          accessibilityLabel="Speak"
          onPress={begin}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: active ? tone : state === 'failed' ? C.cardHi : 'rgba(255,155,106,0.16)',
            borderWidth: 1,
            borderColor: active ? tone : 'rgba(255,155,106,0.4)',
          }}
        >
          <Icon
            name={state === 'failed' ? 'close' : 'mic'}
            size={size * 0.44}
            color={active ? '#3A2016' : tone}
            strokeWidth={2}
          />
        </Pressable>
      </View>
      {partial ? (
        <View
          style={{
            position: 'absolute',
            bottom: size + 10,
            minWidth: 200,
            maxWidth: 300,
            backgroundColor: C.cardHi,
            borderRadius: R.md,
            borderWidth: 1,
            borderColor: C.line,
            paddingHorizontal: 14,
            paddingVertical: 10,
          }}
        >
          <Text style={{ fontFamily: F.medium, fontSize: 14, color: C.text, lineHeight: 20 }}>
            {partial}
          </Text>
        </View>
      ) : null}
      {!compact && !partial ? (
        <Text
          style={{
            marginTop: 8,
            fontFamily: F.bold,
            fontSize: 12,
            letterSpacing: 0.6,
            color: active ? tone : C.faint,
            textTransform: 'uppercase',
          }}
        >
          {active ? 'Listening' : state === 'captured' ? 'Got it' : label}
        </Text>
      ) : null}
    </View>
  );
}
