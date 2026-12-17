import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { Btn, Card, Icon, Row, Txt } from '../components/ui';
import Nemo from '../components/Nemo';

export function Splash() {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;
  const mark = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 520, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(mark, { toValue: 1, speed: 6, bounciness: 8, useNativeDriver: true }),
    ]).start();
  }, [fade, rise, mark]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
      <Animated.View style={{ transform: [{ scale: mark }] }}>
        <Nemo size={124} state="idle" />
      </Animated.View>
      <Animated.View style={{ alignItems: 'center', opacity: fade, transform: [{ translateY: rise }] }}>
        <Txt variant="display" style={{ marginTop: S.xl, letterSpacing: 0.4 }}>
          Nemo
        </Txt>
        <Txt variant="bodyDim" style={{ marginTop: 6 }}>
          Your money, explained.
        </Txt>
      </Animated.View>
    </View>
  );
}

export function Welcome({ onStart, onSignIn, onGoogle, loading }) {
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(22)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 480, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 560, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [fade, rise]);

  return (
    <Animated.View
      style={{ flex: 1, paddingHorizontal: S.xxl, opacity: fade, transform: [{ translateY: rise }] }}
    >
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Nemo size={104} state="idle" style={{ marginBottom: S.xl }} />
        <Txt variant="display" style={{ marginBottom: S.md }}>
          Your money,{'\n'}explained.
        </Txt>
        <Txt variant="bodyDim" style={{ maxWidth: 300 }}>
          One clear picture of where it goes each month, and one next step. No spreadsheets, no
          guessing.
        </Txt>
      </View>

      <View style={{ paddingBottom: S.xxl }}>
        <Btn label="Get started" onPress={onStart} loading={loading} />
        <View style={{ height: S.md }} />
        <Btn label="I already have an account" kind="ghost" onPress={onSignIn} />
        <Row style={{ marginVertical: S.lg }}>
          <View style={{ flex: 1, height: 1, backgroundColor: C.lineSoft }} />
          <Txt variant="tiny" style={{ marginHorizontal: S.md }}>
            or
          </Txt>
          <View style={{ flex: 1, height: 1, backgroundColor: C.lineSoft }} />
        </Row>
        <Pressable
          onPress={onGoogle}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            height: 52,
            borderRadius: R.pill,
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.line,
          }}
        >
          <Icon name="google" size={18} color={C.text} />
          <Txt variant="body" style={{ marginLeft: S.sm, fontFamily: F.bold }}>
            Continue with Google
          </Txt>
        </Pressable>
        <Txt variant="tiny" style={{ textAlign: 'center', marginTop: S.lg }}>
          Demo build. No verification email, no card, nothing to cancel.
        </Txt>
      </View>
    </Animated.View>
  );
}

export function SignInSheet({ visible, email, setEmail, onClose, onSubmit, error, loading }) {
  return null;
}
