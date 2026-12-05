import React, { useEffect, useRef, ReactNode } from 'react';
import { View, Text, Pressable, Image, Modal, ScrollView, TextInput, RefreshControl, Animated, TextInputProps, ViewStyle, StyleProp } from 'react-native';
import Icon from './icons';
import { useApp } from './store';
import { STATUS, STATUS_COLORS } from './logic';
import type { Game, IconName, Status } from './types';

export function hashHue(str: string): number {
  let h = 0;
  for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

function hslToHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const lig = l / 100;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number): number => {
    const k = (n + h / 30) % 12;
    return lig - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  const hex = (x: number): string => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

interface CoverProps { uri?: string | null; title?: string; width?: number; height?: number; radius?: number }

export function Cover({ uri, title = '', width = 120, height = 68, radius = 12 }: CoverProps) {
  const { theme } = useApp();
  if (uri) {
    return <Image source={{ uri }} style={{ width, height, borderRadius: radius, backgroundColor: theme.surface2 }} />;
  }
  const ini = String(title).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <View style={{ width, height, borderRadius: radius, backgroundColor: hslToHex(hashHue(title), 62, 42), alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: Math.round(height * 0.32) }}>{ini}</Text>
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { theme } = useApp();
  return (
    <View style={[{ backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 16, padding: 16 }, style]}>
      {children}
    </View>
  );
}

type Variant = 'primary' | 'alt' | 'danger' | 'ghost';

interface BtnProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Btn({ title, onPress, variant = 'primary', icon, small, disabled, style }: BtnProps) {
  const { theme } = useApp();
  const bg = variant === 'primary' ? theme.accent : variant === 'alt' ? theme.accent2 : variant === 'danger' ? theme.danger : theme.surface2;
  const fg = variant === 'ghost' ? theme.text : '#ffffff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [{
        backgroundColor: bg, borderRadius: 12, paddingVertical: small ? 8 : 12, paddingHorizontal: small ? 12 : 16,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1, borderWidth: variant === 'ghost' ? 1 : 0, borderColor: theme.border,
      }, style]}
    >
      {icon ? <Icon name={icon} size={small ? 14 : 16} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 12 : 14 }}>{title}</Text>
    </Pressable>
  );
}

export function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: color + '33', borderWidth: 1, borderColor: color + '66' }}>
      <Text style={{ color, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

interface ChipProps { label: string; active: boolean; onPress: () => void; icon?: IconName }

export function Chip({ label, active, onPress, icon }: ChipProps) {
  const { theme } = useApp();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, marginRight: 8, marginBottom: 8,
        borderColor: active ? theme.accent : theme.border, backgroundColor: active ? theme.accent : theme.surface,
        flexDirection: 'row', alignItems: 'center', gap: 6,
      }}
    >
      {icon ? <Icon name={icon} size={14} color={active ? '#ffffff' : theme.muted} /> : null}
      <Text style={{ color: active ? '#ffffff' : theme.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

interface FieldProps extends TextInputProps { label?: string }

export function Field({ label, ...props }: FieldProps) {
  const { theme } = useApp();
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={theme.muted}
        style={{ backgroundColor: theme.input, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: theme.text, fontSize: 15 }}
        {...props}
      />
    </View>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  const { theme } = useApp();
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={{ color: theme.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>{children}</Text>
      {sub ? <Text style={{ color: theme.muted, marginTop: 4 }}>{sub}</Text> : null}
    </View>
  );
}

export function XPBar({ pct }: { pct: number }) {
  const { theme } = useApp();
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {Array.from({ length: 10 }, (_, i) => (
        <View key={i} style={{ width: 14, height: 12, borderRadius: 3, borderWidth: 1, borderColor: theme.border, backgroundColor: pct >= (i + 1) * 10 ? theme.ok : theme.surface2 }} />
      ))}
    </View>
  );
}

export function StatusStack({ by }: { by: Partial<Record<Status, number>> }) {
  const { theme } = useApp();
  const keys = Object.keys(STATUS_COLORS) as Status[];
  const total = keys.reduce((a, k) => a + (by[k] ?? 0), 0);
  if (!total) return <Text style={{ color: theme.muted }}>Nenhum jogo ainda.</Text>;
  return (
    <View>
      <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', borderWidth: 1, borderColor: theme.border, marginBottom: 12 }}>
        {keys.filter((k) => by[k]).map((k) => <View key={k} style={{ flex: by[k], backgroundColor: STATUS_COLORS[k] }} />)}
      </View>
      {keys.map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4, gap: 8 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: STATUS_COLORS[k] }} />
          <Text style={{ color: theme.text, flex: 1 }}>{STATUS[k]}</Text>
          <Text style={{ color: theme.muted }}>{by[k] ?? 0}</Text>
        </View>
      ))}
    </View>
  );
}

