import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { Card, Divider, Empty, Icon, Row, Txt } from '../components/ui';

export function History({ state, onBack, onOpen }) {
  const conversations = state?.conversations || [];

  return (
    <View style={{ flex: 1 }}>
      <Row style={{ paddingHorizontal: S.xl, paddingBottom: S.lg }}>
        <Pressable onPress={onBack} hitSlop={14} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Icon name="back" size={20} color={C.text} />
          <Txt variant="small" style={{ marginLeft: S.sm, fontFamily: F.bold }}>
            Back
          </Txt>
        </Pressable>
      </Row>
      <ScrollView contentContainerStyle={{ paddingHorizontal: S.xl, paddingBottom: S.xxl }}>
        <Txt variant="h1" style={{ marginBottom: S.sm }}>
          Past chats
        </Txt>
        <Txt variant="small" style={{ marginBottom: S.xl }}>
          Every conversation is saved with the numbers it was answered from.
        </Txt>
        {conversations.length === 0 ? (
          <Empty
            icon="chat"
            title="Nothing here yet"
            body="Your conversations with Nemo will show up here."
          />
        ) : (
          <Card style={{ paddingHorizontal: S.lg, paddingVertical: 4 }}>
            {conversations.map((c, i) => (
              <View key={c.id}>
                <Pressable onPress={() => onOpen(c.id)}>
                  <Row style={{ justifyContent: 'space-between', paddingVertical: S.lg }}>
                    <Row style={{ flex: 1 }}>
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: C.cardHi,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon name="chat" size={16} color={C.dim} />
                      </View>
                      <View style={{ marginLeft: S.md, flex: 1 }}>
                        <Txt variant="body" numberOfLines={1} style={{ fontFamily: F.bold }}>
                          {c.title}
                        </Txt>
                        <Txt variant="tiny" style={{ marginTop: 2 }}>
                          {new Date(c.updatedAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </Txt>
                      </View>
                    </Row>
                    <Icon name="arrow" size={16} color={C.faint} />
                  </Row>
                </Pressable>
                {i < conversations.length - 1 ? <Divider /> : null}
              </View>
            ))}
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

export function Settings({ state, onBack, onToggle, onReset, onSignOut, onOpenStatement }) {
  const s = state?.settings || {};
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: S.xl, paddingBottom: S.xxl }}
    >
      <Txt variant="h1" style={{ marginBottom: S.lg }}>
        Settings
      </Txt>

      <Card style={{ padding: S.lg }}>
        <Row>
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: 'rgba(124,227,177,0.14)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt variant="h2" color={C.accent}>
              {(state?.user?.name || 'N').slice(0, 1).toUpperCase()}
            </Txt>
          </View>
          <View style={{ marginLeft: S.md }}>
            <Txt variant="body" style={{ fontFamily: F.bold }}>
              {state?.user?.name}
            </Txt>
            <Txt variant="tiny">{state?.user?.email}</Txt>
          </View>
        </Row>
      </Card>

      <Txt variant="label" style={{ marginTop: S.xl, marginBottom: S.sm }}>
        Preferences
      </Txt>
      <Card style={{ paddingHorizontal: S.lg, paddingVertical: 4 }}>
        <Toggle
          label="Notifications"
          hint="A nudge when a category runs hot"
          value={s.notifications !== false}
          onChange={(v) => onToggle('notifications', v)}
        />
        <Divider />
        <Toggle
          label="Character"
          hint="Nemo's face in chat and on Home"
          value={s.character_on !== false}
          onChange={(v) => onToggle('character_on', v)}
        />
        <Divider />
        <Toggle
          label="Weekly money letter"
          hint="Sunday note on how the week went"
          value={s.weekly_letter !== false}
          onChange={(v) => onToggle('weekly_letter', v)}
        />
      </Card>

      <Txt variant="label" style={{ marginTop: S.xl, marginBottom: S.sm }}>
        Data
      </Txt>
      <Card style={{ paddingHorizontal: S.lg, paddingVertical: 4 }}>
        <Pressable onPress={onOpenStatement}>
          <Row style={{ justifyContent: 'space-between', paddingVertical: S.lg }}>
            <View style={{ flex: 1 }}>
              <Txt variant="body" style={{ fontFamily: F.bold }}>
                Import a statement
              </Txt>
              <Txt variant="tiny">CSV of date, description, amount</Txt>
            </View>
            <Icon name="upload" size={18} color={C.dim} />
          </Row>
        </Pressable>
        <Divider />
        <Row style={{ justifyContent: 'space-between', paddingVertical: S.lg }}>
          <View style={{ flex: 1 }}>
            <Txt variant="body" style={{ fontFamily: F.bold }}>
              Currency
            </Txt>
            <Txt variant="tiny">Set during onboarding</Txt>
          </View>
          <Txt variant="body" color={C.dim} style={{ fontFamily: F.bold }}>
            {state?.user?.currency || 'INR'}
          </Txt>
        </Row>
        <Divider />
        <Pressable onPress={onReset}>
          <Row style={{ justifyContent: 'space-between', paddingVertical: S.lg }}>
            <View style={{ flex: 1 }}>
              <Txt variant="body" style={{ fontFamily: F.bold }}>
                Reload demo data
              </Txt>
              <Txt variant="tiny">Puts the sample month back</Txt>
            </View>
            <Icon name="clock" size={18} color={C.dim} />
          </Row>
        </Pressable>
      </Card>

      <Pressable
        onPress={onSignOut}
        style={{
          marginTop: S.xl,
          paddingVertical: S.lg,
          borderRadius: R.md,
          borderWidth: 1,
          borderColor: C.line,
          alignItems: 'center',
        }}
      >
        <Txt variant="body" color={C.dim} style={{ fontFamily: F.bold }}>
          Sign out
        </Txt>
      </Pressable>

      <Txt variant="tiny" style={{ textAlign: 'center', marginTop: S.xl }}>
        Nemo · demo build for the Humanity Founders assignment
      </Txt>
    </ScrollView>
  );
}

function Toggle({ label, hint, value, onChange }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: S.lg }}>
      <View style={{ flex: 1, paddingRight: S.md }}>
        <Txt variant="body" style={{ fontFamily: F.bold }}>
          {label}
        </Txt>
        <Txt variant="tiny">{hint}</Txt>
      </View>
      <Pressable
        onPress={() => onChange(!value)}
        style={{
          width: 48,
          height: 28,
          borderRadius: 14,
          padding: 3,
          backgroundColor: value ? C.accent : C.line,
          alignItems: value ? 'flex-end' : 'flex-start',
        }}
      >
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: value ? C.accentInk : C.dim }} />
      </Pressable>
    </Row>
  );
}
