import React, { useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, Text, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { Btn, Card, Chip, Divider, Dots, Icon, Row, Slider, Txt } from '../components/ui';
import { Field } from '../components/kit';
import MicButton from '../components/MicButton';
import Nemo from '../components/Nemo';
import { formatMoney } from '../core/numbers';
import { parseIncome, parseExpenses, parseGoal } from '../core/voice';

const CURRENCIES = [
  { code: 'INR', label: '₹ Rupee' },
  { code: 'USD', label: '$ Dollar' },
  { code: 'EUR', label: '€ Euro' },
];

const FIXED_SUGGESTIONS = [
  { name: 'Rent', amount: 4500, icon: 'home' },
  { name: 'Bills & EMI', amount: 3000, icon: 'receipt' },
];

const VARIABLE_SUGGESTIONS = [
  { name: 'Food', amount: 7000, icon: 'bowl' },
  { name: 'Transport', amount: 3000, icon: 'car' },
  { name: 'Shopping', amount: 4000, icon: 'bag' },
];

const GOAL_PRESETS = ['Emergency fund', 'New laptop', 'Trip', 'Course'];

const ICONS = { Rent: 'home', 'Bills & EMI': 'receipt', Food: 'bowl', Transport: 'car', Shopping: 'bag', Other: 'spark' };

function monthsFromNow(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function toNumber(value) {
  const digits = String(value || '').replace(/[^\d.]/g, '');
  const n = parseFloat(digits);
  return isFinite(n) ? n : 0;
}

export default function Onboarding({ initial, onComplete, onSkip, onUploadStatement, busy }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initial?.name && initial.name !== 'Dhruv' ? initial.name : '');
  const [currency, setCurrency] = useState('INR');
  const [income, setIncome] = useState('');
  const [items, setItems] = useState([]);
  const [savings, setSavings] = useState('');
  const [goalName, setGoalName] = useState('Emergency fund');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState(monthsFromNow(12));
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);
  const scrollRef = useRef(null);

  const fade = useRef(new Animated.Value(1)).current;
  const money = (n) => formatMoney(n, currency);

  const addItem = (name, amount, kind, icon) => {
    setItems((prev) => {
      if (prev.some((p) => p.name.toLowerCase() === name.toLowerCase())) return prev;
      return [...prev, { name, amount: String(amount), kind, icon: icon || ICONS[name] || 'spark' }];
    });
  };

  const removeItem = (name) => setItems((prev) => prev.filter((p) => p.name !== name));

  const setItemAmount = (name, value) =>
    setItems((prev) => prev.map((p) => (p.name === name ? { ...p, amount: value } : p)));

  const renameItem = (oldName, nextName) =>
    setItems((prev) => prev.map((p) => (p.name === oldName ? { ...p, name: nextName } : p)));

  const fixed = items.filter((i) => i.kind === 'fixed');
  const variable = items.filter((i) => i.kind === 'variable');
  const fixedTotal = fixed.reduce((a, i) => a + toNumber(i.amount), 0);
  const variableTotal = variable.reduce((a, i) => a + toNumber(i.amount), 0);
  const plannedTotal = fixedTotal + variableTotal;
  const incomeNumber = toNumber(income);

  const animate = () => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.ease), useNativeDriver: true }).start();
    if (scrollRef.current) scrollRef.current.scrollTo({ y: 0, animated: false });
  };

  const go = (next) => {
    setError(null);
    setStep(next);
    animate();
  };

  const next = () => {
    if (step === 0) {
      if (!name.trim()) {
        setError('A name makes the app feel yours. Any name works.');
        return;
      }
    }
    if (step === 1 && incomeNumber <= 0) {
      setError('Add your monthly take-home to build a real picture.');
      return;
    }
    if (step === 2 && plannedTotal <= 0) {
      setError('Pick at least one expense so the plan has something to work with.');
      return;
    }
    if (step === 3) {
      if (toNumber(goalTarget) <= 0) {
        setError('Give the goal a target amount. You can change it later.');
        return;
      }
    }
    if (step === 4) {
      onComplete({
        name: name.trim(),
        currency,
        monthlyIncome: incomeNumber,
        paydayDay: 1,
        fixed: fixed.map((f) => ({ name: f.name, amount: toNumber(f.amount), icon: f.icon })),
        variable: variable.map((f) => ({ name: f.name, amount: toNumber(f.amount), icon: f.icon })),
        savingsBalance: toNumber(savings),
        monthlyGoalSaving: Math.min(Math.max(0, incomeNumber - plannedTotal), Math.round(toNumber(goalTarget) / 12)),
        goal: { name: goalName, targetAmount: toNumber(goalTarget), targetDate: goalDate },
      });
      return;
    }
    go(step + 1);
  };

  const back = () => {
    if (step === 0) return;
    go(step - 1);
  };

  const onVoiceIncome = (text) => {
    const value = parseIncome(text);
    if (!value) {
      setToast('I heard you but not a number. Type it instead.');
      return;
    }
    setIncome(String(value));
    setToast(null);
  };

  const onVoiceExpenses = (text) => {
    const result = parseExpenses(text);
    if (!result.items || !result.items.length) {
      setToast('Name a category with an amount, like "food seven thousand".');
      return;
    }
    setItems((prev) => {
      let next = [...prev];
      for (const item of result.items) {
        const kind = FIXED_SUGGESTIONS.some((f) => f.name === item.name) ? 'fixed' : 'variable';
        const existing = next.find((p) => p.name === item.name);
        if (existing) next = next.map((p) => (p.name === item.name ? { ...p, amount: String(item.amount) } : p));
        else next.push({ name: item.name, amount: String(item.amount), kind, icon: ICONS[item.name] || 'spark' });
      }
      return next;
    });
    setToast(null);
  };

  const onVoiceGoal = (text) => {
    const result = parseGoal(text);
    if (result.target) setGoalTarget(String(result.target));
    if (result.name) setGoalName(result.name);
    if (result.date) setGoalDate(result.date);
    if (!result.target) setToast('Tell me the amount, like "one lakh by June".');
    else setToast(null);
  };

  const totalLabel = useMemo(() => {
    if (!incomeNumber) return '';
    const share = Math.round((plannedTotal / incomeNumber) * 100);
    return `${money(plannedTotal)} planned, ${share}% of what comes in`;
  }, [incomeNumber, plannedTotal, currency]);

  return (
    <View style={{ flex: 1 }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: S.xl, paddingBottom: S.sm }}>
        <Pressable onPress={back} hitSlop={14} style={{ width: 34 }}>
          {step > 0 ? <Icon name="back" size={22} color={C.text} /> : null}
        </Pressable>
        <Dots count={5} active={step} />
        <Pressable onPress={onSkip} hitSlop={14} style={{ width: 34, alignItems: 'flex-end' }}>
          {step === 0 ? (
            <Text style={{ fontFamily: F.bold, fontSize: 13, color: C.faint }}>Skip</Text>
          ) : null}
        </Pressable>
      </Row>

      <Animated.View style={{ flex: 1, opacity: fade }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingHorizontal: S.xl, paddingTop: S.lg, paddingBottom: S.xxl }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {step === 0 ? (
            <View>
              <Txt variant="h1">First, who am I{'\n'}talking to?</Txt>
              <Txt variant="bodyDim" style={{ marginTop: S.sm, marginBottom: S.xxl }}>
                Your name and your currency. That's all I need to start.
              </Txt>
              <Field label="Your name" value={name} onChangeText={setName} placeholder="Dhruv" autoFocus />
              <View style={{ height: S.xl }} />
              <Txt variant="label" style={{ marginBottom: S.sm }}>
                Currency
              </Txt>
              <Row style={{ flexWrap: 'wrap' }}>
                {CURRENCIES.map((c) => (
                  <Chip
                    key={c.code}
                    label={c.label}
                    active={currency === c.code}
                    onPress={() => setCurrency(c.code)}
                    style={{ marginRight: S.sm, marginBottom: S.sm }}
                  />
                ))}
              </Row>
              <View style={{ alignItems: 'center', marginTop: S.huge }}>
                <Nemo size={72} state="idle" tone="mint" />
                <Txt variant="tiny" style={{ marginTop: S.md, textAlign: 'center' }}>
                  Two minutes here and the rest is automatic.
                </Txt>
              </View>
            </View>
          ) : null}

          {step === 1 ? (
            <View>
              <Txt variant="h1">What lands in your{'\n'}account each month?</Txt>
              <Txt variant="bodyDim" style={{ marginTop: S.sm, marginBottom: S.xxl }}>
                Take-home, after tax. Everything else is measured against this number.
              </Txt>
              <Field
                label="Monthly take-home"
                value={income ? formatMoney(toNumber(income), currency, false) : ''}
                onChangeText={(t) => setIncome(String(toNumber(t)))}
                placeholder="60,000"
                prefix={currency === 'INR' ? '₹' : currency === 'USD' ? '$' : '€'}
                keyboardType="numeric"
                autoFocus
              />
              <View style={{ height: S.xl }} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {[40000, 60000, 80000, 120000].map((v) => (
                  <Chip
                    key={v}
                    label={formatMoney(v, currency)}
                    onPress={() => setIncome(String(v))}
                    style={{ marginRight: S.sm, marginBottom: S.sm }}
                  />
                ))}
              </View>
              <View style={{ marginTop: S.lg }}>
                <Txt variant="tiny" style={{ marginBottom: 6 }}>
                  Drag to set it
                </Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Slider
                      value={incomeNumber}
                      min={10000}
                      max={250000}
                      step={1000}
                      onChange={(v) => setIncome(String(v))}
                    />
                  </View>
                  <View style={{ width: 20 }} />
                  <MicButton onCapture={onVoiceIncome} onFailure={setToast} label="Say it" size={48} />
                </View>
              </View>
            </View>
          ) : null}

          {step === 2 ? (
            <View>
              <Txt variant="h1">What goes out{'\n'}each month?</Txt>
              <Txt variant="bodyDim" style={{ marginTop: S.sm, marginBottom: S.xl }}>
                Tap what you pay for. Fixed first, then the ones that move around.
              </Txt>

              <SectionLabel>Fixed</SectionLabel>
              <Row style={{ flexWrap: 'wrap', marginBottom: S.md }}>
                {FIXED_SUGGESTIONS.filter((s) => !items.some((i) => i.name === s.name)).map((s) => (
                  <Chip
                    key={s.name}
                    label={`${s.name} · ${formatMoney(s.amount, currency)}`}
                    onPress={() => addItem(s.name, s.amount, 'fixed', s.icon)}
                    style={{ marginRight: S.sm, marginBottom: S.sm }}
                  />
                ))}
              </Row>
              {fixed.map((item) => (
                <ItemRow
                  key={item.name}
                  item={item}
                  currency={currency}
                  onChangeAmount={(v) => setItemAmount(item.name, v)}
                  onRemove={() => removeItem(item.name)}
                />
              ))}

              <SectionLabel style={{ marginTop: S.xl }}>Variable</SectionLabel>
              <Row style={{ flexWrap: 'wrap', marginBottom: S.md }}>
                {VARIABLE_SUGGESTIONS.filter((s) => !items.some((i) => i.name === s.name)).map((s) => (
                  <Chip
                    key={s.name}
                    label={`${s.name} · ${formatMoney(s.amount, currency)}`}
                    onPress={() => addItem(s.name, s.amount, 'variable', s.icon)}
                    style={{ marginRight: S.sm, marginBottom: S.sm }}
                  />
                ))}
              </Row>
              {variable.map((item) => (
                <ItemRow
                  key={item.name}
                  item={item}
                  currency={currency}
                  onChangeAmount={(v) => setItemAmount(item.name, v)}
                  onRemove={() => removeItem(item.name)}
                />
              ))}

              <Pressable
                onPress={() => addItem('Other', 1000, 'variable', 'spark')}
                style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: S.md }}
              >
                <Icon name="plus" size={18} color={C.accent} />
                <Txt variant="body" color={C.accent} style={{ marginLeft: S.sm, fontFamily: F.bold }}>
                  Add your own
                </Txt>
              </Pressable>

              <Divider style={{ marginVertical: S.md }} />

              <Pressable
                onPress={onUploadStatement}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  padding: S.lg,
                  borderRadius: R.md,
                  borderWidth: 1,
                  borderColor: C.line,
                  borderStyle: 'dashed',
                }}
              >
                <Icon name="upload" size={20} color={C.dim} />
                <View style={{ marginLeft: S.md, flex: 1 }}>
                  <Txt variant="body" style={{ fontFamily: F.bold }}>
                    Upload a bank statement
                  </Txt>
                  <Txt variant="tiny">CSV of date, description, amount. I'll map the categories.</Txt>
                </View>
              </Pressable>

              <Row style={{ marginTop: S.xl, justifyContent: 'space-between' }}>
                <View>
                  <Txt variant="label">Total planned</Txt>
                  <Txt variant="h2" style={{ marginTop: 4 }}>
                    {money(plannedTotal)}
                  </Txt>
                </View>
                <MicButton onCapture={onVoiceExpenses} onFailure={setToast} label="Say it" size={48} />
              </Row>
              {totalLabel ? (
                <Txt variant="tiny" style={{ marginTop: S.sm }}>
                  {totalLabel}
                </Txt>
              ) : null}
            </View>
          ) : null}

          {step === 3 ? (
            <View>
              <Txt variant="h1">What are you{'\n'}saving for?</Txt>
              <Txt variant="bodyDim" style={{ marginTop: S.sm, marginBottom: S.xxl }}>
                One goal is enough. I'll keep it in view on every screen.
              </Txt>
              <Field
                label="Saved so far"
                value={savings ? formatMoney(toNumber(savings), currency, false) : ''}
                onChangeText={(t) => setSavings(String(toNumber(t)))}
                placeholder="24,000"
                prefix={currency === 'INR' ? '₹' : '$'}
                keyboardType="numeric"
              />
              <View style={{ height: S.xl }} />
              <Txt variant="label" style={{ marginBottom: S.sm }}>
                Goal
              </Txt>
              <Row style={{ flexWrap: 'wrap', marginBottom: S.md }}>
                {GOAL_PRESETS.map((g) => (
                  <Chip
                    key={g}
                    label={g}
                    active={goalName === g}
                    onPress={() => setGoalName(g)}
                    style={{ marginRight: S.sm, marginBottom: S.sm }}
                  />
                ))}
              </Row>
              <Field
                label="Target amount"
                value={goalTarget ? formatMoney(toNumber(goalTarget), currency, false) : ''}
                onChangeText={(t) => setGoalTarget(String(toNumber(t)))}
                placeholder="1,00,000"
                prefix={currency === 'INR' ? '₹' : '$'}
                keyboardType="numeric"
              />
              <View style={{ height: S.lg }} />
              <Txt variant="label" style={{ marginBottom: S.sm }}>
                By when
              </Txt>
              <Row style={{ flexWrap: 'wrap' }}>
                {[
                  { label: '6 months', months: 6 },
                  { label: '1 year', months: 12 },
                  { label: '2 years', months: 24 },
                ].map((opt) => (
                  <Chip
                    key={opt.label}
                    label={opt.label}
                    active={goalDate === monthsFromNow(opt.months)}
                    onPress={() => setGoalDate(monthsFromNow(opt.months))}
                    style={{ marginRight: S.sm, marginBottom: S.sm }}
                  />
                ))}
              </Row>
              <Row style={{ marginTop: S.xl, justifyContent: 'flex-end' }}>
                <MicButton onCapture={onVoiceGoal} onFailure={setToast} label="Say it" size={48} />
              </Row>
            </View>
          ) : null}

          {step === 4 ? (
            <View>
              <Txt variant="h1">Here's your picture.</Txt>
              <Txt variant="bodyDim" style={{ marginTop: S.sm, marginBottom: S.xl }}>
                Check it once. Everything after this is built from these numbers.
              </Txt>
              <Card style={{ padding: S.xl }}>
                <Row style={{ justifyContent: 'space-between', marginBottom: S.md }}>
                  <Txt variant="label">Comes in</Txt>
                  <Txt variant="h2" color={C.accent}>
                    {money(incomeNumber)}
                  </Txt>
                </Row>
                <Divider style={{ marginBottom: S.md }} />
                {fixed.map((item) => (
                  <Row key={item.name} style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
                    <Txt variant="small">{item.name}</Txt>
                    <Txt variant="small" color={C.text}>
                      {money(toNumber(item.amount))}
                    </Txt>
                  </Row>
                ))}
                {variable.map((item) => (
                  <Row key={item.name} style={{ justifyContent: 'space-between', paddingVertical: 5 }}>
                    <Txt variant="small">{item.name}</Txt>
                    <Txt variant="small" color={C.text}>
                      {money(toNumber(item.amount))}
                    </Txt>
                  </Row>
                ))}
                <Divider style={{ marginVertical: S.md }} />
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt variant="small" color={C.dim}>
                    Goes out
                  </Txt>
                  <Txt variant="body" style={{ fontFamily: F.bold }}>
                    {money(plannedTotal)}
                  </Txt>
                </Row>
                <Row style={{ justifyContent: 'space-between', marginTop: S.sm }}>
                  <Txt variant="small" color={C.dim}>
                    Left to save or spend
                  </Txt>
                  <Txt variant="body" style={{ fontFamily: F.bold }} color={C.accent}>
                    {money(Math.max(0, incomeNumber - plannedTotal))}
                  </Txt>
                </Row>
              </Card>

              <Card style={{ padding: S.xl, marginTop: S.md }}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Txt variant="label">Goal</Txt>
                    <Txt variant="h2" style={{ marginTop: 4 }}>
                      {goalName}
                    </Txt>
                    <Txt variant="small" style={{ marginTop: 2 }}>
                      {money(toNumber(savings))} saved of {money(toNumber(goalTarget))}
                    </Txt>
                  </View>
                  <View
                    style={{
                      paddingHorizontal: S.md,
                      paddingVertical: 6,
                      borderRadius: R.pill,
                      backgroundColor: 'rgba(124,227,177,0.12)',
                    }}
                  >
                    <Txt variant="tiny" color={C.accent}>
                      {goalDate}
                    </Txt>
                  </View>
                </Row>
              </Card>
            </View>
          ) : null}

          {error ? (
            <Txt variant="small" color={C.danger} style={{ marginTop: S.lg }}>
              {error}
            </Txt>
          ) : null}
          {toast ? (
            <Txt variant="small" color={C.amber} style={{ marginTop: S.lg }}>
              {toast}
            </Txt>
          ) : null}
        </ScrollView>
      </Animated.View>

      <View style={{ paddingHorizontal: S.xl, paddingTop: S.md, paddingBottom: S.xl }}>
        <Btn
          label={step === 4 ? 'Build my dashboard' : 'Continue'}
          onPress={next}
          loading={busy}
          disabled={busy}
        />
      </View>
    </View>
  );
}

