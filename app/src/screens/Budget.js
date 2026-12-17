import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { Btn, Card, Divider, Empty, Icon, Row, Slider, Txt } from '../components/ui';
import { formatMoney } from '../core/numbers';

export default function Budget({ state, onSetBudget, onChat, busy }) {
  const [plans, setPlans] = useState({});
  const [pending, setPending] = useState(null);
  const commitTimer = useRef(null);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (!state) return;
    const next = {};
    for (const c of state.month.categories) next[c.id] = c.planned;
    setPlans(next);
  }, [state?.month?.categories?.map((c) => `${c.id}:${c.planned}`).join('|')]);

  useEffect(() => () => commitTimer.current && clearTimeout(commitTimer.current), []);

  const currency = state?.user?.currency || 'INR';
  const money = (n) => formatMoney(n, currency);

  if (!state) return null;
  const m = state.month;

  const change = (cat, value) => {
    setPlans((prev) => ({ ...prev, [cat.id]: value }));
    if (commitTimer.current) clearTimeout(commitTimer.current);
    commitTimer.current = setTimeout(async () => {
      setPending(cat.id);
      await onSetBudget(cat.id, value);
      setPending(null);
      setFlash(true);
      setTimeout(() => setFlash(false), 500);
    }, 220);
  };

  const plannedTotal = m.categories.reduce((a, c) => a + (plans[c.id] ?? c.planned), 0);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: S.xl, paddingBottom: S.xxl }}
    >
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: S.lg }}>
        <View>
          <Txt variant="h1">Budget</Txt>
          <Txt variant="small" style={{ marginTop: 2 }}>
            Drag a slider. The plan moves, nothing else does.
          </Txt>
        </View>
      </Row>

      <Card
        style={{
          padding: S.xl,
          borderColor: flash ? 'rgba(124,227,177,0.45)' : C.lineSoft,
        }}
      >
        <Txt variant="label">Safe to spend</Txt>
        <Txt variant="number" style={{ marginTop: S.sm }} color={flash ? C.accent : C.text}>
          {money(m.safeToSpend)}
        </Txt>
        <Row style={{ justifyContent: 'space-between', marginTop: S.sm }}>
          <Txt variant="tiny">
            planned {money(plannedTotal)} · spent {money(m.spent)} · in {money(m.income)}
          </Txt>
          {pending ? <Txt variant="tiny" color={C.accent}>updating…</Txt> : null}
        </Row>
      </Card>

      <Row style={{ justifyContent: 'space-between', marginTop: S.xxl, marginBottom: S.sm }}>
        <Txt variant="h2">Categories</Txt>
        <Txt variant="tiny">{m.categories.length} plans</Txt>
      </Row>

      {m.categories.length === 0 ? (
        <Empty
          icon="pie"
          title="No categories yet"
          body="Finish onboarding and your plan shows up here."
        />
      ) : (
        m.categories.map((cat, i) => {
          const planned = plans[cat.id] ?? cat.planned;
          const over = cat.spent > planned && planned > 0;
          const max = Math.max(2000, Math.round((Math.max(planned, cat.spent) * 2) / 500) * 500);
          return (
            <Card key={cat.id} style={{ padding: S.lg, marginBottom: S.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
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
                    <Icon name={cat.icon} size={16} color={C.dim} />
                  </View>
                  <View style={{ marginLeft: S.md, flex: 1 }}>
                    <Row>
                      <Txt variant="body" style={{ fontFamily: F.bold }}>
                        {cat.name}
                      </Txt>
                      {over ? (
                        <View
                          style={{
                            marginLeft: S.sm,
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: R.pill,
                            backgroundColor: 'rgba(255,207,107,0.14)',
                          }}
                        >
                          <Txt variant="tiny" color={C.amber}>
                            {money(cat.spent - planned)} over
                          </Txt>
                        </View>
                      ) : null}
                    </Row>
                    <Txt variant="tiny" style={{ marginTop: 2 }}>
                      {money(cat.spent)} spent of {money(planned)}
                    </Txt>
                  </View>
                </Row>
                <Txt variant="body" style={{ fontFamily: F.bold }} color={over ? C.amber : C.text}>
                  {money(planned)}
                </Txt>
              </Row>
              <View style={{ marginTop: S.md }}>
                <Slider
                  testID={`budget-slider-${cat.id}`}
                  value={planned}
                  min={0}
                  max={max}
                  step={100}
                  color={over ? C.amber : C.accent}
                  onChange={(v) => change(cat, v)}
                />
              </View>
              <Row style={{ justifyContent: 'space-between', marginTop: 2 }}>
                <Txt variant="tiny">plan</Txt>
                <Txt variant="tiny" color={cat.left >= 0 ? C.dim : C.amber}>
                  {cat.left >= 0 ? `${money(Math.max(0, planned - cat.spent))} left` : `${money(cat.spent - planned)} over`}
                </Txt>
              </Row>
            </Card>
          );
        })
      )}

      <Card style={{ padding: S.lg, marginTop: S.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="small" color={C.dim}>
            Planned
          </Txt>
          <Txt variant="body" style={{ fontFamily: F.bold }}>
            {money(plannedTotal)}
          </Txt>
        </Row>
        <Divider style={{ marginVertical: S.sm }} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt variant="small" color={C.dim}>
            Unallocated
          </Txt>
          <Txt variant="body" style={{ fontFamily: F.bold }} color={C.accent}>
            {money(Math.max(0, m.income - plannedTotal - m.goalSaved))}
          </Txt>
        </Row>
        <Txt variant="tiny" style={{ marginTop: S.md }}>
          Safe to spend already counts what is left in every plan, so moving a slider here changes it
          on Home too.
        </Txt>
      </Card>

      <Pressable onPress={onChat} style={{ marginTop: S.lg }}>
        <Row style={{ justifyContent: 'center' }}>
          <Txt variant="small" color={C.accent} style={{ fontFamily: F.bold }}>
            Ask Nemo to set one for you
          </Txt>
          <Icon name="arrow" size={14} color={C.accent} />
        </Row>
      </Pressable>
    </ScrollView>
  );
}
