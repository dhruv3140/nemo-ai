import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { C, F, R, S } from '../theme';
import { Btn, Divider, Icon, Row, Txt } from '../components/ui';
import { Sheet } from '../components/kit';
import { client } from '../api';
import { SAMPLE_CSV } from '../core/statement';
import { formatMoney } from '../core/numbers';

function pickCsvOnWeb() {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return resolve(null);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,text/csv';
    input.style.display = 'none';
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, text: String(reader.result || '') });
      reader.onerror = () => resolve(null);
      reader.readAsText(file);
    };
    document.body.appendChild(input);
    input.click();
    setTimeout(() => input.remove(), 1000);
  });
}

export default function StatementSheet({ visible, onClose, onImported, currency = 'INR' }) {
  const [rows, setRows] = useState([]);
  const [message, setMessage] = useState(null);
  const [kind, setKind] = useState(null);
  const [busy, setBusy] = useState(false);
  const money = (n) => formatMoney(n, currency);

  const reset = () => {
    setRows([]);
    setMessage(null);
    setKind(null);
  };

  const handleParse = async (text, name) => {
    setBusy(true);
    setMessage('Reading the file…');
    try {
      const res = await client.parseStatement(text, name);
      const result = res.result || res;
      setKind(result.kind);
      setRows(result.rows || []);
      setMessage(result.message);
    } catch (err) {
      setMessage('That file did not come through. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const chooseFile = async () => {
    const file = await pickCsvOnWeb();
    if (!file) return;
    handleParse(file.text, file.name);
  };

  const commit = async () => {
    setBusy(true);
    const res = await client.commitStatement(rows);
    setBusy(false);
    onImported && onImported(res);
    reset();
    onClose();
  };

  const selected = rows.filter((r) => r.include !== false).length;
  const total = rows.reduce((a, r) => a + (r.include === false ? 0 : Number(r.amount) || 0), 0);

  return (
    <Sheet
      visible={visible}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Import a statement"
    >
      <Txt variant="small" style={{ marginBottom: S.lg }}>
        A CSV with date, description and amount. I map each row to a category and show you before
        anything is added.
      </Txt>

      <Row>
        {Platform.OS === 'web' ? (
          <Btn label="Choose CSV" kind="soft" compact onPress={chooseFile} style={{ marginRight: S.sm }} />
        ) : null}
        <Btn
          label="Use a sample statement"
          kind="soft"
          compact
          onPress={() => handleParse(SAMPLE_CSV, 'sample-statement.csv')}
        />
      </Row>

      {message ? (
        <Txt variant="small" color={kind === 'pdf' ? C.amber : C.dim} style={{ marginTop: S.lg }}>
          {message}
        </Txt>
      ) : null}

      {rows.length ? (
        <View style={{ marginTop: S.md }}>
          <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
            {rows.map((row, i) => (
              <View key={`${row.date}-${i}`}>
                <Row style={{ justifyContent: 'space-between', paddingVertical: S.md }}>
                  <Row style={{ flex: 1 }}>
                    <Pressable
                      onPress={() =>
                        setRows((prev) =>
                          prev.map((r, idx) => (idx === i ? { ...r, include: r.include === false } : r))
                        )
                      }
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        borderWidth: 1,
                        borderColor: row.include === false ? C.line : C.accent,
                        backgroundColor: row.include === false ? 'transparent' : C.accent,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: S.md,
                      }}
                    >
                      {row.include === false ? null : <Icon name="check" size={11} color={C.accentInk} strokeWidth={3} />}
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Txt variant="body" numberOfLines={1} style={{ fontFamily: F.bold }}>
                        {row.description}
                      </Txt>
                      <Txt variant="tiny">
                        {row.categoryName} ·{' '}
                        {new Date(row.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </Txt>
                    </View>
                  </Row>
                  <Txt variant="body" style={{ fontFamily: F.bold }}>
                    {money(row.amount)}
                  </Txt>
                </Row>
                {i < rows.length - 1 ? <Divider /> : null}
              </View>
            ))}
          </ScrollView>
          <Btn
            label={`Add ${selected} transactions · ${money(total)}`}
            onPress={commit}
            loading={busy}
            disabled={!selected}
            style={{ marginTop: S.lg }}
          />
        </View>
      ) : null}

      <Txt variant="tiny" style={{ marginTop: S.lg }}>
        A PDF is accepted and read on the next sync. No fake OCR in between.
      </Txt>
    </Sheet>
  );
}
