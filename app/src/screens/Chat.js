import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { Btn, Card, Icon, Row, Txt } from '../components/ui';
import Nemo from '../components/Nemo';
import MicButton from '../components/MicButton';
import { formatMoney } from '../core/numbers';

export default function Chat({
  state,
  messages,
  sending,
  onSend,
  onOpenHistory,
  onAction,
  quickPrompts,
  error,
}) {
  const [text, setText] = useState('');
  const [toast, setToast] = useState(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const currency = state?.user?.currency || 'INR';
  const money = (n) => formatMoney(n, currency);
  const characterOn = state?.settings?.character_on !== false;

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current && scrollRef.current.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [messages.length, sending]);

  const send = (value) => {
    const body = (value ?? text).trim();
    if (!body || sending) return;
    setText('');
    onSend(body);
  };

  const onVoice = (captured) => {
    setText(captured);
    setToast(null);
    setTimeout(() => inputRef.current && inputRef.current.focus(), 50);
  };

  const showPrompts = messages.length <= 1;

  return (
    <View style={{ flex: 1 }}>
      <Row style={{ paddingHorizontal: S.xl, paddingBottom: S.md, justifyContent: 'space-between' }}>
        <Row>
          <View style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center' }}>
            {characterOn ? (
              <Nemo size={40} state={sending ? 'thinking' : 'idle'} />
            ) : (
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: C.cardHi,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="spark" size={18} color={C.dim} />
              </View>
            )}
          </View>
          <View style={{ marginLeft: S.md }}>
            <Txt variant="h2">Nemo</Txt>
            <Txt variant="tiny" color={sending ? C.coral : C.dim}>
              {sending ? 'thinking…' : 'knows your numbers'}
            </Txt>
          </View>
        </Row>
        <Pressable onPress={onOpenHistory} hitSlop={12}>
          <Icon name="clock" size={20} color={C.dim} />
        </Pressable>
      </Row>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: S.xl, paddingBottom: S.lg }}
        keyboardShouldPersistTaps="handled"
      >
        {messages.length === 0 ? (
          <View style={{ paddingTop: S.xl }}>
            <Card style={{ padding: S.xl, alignItems: 'flex-start' }}>
              <Txt variant="h2" style={{ marginBottom: 6 }}>
                Ask me about your money
              </Txt>
              <Txt variant="small">
                I read the same numbers the dashboard shows, so the answer is always the real one.
              </Txt>
            </Card>
          </View>
        ) : null}

        {messages.map((msg) =>
          msg.role === 'user' ? (
            <View key={msg.id} style={{ alignItems: 'flex-end', marginTop: S.md }}>
              <View
                style={{
                  maxWidth: '82%',
                  backgroundColor: 'rgba(124,227,177,0.14)',
                  borderColor: 'rgba(124,227,177,0.28)',
                  borderWidth: 1,
                  borderRadius: 18,
                  borderBottomRightRadius: 6,
                  paddingHorizontal: S.lg,
                  paddingVertical: S.md,
                }}
              >
                <Text style={{ fontFamily: F.medium, fontSize: 15.5, lineHeight: 22, color: C.text }}>
                  {msg.content}
                </Text>
              </View>
            </View>
          ) : (
            <View key={msg.id} style={{ marginTop: S.md, flexDirection: 'row', alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <View
                  style={{
                    alignSelf: 'flex-start',
                    maxWidth: '88%',
                    backgroundColor: C.card,
                    borderColor: C.lineSoft,
                    borderWidth: 1,
                    borderRadius: 18,
                    borderBottomLeftRadius: 6,
                    paddingHorizontal: S.lg,
                    paddingVertical: S.md,
                  }}
                >
                  <Text style={{ fontFamily: F.medium, fontSize: 15.5, lineHeight: 23, color: C.text }}>
                    {msg.content}
                  </Text>
                </View>
                {msg.tool ? (
                  <Pressable
                    onPress={() => onAction && onAction(msg.tool)}
                    style={{
                      marginTop: S.sm,
                      flexDirection: 'row',
                      alignItems: 'center',
                      alignSelf: 'flex-start',
                      backgroundColor: 'rgba(255,155,106,0.12)',
                      borderColor: 'rgba(255,155,106,0.3)',
                      borderWidth: 1,
                      borderRadius: R.pill,
                      paddingHorizontal: S.md,
                      paddingVertical: 8,
                    }}
                  >
                    <View
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: 8,
                        backgroundColor: C.coral,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 8,
                      }}
                    >
                      <Icon name="check" size={10} color="#3A2016" strokeWidth={3} />
                    </View>
                    <Txt variant="tiny" color={C.coral} style={{ fontFamily: F.bold }}>
                      {msg.tool.human_summary}
                    </Txt>
                    <Icon name="arrow" size={12} color={C.coral} />
                  </Pressable>
                ) : null}
              </View>
            </View>
          )
        )}

        {sending ? (
          <View style={{ marginTop: S.md, flexDirection: 'row', alignItems: 'center' }}>
            <View
              style={{
                backgroundColor: C.card,
                borderColor: C.lineSoft,
                borderWidth: 1,
                borderRadius: 18,
                paddingHorizontal: S.lg,
                paddingVertical: 12,
              }}
            >
              <Txt variant="small" color={C.dim}>
                checking your numbers…
              </Txt>
            </View>
          </View>
        ) : null}

        {error ? (
          <Txt variant="small" color={C.danger} style={{ marginTop: S.md }}>
            {error}
          </Txt>
        ) : null}
      </ScrollView>

      {showPrompts ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: S.xl, paddingBottom: S.md }}
        >
          {(quickPrompts || []).map((p) => (
            <Pressable
              key={p}
              onPress={() => send(p)}
              style={{
                marginRight: S.sm,
                backgroundColor: C.cardHi,
                borderWidth: 1,
                borderColor: C.line,
                borderRadius: R.pill,
                paddingHorizontal: S.md,
                paddingVertical: 9,
              }}
            >
              <Txt variant="small" style={{ fontFamily: F.bold }}>
                {p}
              </Txt>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {toast ? (
        <View style={{ paddingHorizontal: S.xl, paddingBottom: S.sm }}>
          <Txt variant="tiny" color={C.amber}>
            {toast}
          </Txt>
        </View>
      ) : null}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: S.lg,
          paddingTop: S.sm,
          paddingBottom: S.md,
          borderTopWidth: 1,
          borderTopColor: C.lineSoft,
          backgroundColor: C.bg,
        }}
      >
        <MicButton
          size={44}
          compact
          onCapture={onVoice}
          onFailure={(msg) => {
            setToast(msg);
            setTimeout(() => inputRef.current && inputRef.current.focus(), 60);
          }}
        />
        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.line,
            borderRadius: R.pill,
            paddingLeft: S.lg,
            paddingRight: 6,
            height: 48,
            marginLeft: S.sm,
          }}
        >
          <TextInput
            testID="chat-input"
            ref={inputRef}
            value={text}
            onChangeText={setText}
            placeholder="Ask Nemo anything…"
            placeholderTextColor={C.faint}
            onSubmitEditing={() => send()}
            style={{
              flex: 1,
              fontFamily: F.medium,
              fontSize: 15,
              color: C.text,
              paddingVertical: 0,
              outlineStyle: 'none',
            }}
          />
          <Pressable
            testID="send-button"
            onPress={() => send()}
            disabled={!text.trim() || sending}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: text.trim() ? C.accent : C.cardHi,
            }}
          >
            <Icon name="send" size={17} color={text.trim() ? C.accentInk : C.faint} strokeWidth={2} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
