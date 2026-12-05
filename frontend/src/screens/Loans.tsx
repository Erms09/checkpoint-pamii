import React, { useCallback, useState } from 'react';
import { View, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useApp } from '../store';
import { Page, Title, Panel, Btn, Chip, Field, Sheet, Cover, Empty, Pill } from '../components';
import type { Game, Loan } from '../types';

export default function Loans() {
  const { theme, toast } = useApp();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [owned, setOwned] = useState<Game[]>([]);
  const [busy, setBusy] = useState<boolean>(false);
  const [open, setOpen] = useState<boolean>(false);
  const [pick, setPick] = useState<Game | null>(null);
  const [name, setName] = useState<string>('');
  const [due, setDue] = useState<string>('');

  const fail = (e: unknown): void => toast(e instanceof Error ? e.message : 'Falha inesperada');

  const load = useCallback(async (): Promise<void> => {
    setBusy(true);
    try {
      const [l, lib] = await Promise.all([api.loans(false), api.library()]);
      setLoans(l);
      setOwned(lib.filter((g) => g.status !== 'wishlist'));
    } catch (e) { fail(e); }
    finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const active = loans.filter((l) => !l.returned_at);
  const history = loans.filter((l) => l.returned_at);
  const busyIds = new Set(active.map((l) => l.rawg_id));
  const available = owned.filter((g) => !busyIds.has(g.rawg_id));

  const lend = async (): Promise<void> => {
    if (!pick) { toast('Escolha um jogo'); return; }
    if (!name.trim()) { toast('Informe quem pegou o jogo'); return; }
    try {
      await api.createLoan({ rawg_id: pick.rawg_id, borrower_name: name.trim(), due_date: due.trim() || null });
      setOpen(false); setPick(null); setName(''); setDue('');
      toast('Empréstimo registrado');
      void load();
    } catch (e) { fail(e); }
  };

  const giveBack = async (l: Loan): Promise<void> => {
    try { await api.returnLoan(l.id); toast('Devolução registrada'); void load(); }
    catch (e) { fail(e); }
  };

  const row = (l: Loan): React.ReactElement => (
    <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}>
      <Cover uri={l.cover_url} title={l.title} width={56} height={40} radius={8} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700' }}>{l.title}</Text>
        <Text style={{ color: theme.muted, fontSize: 12 }}>Com {l.borrower_name}{l.due_date ? ` · até ${l.due_date}` : ''}</Text>
      </View>
      {l.returned_at ? <Pill label={`Devolvido ${l.returned_at}`} color={theme.muted} /> : (
        <>
          {l.overdue ? <Pill label="Atrasado" color={theme.danger} /> : null}
          <Btn small title="Devolvido" variant="alt" onPress={() => { void giveBack(l); }} />
        </>
      )}
    </View>
  );

  return (
    <Page refreshing={busy} onRefresh={load}>
      <Title sub={`${active.length} em aberto`}>Empréstimos</Title>
      <Btn title="Emprestar um jogo" icon="arrow" onPress={() => setOpen(true)} disabled={!available.length} style={{ marginBottom: 16 }} />

      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Em aberto</Text>
      <Panel style={{ marginBottom: 16 }}>
        {active.length ? active.map(row) : <Empty text="Nenhum jogo emprestado." />}
      </Panel>

      <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Histórico</Text>
      <Panel>
        {history.length ? history.map(row) : <Empty text="Nenhuma devolução ainda." />}
      </Panel>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Novo empréstimo">
        <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>Jogo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
          {available.map((g) => <Chip key={g.rawg_id} label={g.title} active={pick?.rawg_id === g.rawg_id} onPress={() => setPick(g)} />)}
        </View>
        <Field label="Quem pegou" value={name} onChangeText={setName} />
        <Field label="Devolver até (AAAA-MM-DD, opcional)" value={due} onChangeText={setDue} placeholder="2026-12-31" />
        <Btn title="Registrar empréstimo" onPress={() => { void lend(); }} />
      </Sheet>
    </Page>
  );
}