interface KpiProps { icon: IconName; value: string | number; label: string; danger?: boolean; width?: `${number}%` }

export function Kpi({ icon, value, label, danger, width = '48%' }: KpiProps) {
  const { theme } = useApp();
  return (
    <Panel style={{ width, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name={icon} size={22} color={danger ? theme.danger : theme.accent2} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? theme.danger : theme.text, fontSize: 22, fontWeight: '800' }}>{String(value)}</Text>
        <Text style={{ color: theme.muted, fontSize: 12 }}>{label}</Text>
      </View>
    </Panel>
  );
}

export function Badge({ a }: { a: { name: string; icon: IconName; ok: boolean } }) {
  const { theme } = useApp();
  return (
    <View style={{ width: '31%', marginBottom: 10, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, alignItems: 'center', opacity: a.ok ? 1 : 0.4 }}>
      <Icon name={a.icon} size={22} color={a.ok ? theme.accent2 : theme.muted} />
      <Text style={{ color: theme.text, fontSize: 10, fontWeight: '700', marginTop: 6, textAlign: 'center' }}>{a.name}</Text>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  const { theme } = useApp();
  return (
    <Panel style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Icon name="inbox" size={28} color={theme.muted} />
      <Text style={{ color: theme.muted, marginTop: 10, textAlign: 'center' }}>{text}</Text>
    </Panel>
  );
}

export function Skeleton({ height = 120 }: { height?: number }) {
  const { theme } = useApp();
  const o = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const anim = Animated.loop(Animated.sequence([
      Animated.timing(o, { toValue: 0.9, duration: 700, useNativeDriver: true }),
      Animated.timing(o, { toValue: 0.4, duration: 700, useNativeDriver: true }),
    ]));
    anim.start();
    return () => anim.stop();
  }, [o]);
  return <Animated.View style={{ height, borderRadius: 16, backgroundColor: theme.surface2, opacity: o, marginBottom: 12 }} />;
}

interface PageProps { children: ReactNode; refreshing?: boolean; onRefresh?: () => void }

export function Page({ children, refreshing, onRefresh }: PageProps) {
  const { theme } = useApp();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={theme.accent} /> : undefined}
    >
      {children}
    </ScrollView>
  );
}

interface SheetProps { visible: boolean; onClose: () => void; title?: string; children: ReactNode }

export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const { theme } = useApp();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(3,4,10,0.6)', justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable onPress={() => undefined} style={{ backgroundColor: theme.modal, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 32, maxHeight: '88%' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: theme.border, marginBottom: 14 }} />
          {title ? <Text style={{ color: theme.text, fontSize: 18, fontWeight: '700', marginBottom: 12 }}>{title}</Text> : null}
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface GameCardProps { game: Game; onPress: () => void; width: number }

export function GameCard({ game, onPress, width }: GameCardProps) {
  const { theme } = useApp();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width, marginBottom: 14, opacity: pressed ? 0.8 : 1 }]}>
      <Cover uri={game.cover_url} title={game.title} width={width} height={width * 0.56} radius={14} />
      <Text numberOfLines={2} style={{ color: theme.text, fontWeight: '700', marginTop: 8, fontSize: 14 }}>{game.title}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
        <Pill label={STATUS[game.status]} color={STATUS_COLORS[game.status]} />
        {game.rating ? <Pill label={`★ ${game.rating}`} color={theme.warn} /> : null}
      </View>
    </Pressable>
  );
}

export function Toast() {
  const { msg, theme } = useApp();
  if (!msg) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: 100, alignItems: 'center' }}>
      <View style={{ backgroundColor: theme.modal, borderWidth: 1, borderColor: theme.accent2, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 }}>
        <Text style={{ color: theme.text }}>{msg}</Text>
      </View>
    </View>
  );
}