function SectionLabel({ children, style }) {
  return (
    <Txt variant="label" style={[{ marginBottom: S.sm }, style]}>
      {children}
    </Txt>
  );
}

function ItemRow({ item, currency, onChangeAmount, onRemove }) {
  return (
    <Row
      style={{
        justifyContent: 'space-between',
        backgroundColor: C.card,
        borderRadius: R.md,
        borderWidth: 1,
        borderColor: C.lineSoft,
        paddingLeft: S.md,
        paddingRight: S.sm,
        paddingVertical: 6,
        marginBottom: S.sm,
      }}
    >
      <Row style={{ flex: 1 }}>
        <Icon name={item.icon} size={18} color={C.dim} />
        <Txt variant="body" style={{ marginLeft: S.md, fontFamily: F.bold }}>
          {item.name}
        </Txt>
      </Row>
      <Row>
        <Text style={{ fontFamily: F.bold, fontSize: 15, color: C.dim, marginRight: 2 }}>
          {currency === 'INR' ? '₹' : '$'}
        </Text>
        <View style={{ width: 92 }}>
          <Field
            value={item.amount ? formatMoney(toNumber(item.amount), currency, false) : ''}
            onChangeText={(t) => onChangeAmount(String(toNumber(t)))}
            keyboardType="numeric"
            style={{ minWidth: 92 }}
          />
        </View>
        <Pressable onPress={onRemove} hitSlop={10} style={{ marginLeft: S.sm, padding: 6 }}>
          <Icon name="close" size={14} color={C.faint} />
        </Pressable>
      </Row>
    </Row>
  );
}
