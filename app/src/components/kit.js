import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { C, F, R, S, T } from '../theme';
import { Icon, Row, Txt } from './ui';

/* ---------- text field ---------- */

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  prefix,
  suffix,
  keyboardType = 'default',
  autoFocus,
  style,
  onSubmitEditing,
  error,
  maxLength,
  inputRef,
  editable = true,
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      {label ? (
        <Txt variant="label" style={{ marginBottom: S.sm }}>
          {label}
        </Txt>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: C.card,
          borderRadius: R.md,
          borderWidth: 1,
          borderColor: error ? C.danger : focused ? C.accent : C.line,
          paddingHorizontal: S.lg,
          height: 58,
        }}
      >
        {prefix ? (
          <Text style={{ fontFamily: F.bold, fontSize: 22, color: C.dim, marginRight: 6 }}>{prefix}</Text>
        ) : null}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={C.faint}
          keyboardType={keyboardType}
          autoFocus={autoFocus}
          onSubmitEditing={onSubmitEditing}
          maxLength={maxLength}
          editable={editable}
          style={{
            flex: 1,
            fontFamily: F.bold,
            fontSize: prefix ? 22 : 17,
            color: C.text,
            paddingVertical: 0,
            outlineStyle: 'none',
          }}
        />
        {suffix ? (
          <Text style={{ fontFamily: F.medium, fontSize: 14, color: C.faint, marginLeft: 6 }}>{suffix}</Text>
        ) : null}
      </View>
      {error ? (
        <Txt variant="tiny" color={C.danger} style={{ marginTop: 6 }}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

/* ---------- bottom sheet ---------- */

export function Sheet({ visible, onClose, title, children, height = null }) {
  const [anim] = useState(new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, {
      toValue: visible ? 1 : 0,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [visible, anim]);

  if (!visible) return null;
  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(4,7,11,0.72)' }} onPress={onClose} />
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: C.bgSoft,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          borderTopWidth: 1,
          borderColor: C.line,
          paddingTop: S.md,
          paddingBottom: S.xxxl,
          paddingHorizontal: S.xl,
          maxHeight: height || '85%',
          transform: [
            {
              translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [320, 0] }),
            },
          ],
        }}
      >
        <View
          style={{
            width: 44,
            height: 4,
            borderRadius: 2,
            backgroundColor: C.line,
            alignSelf: 'center',
            marginBottom: S.lg,
          }}
        />
        {title ? (
          <Row style={{ justifyContent: 'space-between', marginBottom: S.lg }}>
            <Txt variant="h2">{title}</Txt>
            <Pressable onPress={onClose} hitSlop={12}>
              <Icon name="close" size={20} color={C.dim} />
            </Pressable>
          </Row>
        ) : null}
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

/* ---------- tab bar ---------- */

const TABS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'budget', label: 'Budget', icon: 'pie' },
  { key: 'chat', label: 'Nemo', icon: 'chat', center: true },
  { key: 'settings', label: 'Settings', icon: 'gear' },
];

export function TabBar({ active, onChange }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        paddingHorizontal: S.lg,
        paddingTop: S.sm,
        paddingBottom: Platform.OS === 'web' ? 10 : 18,
        backgroundColor: 'rgba(8,11,16,0.96)',
        borderTopWidth: 1,
        borderTopColor: C.lineSoft,
      }}
    >
      {TABS.map((tab) => {
        const isActive = active === tab.key;
        if (tab.center) {
          return (
            <Pressable
              key={tab.key}
              onPress={() => onChange(tab.key)}
              style={{ alignItems: 'center', flex: 1, marginTop: -22 }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isActive ? C.coral : C.cardHi,
                  borderWidth: 1,
                  borderColor: isActive ? C.coral : C.line,
                }}
              >
                <Icon name="chat" size={24} color={isActive ? '#3A2016' : C.dim} strokeWidth={2} />
              </View>
              <Text
                style={{
                  marginTop: 4,
                  fontFamily: F.bold,
                  fontSize: 10.5,
                  color: isActive ? C.coral : C.faint,
                  letterSpacing: 0.4,
                }}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        }
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            style={{ alignItems: 'center', flex: 1, paddingVertical: 6 }}
          >
            <Icon name={tab.icon} size={22} color={isActive ? C.text : C.faint} strokeWidth={isActive ? 2.1 : 1.8} />
            <Text
              style={{
                marginTop: 5,
                fontFamily: F.bold,
                fontSize: 10.5,
                color: isActive ? C.text : C.faint,
                letterSpacing: 0.4,
              }}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- misc ---------- */

export function Toast({ message, tone = 'warn' }) {
  const [anim] = useState(new Animated.Value(0));
  useEffect(() => {
    Animated.timing(anim, { toValue: message ? 1 : 0, duration: 200, useNativeDriver: true }).start();
  }, [message, anim]);
  if (!message) return null;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: S.lg,
        right: S.lg,
        top: 8,
        backgroundColor: tone === 'warn' ? '#2A2118' : C.cardHi,
        borderColor: tone === 'warn' ? '#4A3A24' : C.line,
        borderWidth: 1,
        borderRadius: R.md,
        padding: S.md,
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
      }}
    >
      <Txt variant="small" color={C.amber}>
        {message}
      </Txt>
    </Animated.View>
  );
}

export function Header({ title, subtitle, onBack, right }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingHorizontal: S.xl, paddingBottom: S.md }}>
      <Row>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={14} style={{ marginRight: S.md }}>
            <Icon name="back" size={22} color={C.text} />
          </Pressable>
        ) : null}
        <View>
          {title ? <Txt variant="h1">{title}</Txt> : null}
          {subtitle ? (
            <Txt variant="small" style={{ marginTop: 2 }}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
      </Row>
      {right}
    </Row>
  );
}

export function StatRow({ label, value, tone, bold }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 7 }}>
      <Txt variant="small" color={C.dim}>
        {label}
      </Txt>
      <Txt variant={bold ? 'h2' : 'body'} color={tone || C.text} style={{ fontFamily: F.bold }}>
        {value}
      </Txt>
    </Row>
  );
}
