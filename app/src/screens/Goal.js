import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { Btn, Card, Divider, Empty, Icon, Ring, Row, Txt } from '../components/ui';
import { Field, Sheet } from '../components/kit';
import { formatMoney } from '../core/numbers';

export default function Goal({ state, onBack, onContribute, busy }) {
  const [sheet, setSheet] = useState(false);
  const [amount, setAmount] = useState('');
  const currency = state?.user?.currency || 'INR';
  const money = (n) => formatMoney(n, currency);
  const goal = state?.goal;

  if (!goal) {
    return (
      <View style={{ flex: 1 }}>
        <HeaderRow onBack={onBack} />
        <Empty
          icon="target"
          title="No goal yet"
          body="Ask Nemo to set one, or add it from onboarding."
          action={
            <Btn
              label="Set a goal"
              compact
              onPress={() => onContribute && onContribute('set')}
            />
          }
        />
      </View>
    );
  }

  const monthlyNeeded = Math.max(1, Math.ceil(goal.left / 6 / 100) * 100);
  const contributions = goal.contributions || [];

  const submit = async () => {
    const value = Number(String(amount).replace(/[^\d.]/g, ''));
    if (!value) return;
    await onContribute(value);
    setAmount('');
    setSheet(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <HeaderRow onBack={onBack} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: S.xl, paddingBottom: S.xxl }}
      >
        <View style={{ alignItems: 'center', marginTop: S.lg }}>
          <Ring size={196} stroke={16} progress={goal.progress} color={C.coral}>
            <View style={{ alignItems: 'center' }}>
              <Txt variant="number" style={{ fontSize: 34 }}>
                {Math.round(goal.progress * 100)}%
              </Txt>
              <Txt variant="tiny">of the way there</Txt>
            </View>
          </Ring>
          <Txt variant="h1" style={{ marginTop: S.lg }}>
            {goal.name}
          </Txt>
          <Txt variant="bodyDim" style={{ marginTop: 4 }}>
            {money(goal.currentAmount)} of {money(goal.targetAmount)}
          </Txt>
        </View>

        <Card style={{ padding: S.lg, marginTop: S.xl }}>
          <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
            <Txt variant="small" color={C.dim}>
              Still to save
            </Txt>
            <Txt variant="body" style={{ fontFamily: F.bold }}>
              {money(goal.left)}
            </Txt>
          </Row>
          <Divider style={{ marginVertical: S.sm }} />
          <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
            <Txt variant="small" color={C.dim}>
              Target date
            </Txt>
            <Txt variant="body" style={{ fontFamily: F.bold }}>
              {goal.targetDate
                ? new Date(goal.targetDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
                : 'Not set'}
            </Txt>
          </Row>
          <Divider style={{ marginVertical: S.sm }} />
          <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
            <Txt variant="small" color={C.dim}>
              To finish in 6 months
            </Txt>
            <Txt variant="body" style={{ fontFamily: F.bold }} color={C.accent}>
              {money(monthlyNeeded)} / month
            </Txt>
          </Row>
        </Card>

        <Btn label="Add to goal" onPress={() => setSheet(true)} style={{ marginTop: S.lg }} />

        <Txt variant="h2" style={{ marginTop: S.xxl, marginBottom: S.md }}>
          Contributions
        </Txt>
        {contributions.length === 0 ? (
          <Card style={{ padding: S.lg }}>
            <Txt variant="small">No contributions yet this month.</Txt>
          </Card>
        ) : (
          <Card style={{ paddingHorizontal: S.lg, paddingVertical: 4 }}>
            {contributions.map((c, i) => (
              <View key={c.id}>
                <Row style={{ justifyContent: 'space-between', paddingVertical: S.md }}>
                  <Row>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 15,
                        backgroundColor: 'rgba(255,155,106,0.14)',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon name="trend" size={14} color={C.coral} />
                    </View>
                    <View style={{ marginLeft: S.md }}>
                      <Txt variant="body" style={{ fontFamily: F.bold }}>
                        {c.note || 'Top-up'}
                      </Txt>
                      <Txt variant="tiny">
                        {new Date(c.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </Txt>
                    </View>
                  </Row>
                  <Txt variant="body" color={C.coral} style={{ fontFamily: F.bold }}>
                    +{money(c.amount)}
                  </Txt>
                </Row>
                {i < contributions.length - 1 ? <Divider /> : null}
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      <Sheet visible={sheet} onClose={() => setSheet(false)} title="Add to goal">
        <Txt variant="small" style={{ marginBottom: S.lg }}>
          Money you move here is counted as saved, not spent.
        </Txt>
        <Field
          label="Amount"
          value={amount}
          onChangeText={(t) => setAmount(t.replace(/[^\d]/g, ''))}
          placeholder="5,000"
          prefix={currency === 'INR' ? '₹' : '$'}
          keyboardType="numeric"
          autoFocus
        />
        <Row style={{ flexWrap: 'wrap', marginTop: S.md }}>
          {[1000, 2500, 5000, 10000].map((v) => (
            <Pressable
              key={v}
              onPress={() => setAmount(String(v))}
              style={{
                marginRight: S.sm,
                marginBottom: S.sm,
                paddingHorizontal: S.md,
                paddingVertical: 8,
                borderRadius: R.pill,
                borderWidth: 1,
                borderColor: C.line,
                backgroundColor: C.card,
              }}
            >
              <Txt variant="small" style={{ fontFamily: F.bold }}>
                {money(v)}
              </Txt>
            </Pressable>
          ))}
        </Row>
        <Btn
          label={amount ? `Add ${money(Number(amount) || 0)}` : 'Add to goal'}
          onPress={submit}
          loading={busy}
          disabled={!amount}
          style={{ marginTop: S.lg }}
        />
      </Sheet>
    </View>
  );
}

function HeaderRow({ onBack }) {
  return (
    <Row style={{ paddingHorizontal: S.xl, paddingBottom: S.sm }}>
      <Pressable onPress={onBack} hitSlop={14} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Icon name="back" size={20} color={C.text} />
        <Txt variant="small" style={{ marginLeft: S.sm, fontFamily: F.bold }}>
          Back
        </Txt>
      </Pressable>
    </Row>
  );
}
