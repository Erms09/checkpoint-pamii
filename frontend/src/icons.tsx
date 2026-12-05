import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import type { IconName } from './types';

type Part =
  | { tag: 'path'; d: string }
  | { tag: 'circle'; cx: number; cy: number; r: number }
  | { tag: 'rect'; x: number; y: number; width: number; height: number; rx?: number };

const P = (d: string): Part => ({ tag: 'path', d });
const C = (cx: number, cy: number, r: number): Part => ({ tag: 'circle', cx, cy, r });
const R = (x: number, y: number, width: number, height: number, rx?: number): Part => ({ tag: 'rect', x, y, width, height, rx });

const D: Record<IconName, Part[]> = {
  home: [P('M3 11l9-7 9 7'), P('M5 10v10h14V10')],
  book: [P('M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z'), P('M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z')],
  search: [C(11, 11, 7), P('M21 21l-5-5')],
  swap: [P('M7 4L3 8l4 4'), P('M3 8h13'), P('M17 20l4-4-4-4'), P('M21 16H8')],
  stats: [P('M5 20V12M12 20V5M19 20v-9')],
  users: [C(9, 8, 3.5), P('M2.5 20c.8-3.5 3.3-5.5 6.5-5.5s5.7 2 6.5 5.5'), P('M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.8.9 2.8 2.8 3 5.2')],
  user: [C(12, 8, 4), P('M4 21c.9-4 4-6 8-6s7.1 2 8 6')],
  plus: [P('M12 5v14M5 12h14')],
  heart: [P('M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z')],
  edit: [P('M4 20h4L19 9l-4-4L4 16z')],
  tag: [P('M3 12V4h8l10 10-8 8z'), C(7.5, 7.5, 1.2)],
  trash: [P('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13')],
  check: [P('M5 12.5l4.5 4.5L19 7')],
  userPlus: [C(10, 8, 4), P('M2 21c.8-3.6 3.5-5.5 8-5.5s7.2 1.9 8 5.5M19 8v6M16 11h6')],
  userMinus: [C(10, 8, 4), P('M2 21c.8-3.6 3.5-5.5 8-5.5s7.2 1.9 8 5.5M16 11h6')],
  compare: [P('M4 6h10M10 3l4 3-4 3M20 18H10M14 15l-4 3 4 3')],
  palette: [C(12, 12, 9), C(8, 10, 1.2), C(12, 7.5, 1.2), C(16, 10, 1.2)],
  inbox: [P('M3 13l3-8h12l3 8v6H3z'), P('M3 13h5l1 2h6l1-2h5')],
  logout: [P('M9 21H5V3h4M16 17l5-5-5-5M21 12H9')],
  server: [R(3, 4, 18, 6, 1.5), R(3, 14, 18, 6, 1.5), P('M7 7h.01M7 17h.01')],
  arrow: [P('M5 12h14M13 6l6 6-6 6')],
  sun: [C(12, 12, 4), P('M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4')],
  moon: [P('M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z')],
  eye: [P('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z'), C(12, 12, 3)],
  star: [P('M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z')],
};

interface IconProps { name: IconName; size?: number; color?: string }

export default function Icon({ name, size = 20, color = '#ffffff' }: IconProps) {
  const parts = D[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {parts.map((p, i) => {
        if (p.tag === 'path') return <Path key={i} d={p.d} />;
        if (p.tag === 'circle') return <Circle key={i} cx={p.cx} cy={p.cy} r={p.r} />;
        return <Rect key={i} x={p.x} y={p.y} width={p.width} height={p.height} rx={p.rx} />;
      })}
    </Svg>
  );
}

const SWORD: string[] = ['........B', '.......W.', '......W..', '...G.B...', '....G....', '...H.G...', '..H......', '.H.......', 'P........'];
const SWORD_PAL: Record<string, string> = { B: '#e9e2ff', W: '#ffffff', G: '#d986ff', H: '#7c5cff', P: '#a48cff' };

export function PixelSword({ size = 27 }: { size?: number }) {
  const cells: React.ReactElement[] = [];
  SWORD.forEach((row, y) => [...row].forEach((c, x) => {
    const fill = SWORD_PAL[c];
    if (fill) cells.push(<Rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />);
  }));
  return <Svg width={size} height={size} viewBox="0 0 9 9">{cells}</Svg>;
}
