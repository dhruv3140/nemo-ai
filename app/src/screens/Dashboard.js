import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, View } from 'react-native';
import { C, F, R, S, SERIES } from '../theme';
import { Btn, Card, Divider, Donut, Empty, Icon, ProgressBar, Ring, Row, Skeleton, Txt } from '../components/ui';
import Nemo from '../components/Nemo';
import { formatMoney, formatMonthYear } from '../core/numbers';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function shortDate(iso) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const y = new Date(today);
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function Dashboard({ state, loading, error, onRetry, onOpenGoal, onOpenBudget, onChat }) {
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    rise.setValue(0);
    Animated.timing(rise, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [rise, state?.month?.spent]);

  if (loading && !state) return <DashboardSkeleton />;

  if (error && !state) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Empty
          icon="close"
          title="I can't reach your numbers"
          body="The connection dropped. Your data is safe, try again."
          action={<Btn label="Try again" onPress={onRetry} compact />}
        />
      </View>
    );
  }

  if (!state) return null;

  const currency = state.user.currency || 'INR';
  const money = (n) => formatMoney(n, currency);
  const m = state.month;
  const goal = state.goal;
  const spentShare = m.income > 0 ? Math.min(1, m.spent / m.income) : 0;
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });

  return (
    <Animated.View style={{ flex: 1, opacity: rise, transform: [{ translateY }] }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: S.xl, paddingBottom: S.xxl }}
      >
        <Row style={{ justifyContent: 'space-between', marginBottom: S.lg }}>
          <View>
            <Txt variant="small" color={C.dim}>
              {greeting()},
            </Txt>
            <Txt variant="h1">{state.user.name}</Txt>
          </View>
          <Pressable
            onPress={() => onChat && onChat()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: C.cardHi,
              borderWidth: 1,
              borderColor: C.line,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Txt variant="h2" color={C.accent}>
              {state.user.name.slice(0, 1).toUpperCase()}
            </Txt>
          </Pressable>
        </Row>

        {/* hero */}
        <Card style={{ padding: S.xl, overflow: 'hidden' }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt variant="label">Safe to spend</Txt>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: R.pill,
                backgroundColor: 'rgba(124,227,177,0.1)',
              }}
            >
              <Txt variant="tiny" color={C.accent}>
                {m.daysLeft} days left
              </Txt>
            </View>
          </Row>
          <Txt variant="number" style={{ marginTop: S.sm }}>
            {money(m.safeToSpend)}
          </Txt>
          <Txt variant="small" style={{ marginTop: 2 }}>
            after rent, bills and {money(m.goalSaved)} set aside for savings
          </Txt>

          <View style={{ marginTop: S.lg }}>
            <ProgressBar progress={spentShare} color={C.accent} track={C.line} height={6} />
            <Row style={{ justifyContent: 'space-between', marginTop: S.md }}>
              <MiniStat label="In" value={money(m.income)} />
              <MiniStat label="Out" value={money(m.spent)} />
              <MiniStat label="Saved" value={money(m.goalSaved)} tone={C.coral} />
            </Row>
          </View>
        </Card>

        {/* where it went */}
        <Card style={{ padding: S.xl, marginTop: S.md }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
            <Txt variant="h2">Where it went</Txt>
            <Txt variant="tiny">{formatMonthYear(new Date())}</Txt>
          </Row>
          {m.spent > 0 ? (
            <>
              <Row style={{ marginTop: S.sm }}>
                <Donut
                  size={148}
                  stroke={20}
                  data={m.donut}
                  colors={SERIES}
                  style={{ marginRight: S.lg }}
                >
                  <View style={{ alignItems: 'center' }}>
                    <Txt variant="tiny">spent</Txt>
                    <Txt variant="h2" style={{ marginTop: 2 }}>
                      {money(m.spent)}
                    </Txt>
                  </View>
                </Donut>
                <View style={{ flex: 1, marginLeft: S.lg }}>
                  {m.donut.slice(0, 4).map((d, i) => (
                    <Row key={d.id} style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
                      <Row>
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: SERIES[i % SERIES.length],
                            marginRight: 8,
                          }}
                        />
                        <Txt variant="small" numberOfLines={1}>
                          {d.name}
                        </Txt>
                      </Row>
                      <Txt variant="small" color={C.text} style={{ fontFamily: F.bold }}>
                        {money(d.amount)}
                      </Txt>
                    </Row>
                  ))}
                  {m.donut.length > 4 ? (
                    <Txt variant="tiny" style={{ marginTop: 4 }}>
                      +{m.donut.length - 4} more
                    </Txt>
                  ) : null}
                </View>
              </Row>
              <Pressable onPress={onOpenBudget} style={{ marginTop: S.md }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt variant="small" color={C.accent} style={{ fontFamily: F.bold }}>
                    Adjust the plan
                  </Txt>
                  <Icon name="arrow" size={16} color={C.accent} />
                </Row>
              </Pressable>
            </>
          ) : (
            <Empty
              icon="pie"
              title="Nothing spent yet"
              body="Log a spend or import a statement and this fills in."
              action={<Btn label="Log a spend" kind="soft" compact onPress={() => onChat && onChat()} />}
            />
          )}
        </Card>

        {/* goal */}
        {goal ? (
          <Pressable onPress={onOpenGoal}>
            <Card style={{ padding: S.lg, marginTop: S.md }}>
              <Row>
                <Ring size={64} stroke={7} progress={goal.progress} color={C.coral}>
                  <Txt variant="tiny" color={C.text} style={{ fontFamily: F.bold }}>
                    {Math.round(goal.progress * 100)}%
                  </Txt>
                </Ring>
                <View style={{ flex: 1, marginLeft: S.lg }}>
                  <Txt variant="label">Goal</Txt>
                  <Txt variant="h2" style={{ marginTop: 2 }}>
                    {goal.name}
                  </Txt>
                  <Txt variant="tiny" style={{ marginTop: 2 }}>
                    {money(goal.currentAmount)} of {money(goal.targetAmount)}
                  </Txt>
                </View>
                <Icon name="arrow" size={18} color={C.faint} />
              </Row>
            </Card>
          </Pressable>
        ) : null}

        {/* nemo says */}
        <Card
          tone="hi"
          style={{ padding: S.lg, marginTop: S.md, borderColor: 'rgba(255,155,106,0.25)' }}
        >
          <Row style={{ alignItems: 'flex-start' }}>
            <Nemo size={52} state="idle" />
            <View style={{ flex: 1, marginLeft: S.md }}>
              <Txt variant="label" color={C.coral}>
                Nemo says
              </Txt>
              <Txt variant="body" style={{ marginTop: 4 }}>
                {state.insight.text}
              </Txt>
              <Pressable
                onPress={() => (state.insight.action.type === 'goal' ? onOpenGoal() : onOpenBudget())}
                style={{
                  marginTop: S.md,
                  alignSelf: 'flex-start',
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(255,155,106,0.16)',
                  paddingHorizontal: S.md,
                  paddingVertical: 8,
                  borderRadius: R.pill,
                }}
              >
                <Txt variant="small" color={C.coral} style={{ fontFamily: F.bold }}>
                  {state.insight.action.label}
                </Txt>
                <Icon name="arrow" size={14} color={C.coral} />
              </Pressable>
            </View>
          </Row>
        </Card>

        {/* recent */}
        <Row style={{ justifyContent: 'space-between', marginTop: S.xxl, marginBottom: S.sm }}>
          <Txt variant="h2">Recent</Txt>
          <Txt variant="tiny">this month</Txt>
        </Row>
        <Card style={{ paddingHorizontal: S.lg, paddingVertical: 4 }}>
          {state.recent.length === 0 ? (
            <Txt variant="small" style={{ paddingVertical: S.lg, textAlign: 'center' }}>
              No transactions yet.
            </Txt>
          ) : (
            state.recent.slice(0, 6).map((t, i) => (
              <View key={t.id}>
                <Row style={{ justifyContent: 'space-between', paddingVertical: S.md }}>
                  <Row style={{ flex: 1 }}>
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
                      <Icon name={t.icon} size={17} color={t.kind === 'goal' ? C.coral : C.dim} />
                    </View>
                    <View style={{ marginLeft: S.md, flex: 1 }}>
                      <Txt variant="body" numberOfLines={1} style={{ fontFamily: F.bold }}>
                        {t.note}
                      </Txt>
                      <Txt variant="tiny">
                        {t.category} · {shortDate(t.at)}
                      </Txt>
                    </View>
                  </Row>
                  <Txt variant="body" style={{ fontFamily: F.bold }} color={t.kind === 'goal' ? C.coral : C.text}>
                    {t.kind === 'goal' ? '+' : '−'}
                    {money(t.amount)}
                  </Txt>
                </Row>
                {i < Math.min(state.recent.length, 6) - 1 ? <Divider /> : null}
              </View>
            ))
          )}
        </Card>

        <Pressable onPress={() => onChat && onChat()} style={{ marginTop: S.lg }}>
          <Row style={{ justifyContent: 'center' }}>
            <Txt variant="small" color={C.accent} style={{ fontFamily: F.bold }}>
              Ask Nemo about any of this
            </Txt>
            <Icon name="arrow" size={14} color={C.accent} />
          </Row>
        </Pressable>
      </ScrollView>
    </Animated.View>
  );
}

function MiniStat({ label, value, tone }) {
  return (
    <View>
      <Txt variant="tiny">{label}</Txt>
      <Txt variant="body" style={{ fontFamily: F.bold, marginTop: 2 }} color={tone || C.text}>
        {value}
      </Txt>
    </View>
  );
}

function DashboardSkeleton() {
  return (
    <View style={{ paddingHorizontal: S.xl }}>
      <Skeleton width={120} height={14} style={{ marginTop: S.lg }} />
      <Skeleton width={180} height={28} style={{ marginTop: S.sm }} />
      <Skeleton height={160} style={{ marginTop: S.lg, borderRadius: R.lg }} />
      <Skeleton height={190} style={{ marginTop: S.md, borderRadius: R.lg }} />
      <Skeleton height={84} style={{ marginTop: S.md, borderRadius: R.lg }} />
    </View>
  );
}
