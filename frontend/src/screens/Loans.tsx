import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from '../api';
import { useApp } from '../store';
import { Page, Title, Panel, Btn, Chip, Field, Sheet, Cover, Empty, Pill } from '../components';
import type { Game, Loan } from '../types';

const isoDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const displayDate = (value: string): string => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR');
};

export default function Loans() {
  const { theme, toast } = useApp();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [owned, setOwned] = useState<Game[]>([]);
  const [busy, setBusy] = useState<boolean>(false);
  const [open, setOpen] = useState<boolean>(false);
  const [pick, setPick] = useState<Game | null>(null);
  const [name, setName] = useState<string>('');
  const [due, setDue] = useState<string>('');
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));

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

  const firstWeekday = (calendarMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const calendarCells: Array<number | null> = useMemo(
    () => [...Array.from({ length: firstWeekday }, () => null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)],
    [firstWeekday, daysInMonth]
  );
  const monthTitle = calendarMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const today = isoDate(new Date());

  const lend = async (): Promise<void> => {
    if (!pick) { toast('Escolha um jogo'); return; }
    if (!name.trim()) { toast('Informe quem pegou o jogo'); return; }
    try {
      await api.createLoan({ rawg_id: pick.rawg_id, borrower_name: name.trim(), due_date: due || null });
      setOpen(false); setPick(null); setName(''); setDue(''); setCalendarOpen(false);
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
        <Text style={{ color: theme.muted, fontSize: 12 }}>Com {l.borrower_name}{l.due_date ? ` · até ${displayDate(l.due_date)}` : ''}</Text>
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

      <Sheet visible={open} onClose={() => { setOpen(false); setCalendarOpen(false); }} title="Novo empréstimo">
        <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>Jogo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
          {available.map((g) => <Chip key={g.rawg_id} label={g.title} active={pick?.rawg_id === g.rawg_id} onPress={() => setPick(g)} />)}
        </View>
        <Field label="Quem pegou" value={name} onChangeText={setName} />
        <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>Data de devolução (opcional)</Text>
        <Pressable
          onPress={() => setCalendarOpen((v) => !v)}
          style={{ backgroundColor: theme.input, borderWidth: 1, borderColor: calendarOpen ? theme.accent : theme.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Text style={{ color: due ? theme.text : theme.muted, fontSize: 15 }}>{due ? displayDate(due) : 'Escolher data no calendário'}</Text>
          <Text style={{ color: theme.accent2, fontSize: 18 }}>▦</Text>
        </Pressable>
        {calendarOpen ? (
          <View style={{ backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Pressable onPress={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))} style={{ padding: 8 }}>
                <Text style={{ color: theme.accent2, fontSize: 20 }}>‹</Text>
              </Pressable>
              <Text style={{ color: theme.text, fontWeight: '700', textTransform: 'capitalize' }}>{monthTitle}</Text>
              <Pressable onPress={() => setCalendarMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))} style={{ padding: 8 }}>
                <Text style={{ color: theme.accent2, fontSize: 20 }}>›</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', marginBottom: 6 }}>
              {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => (
                <View key={d} style={{ width: '14.2857%', alignItems: 'center' }}>
                  <Text style={{ color: theme.muted, fontSize: 11, fontWeight: '700' }}>{d}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {calendarCells.map((day, index) => {
                if (!day) return <View key={`empty-${index}`} style={{ width: '14.2857%', height: 40 }} />;
                const value = isoDate(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
                const selected = due === value;
                const disabled = value < today;
                return (
                  <Pressable
                    key={value}
                    disabled={disabled}
                    onPress={() => { setDue(value); setCalendarOpen(false); }}
                    style={{ width: '14.2857%', height: 40, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? theme.accent : 'transparent', borderWidth: value === today && !selected ? 1 : 0, borderColor: theme.accent2 }}>
                      <Text style={{ color: disabled ? theme.border : selected ? '#ffffff' : theme.text, fontWeight: selected ? '800' : '500' }}>{day}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {due ? <Btn title="Limpar data" variant="ghost" small onPress={() => setDue('')} style={{ marginTop: 8 }} /> : null}
          </View>
        ) : null}
        <Btn title="Registrar empréstimo" onPress={() => { void lend(); }} />
      </Sheet>
    </Page>
  );
}
