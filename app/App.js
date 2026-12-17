import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, StatusBar, StyleSheet, View, Text, useWindowDimensions } from 'react-native';
import { useFonts } from 'expo-font';
import { C, S } from './src/theme';
import { client } from './src/api';
import { TabBar, Sheet, Field, Toast } from './src/components/kit';
import { Btn, Icon, Row, Txt } from './src/components/ui';
import { Splash, Welcome } from './src/screens/Auth';
import Onboarding from './src/screens/Onboarding';
import Dashboard from './src/screens/Dashboard';
import Budget from './src/screens/Budget';
import Chat from './src/screens/Chat';
import Goal from './src/screens/Goal';
import { History, Settings } from './src/screens/History';
import StatementSheet from './src/screens/Statement';

export default function App() {
  const dims = useWindowDimensions();
  const [fontsLoaded] = useFonts({
    Quicksand_400Regular: require('./assets/fonts/Quicksand-Regular.ttf'),
    Quicksand_500Medium: require('./assets/fonts/Quicksand-Medium.ttf'),
    Quicksand_700Bold: require('./assets/fonts/Quicksand-Bold.ttf'),
  });

  const [phase, setPhase] = useState('splash');
  const [tab, setTab] = useState('home');
  const [state, setState] = useState(null);
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [overlay, setOverlay] = useState(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [signInEmail, setSignInEmail] = useState('dhruvsinghal166@gmail.com');
  const [signInError, setSignInError] = useState(null);
  const [statementOpen, setStatementOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [quickPrompts, setQuickPrompts] = useState([
    'Where did my money go?',
    'Can I afford a 15,000 phone?',
    'Set my savings goal to one lakh',
  ]);
  const toastTimer = useRef(null);

  const flash = useCallback((message) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const boot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.state();
      setState(res.state);
      setMessages(res.messages || []);
      setConversationId(res.state.conversationId || null);
      return res.state;
    } catch (err) {
      setError('Could not load your numbers.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const s = await boot();
      if (!alive) return;
      setTimeout(() => {
        if (!alive) return;
        setPhase(s && s.profile && s.profile.onboarded ? 'app' : 'welcome');
      }, 1200);
    })();
    return () => {
      alive = false;
    };
  }, [boot]);

  const applyState = (next) => {
    if (next && next.state) setState(next.state);
    else if (next && next.month) setState(next);
  };

  const send = async (text) => {
    const optimistic = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);
    setError(null);
    try {
      const res = await client.chat(text, conversationId);
      if (res.conversationId) setConversationId(res.conversationId);
      if (res.snapshot) setState(res.snapshot);
      if (res.quickReplies && res.quickReplies.length) setQuickPrompts(res.quickReplies);
      setMessages((prev) => [
        ...prev,
        {
          id: res.message.id,
          role: 'assistant',
          content: res.message.content,
          tool: res.message.tool,
          createdAt: res.message.createdAt,
        },
      ]);
    } catch (err) {
      setError('Nemo could not answer just now. Try again.');
    } finally {
      setSending(false);
    }
  };

  const openChat = () => {
    setOverlay(null);
    setTab('chat');
  };

  const handleSignIn = async (provider) => {
    setBusy(true);
    setSignInError(null);
    try {
      const res = await client.session({
        email: signInEmail,
        provider: provider || 'email',
      });
      applyState(res);
      setSignInOpen(false);
      setPhase('app');
      setTab('home');
    } catch (err) {
      setSignInError('That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleOnboarding = async (payload) => {
    setBusy(true);
    try {
      const res = await client.onboarding(payload);
      applyState(res);
      setPhase('app');
      setTab('home');
      flash('Your picture is ready.');
    } catch (err) {
      flash('Something went wrong saving that. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const setBudget = async (categoryId, planned) => {
    try {
      const res = await client.setBudget({ category_id: categoryId, planned_amount: planned });
      applyState(res);
    } catch (err) {
      flash('That budget did not save.');
    }
  };

  const contribute = async (amount) => {
    setBusy(true);
    try {
      const res = await client.contribute({ amount });
      applyState(res);
      flash(res.human_summary || 'Added to your goal.');
    } catch (err) {
      flash('That did not go through.');
    } finally {
      setBusy(false);
    }
  };

  const toggleSetting = async (key, value) => {
    const res = await client.settings({ [key]: value });
    applyState(res);
  };

  const resetDemo = async () => {
    setBusy(true);
    const res = await client.reset();
    applyState(res);
    setMessages([]);
    setConversationId(null);
    setBusy(false);
    flash('Demo data restored.');
  };

  const openHistory = async () => {
    setOverlay('history');
  };

  const openConversation = async (id) => {
    setConversationId(id);
    const msgs = await client.getMessages(id);
    setMessages(msgs || []);
    setOverlay(null);
    setTab('chat');
  };

  if (!fontsLoaded) {
    return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  }

  const body = () => {
    if (phase === 'splash') return <Splash />;
    if (phase === 'welcome') {
      return (
        <Welcome
          onStart={() => setPhase('onboarding')}
          onSignIn={() => setSignInOpen(true)}
          onGoogle={() => handleSignIn('google')}
          loading={busy}
        />
      );
    }
    if (phase === 'onboarding') {
      return (
        <Onboarding
          initial={state?.user}
          onComplete={handleOnboarding}
          onSkip={() => setPhase('app')}
          onUploadStatement={() => setStatementOpen(true)}
          busy={busy}
        />
      );
    }

    if (overlay === 'goal') {
      return (
        <Goal
          state={state}
          onBack={() => setOverlay(null)}
          onContribute={contribute}
          busy={busy}
        />
      );
    }
    if (overlay === 'history') {
      return <History state={state} onBack={() => setOverlay(null)} onOpen={openConversation} />;
    }

    if (tab === 'home') {
      return (
        <Dashboard
          state={state}
          loading={loading}
          error={error}
          onRetry={boot}
          onOpenGoal={() => setOverlay('goal')}
          onOpenBudget={() => setTab('budget')}
          onChat={openChat}
        />
      );
    }
    if (tab === 'budget') {
      return <Budget state={state} onSetBudget={setBudget} onChat={openChat} busy={busy} />;
    }
    if (tab === 'chat') {
      return (
        <Chat
          state={state}
          messages={messages}
          sending={sending}
          onSend={send}
          onOpenHistory={openHistory}
          onAction={(tool) => {
            if (!tool) return;
            if (tool.name === 'set_goal' || tool.name === 'afford_check') setOverlay('goal');
            else setTab('budget');
          }}
          quickPrompts={quickPrompts}
          error={error}
        />
      );
    }
    return (
      <Settings
        state={state}
        onToggle={toggleSetting}
        onReset={resetDemo}
        onSignOut={() => {
          setPhase('welcome');
          setTab('home');
        }}
        onOpenStatement={() => setStatementOpen(true)}
      />
    );
  };

  const showTabs = phase === 'app' && !overlay;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <View
        style={
          Platform.OS === 'web'
            ? {
                width: 390,
                height: 844,
                backgroundColor: C.bg,
                overflow: 'hidden',
                transform: [{ scale: Math.min(dims.width / 390, dims.height / 844) }],
              }
            : { flex: 1, width: '100%' }
        }
      >
        <View style={{ flex: 1 }}>
          {body()}
          <Toast message={toast} />
        </View>
        {showTabs ? (
          <TabBar
            active={tab}
            onChange={(next) => {
              setOverlay(null);
              setTab(next);
            }}
          />
        ) : null}
      </View>

      <Sheet visible={signInOpen} onClose={() => setSignInOpen(false)} title="Welcome back">
        <Txt variant="small" style={{ marginBottom: S.lg }}>
          Sign in with the email you used. No verification step in this build.
        </Txt>
        <Field
          label="Email"
          value={signInEmail}
          onChangeText={setSignInEmail}
          placeholder="you@email.com"
          keyboardType="email-address"
          autoFocus
        />
        {signInError ? (
          <Txt variant="small" color={C.danger} style={{ marginTop: S.sm }}>
            {signInError}
          </Txt>
        ) : null}
        <Btn
          label="Sign in"
          onPress={() => handleSignIn('email')}
          loading={busy}
          style={{ marginTop: S.lg }}
        />
      </Sheet>

      <StatementSheet
        visible={statementOpen}
        currency={state?.user?.currency || 'INR'}
        onClose={() => setStatementOpen(false)}
        onImported={(res) => {
          applyState(res);
          flash(`Imported ${res.added || 0} transactions.`);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#04070B' : C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: C.bg,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
        }
      : {}),
  },
});
