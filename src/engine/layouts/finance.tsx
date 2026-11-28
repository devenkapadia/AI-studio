import { motion } from 'framer-motion';
import type { FinanceData, Scene } from '@/types';
import { Eyebrow, EstimateTag, Frame, type SceneCtx } from '../Frame';
import { AnimText, Counter } from '../text';
import { COLORS, headlineSize, hexA } from '../theme';
import { breakEven, profitAt, unitsForTarget } from '@/lib/finance';
import { fmtNum, inr, inrCompact } from '@/lib/format';

const EASE = [0.2, 0.8, 0.2, 1] as const;
const money = (n: number) => inr(Math.round(n * 100) / 100);

function Big({ children, color, size = 230 }: { children: React.ReactNode; color: string; size?: number }) {
  return (
    <div className="reel-condensed" style={{ fontSize: size, fontWeight: 900, lineHeight: 0.92, letterSpacing: '-0.04em', color }}>
      {children}
    </div>
  );
}

function Caption({ children, delay = 0.9, size = 42 }: { children: React.ReactNode; delay?: number; size?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }} className="reel-font" style={{ fontSize: size, color: COLORS.mute, lineHeight: 1.3 }}>
      {children}
    </motion.div>
  );
}

export function FinancialScene({ scene, ctx }: { scene: Scene; ctx: SceneCtx }) {
  const f = scene.finance;
  const accent = ctx.theme.accent;
  const text = scene.onScreen;
  if (!f) {
    return (
      <Frame scene={scene} ctx={ctx}>
        <div className="reel-mono" style={{ margin: 'auto', fontSize: 34, color: COLORS.mute }}>NO FINANCIAL DATA</div>
      </Frame>
    );
  }
  return (
    <Frame scene={scene} ctx={ctx}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 34, minHeight: 0 }}>
        <Eyebrow color={accent}>{f.title}</Eyebrow>
        {text && <AnimText text={text} highlights={scene.highlights} anim="fade_slide" seconds={ctx.seconds} accent={accent} size={headlineSize(text, 62)} weight={800} />}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 34, minHeight: 0 }}>
          <FinanceBody f={f} ctx={ctx} />
        </div>
        <EstimateTag isEstimate={f.isEstimate} note={f.note} accent={accent} />
      </div>
    </Frame>
  );
}

export function FinanceBody({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  switch (f.kind) {
    case 'investment':
    case 'opex':
      return <Breakdown f={f} ctx={ctx} />;
    case 'unit_economics':
      return <UnitEconomics f={f} ctx={ctx} />;
    case 'price_vs_cost':
      return <PriceVsCost f={f} ctx={ctx} />;
    case 'gross_margin':
      return <GrossMargin f={f} ctx={ctx} />;
    case 'revenue_profit':
      return <RevenueProfit f={f} ctx={ctx} />;
    case 'break_even':
      return <BreakEvenViz f={f} ctx={ctx} />;
    case 'sales_target':
      return <SalesTarget f={f} ctx={ctx} />;
    case 'scenarios':
      return <Scenarios f={f} ctx={ctx} />;
  }
}

/* --------- investment / monthly operating expenses: stacked + list ---- */

function palette(accent: string, n: number): string[] {
  const base = [accent, COLORS.red, COLORS.green, '#8FB4FF', '#C79BFF', '#FF9F6B', COLORS.mute, '#6FD3D9'];
  return Array.from({ length: n }, (_, i) => base[i % base.length]);
}

function Breakdown({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  const items = f.items.filter((i) => i.label && i.value > 0);
  const total = items.reduce((a, b) => a + b.value, 0);
  const cols = palette(ctx.theme.accent, items.length);
  const label = f.kind === 'opex' ? 'PER MONTH' : 'TOTAL INVESTMENT';
  return (
    <>
      <div>
        <div className="reel-mono" style={{ fontSize: 30, letterSpacing: '0.16em', color: COLORS.mute, marginBottom: 10 }}>{label}</div>
        <Big color={COLORS.ink} size={items.length ? 210 : 150}>
          <Counter to={total} seconds={Math.min(2, ctx.seconds * 0.5)} format={(n) => inrCompact(Math.round(n))} />
        </Big>
      </div>
      <div style={{ display: 'flex', height: 70, background: COLORS.surface, overflow: 'hidden' }}>
        {items.map((it, i) => (
          <motion.div key={it.id} initial={{ width: 0 }} animate={{ width: `${(it.value / total) * 100}%` }} transition={{ delay: 0.3 + i * 0.2, duration: 0.9, ease: EASE }} style={{ background: cols[i], borderRight: '3px solid #101114' }} />
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {items.map((it, i) => (
          <motion.div key={it.id} initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.2, duration: 0.5, ease: EASE }} className="reel-font" style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 40, fontWeight: 700 }}>
            <span style={{ width: 28, height: 28, background: cols[i], flex: 'none' }} />
            <span style={{ flex: 1 }}>{it.label}</span>
            <span className="reel-mono" style={{ fontWeight: 700 }}>{money(it.value)}</span>
            <span className="reel-mono" style={{ color: COLORS.mute, fontSize: 30, width: 110, textAlign: 'right' }}>{Math.round((it.value / total) * 100)}%</span>
          </motion.div>
        ))}
      </div>
    </>
  );
}

/* --------- unit economics: cost stack vs price ----------------------- */

function UnitEconomics({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  const items = f.items.filter((i) => i.label && i.value > 0);
  const cost = items.reduce((a, b) => a + b.value, 0);
  const price = f.price;
  const profit = price - cost;
  const max = Math.max(price, cost, 1);
  const cols = palette(ctx.theme.accent, items.length);
  const good = profit >= 0;
  return (
    <>
      <div style={{ display: 'flex', gap: 40, alignItems: 'flex-end', height: 640 }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
          <div className="reel-font" style={{ fontSize: 44, fontWeight: 800, marginBottom: 12 }}>{money(price)}</div>
          <motion.div initial={{ height: 0 }} animate={{ height: (price / max) * 520 }} transition={{ delay: 0.3, duration: 1, ease: EASE }} style={{ background: COLORS.ink }} />
          <div className="reel-mono" style={{ fontSize: 28, color: COLORS.mute, marginTop: 14, letterSpacing: '0.1em' }}>SELLING PRICE</div>
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%' }}>
          <div className="reel-font" style={{ fontSize: 44, fontWeight: 800, marginBottom: 12 }}>{money(cost)}</div>
          <div style={{ display: 'flex', flexDirection: 'column-reverse', height: (cost / max) * 520 }}>
            {items.map((it, i) => (
              <motion.div key={it.id} initial={{ flexGrow: 0 }} animate={{ flexGrow: it.value }} transition={{ delay: 0.4 + i * 0.2, duration: 0.9, ease: EASE }} style={{ background: cols[i], borderTop: '3px solid #101114', minHeight: 0 }} />
            ))}
          </div>
          <div className="reel-mono" style={{ fontSize: 28, color: COLORS.mute, marginTop: 14, letterSpacing: '0.1em' }}>ACTUAL COST</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 28px' }}>
        {items.map((it, i) => (
          <span key={it.id} className="reel-font" style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 32, fontWeight: 600 }}>
            <span style={{ width: 20, height: 20, background: cols[i] }} />
            {it.label} {money(it.value)}
          </span>
        ))}
      </div>
      <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.6, type: 'spring' }} style={{ borderTop: `4px solid ${good ? COLORS.green : COLORS.red}`, paddingTop: 22, display: 'flex', alignItems: 'baseline', gap: 28 }}>
        <span className="reel-mono" style={{ fontSize: 30, letterSpacing: '0.14em', color: COLORS.mute }}>{good ? 'PROFIT / UNIT' : 'LOSS / UNIT'}</span>
        <span className="reel-condensed" style={{ fontSize: 130, fontWeight: 900, color: good ? COLORS.green : COLORS.red, lineHeight: 1 }}>{money(profit)}</span>
      </motion.div>
    </>
  );
}

/* --------- price vs variable cost ------------------------------------ */

function PriceVsCost({ f }: { f: FinanceData; ctx: SceneCtx }) {
  const max = Math.max(f.price, f.variableCost, 1);
  const profit = f.price - f.variableCost;
  const bar = (label: string, v: number, color: string, delay: number) => (
    <div>
      <div className="reel-font" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 50, fontWeight: 800, marginBottom: 12 }}>
        <span>{label}</span>
        <Counter to={v} seconds={1.2} delay={delay} format={money} />
      </div>
      <div style={{ height: 90, background: COLORS.surface }}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${(v / max) * 100}%` }} transition={{ delay, duration: 1.1, ease: EASE }} style={{ height: '100%', background: color }} />
      </div>
    </div>
  );
  return (
    <>
      {bar('Selling price', f.price, COLORS.ink, 0.3)}
      {bar('Variable cost', f.variableCost, COLORS.red, 0.7)}
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6 }} style={{ borderTop: `4px solid ${profit >= 0 ? COLORS.green : COLORS.red}`, paddingTop: 24 }}>
        <div className="reel-mono" style={{ fontSize: 30, letterSpacing: '0.14em', color: COLORS.mute }}>WHAT'S LEFT PER UNIT</div>
        <Big color={profit >= 0 ? COLORS.green : COLORS.red} size={210}>{money(profit)}</Big>
      </motion.div>
    </>
  );
}

/* --------- gross margin donut ---------------------------------------- */

function GrossMargin({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  const be = breakEven(f.price, f.variableCost, 0);
  const pct = f.price > 0 ? Math.max(-1, Math.min(1, (f.price - f.variableCost) / f.price)) : 0;
  const R = 230;
  const C = 2 * Math.PI * R;
  const col = pct >= 0.4 ? COLORS.green : pct >= 0.15 ? COLORS.yellow : COLORS.red;
  void be;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40 }}>
      <div style={{ position: 'relative', width: 620, height: 620 }}>
        <svg viewBox="-310 -310 620 620" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
          <circle r={R} fill="none" stroke={COLORS.surface2} strokeWidth="56" />
          <motion.circle r={R} fill="none" stroke={col} strokeWidth="56" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - Math.max(0, pct)) }} transition={{ delay: 0.3, duration: 1.6, ease: EASE }} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <Big color={col} size={190}>
            <Counter to={pct * 100} seconds={1.6} delay={0.3} suffix="%" decimals={0} />
          </Big>
          <div className="reel-mono" style={{ fontSize: 28, color: COLORS.mute, letterSpacing: '0.14em', marginTop: 8 }}>GROSS MARGIN</div>
        </div>
      </div>
      <Caption>
        {money(f.price)} price − {money(f.variableCost)} cost = <b style={{ color: COLORS.ink }}>{money(f.price - f.variableCost)}</b> per unit
      </Caption>
      <span style={{ display: 'none' }}>{ctx.theme.id}</span>
    </div>
  );
}

/* --------- revenue vs profit by monthly volumes ---------------------- */

function volumes(f: FinanceData) {
  return f.items.filter((i) => i.value > 0).map((i) => ({ ...i, rev: i.value * f.price, profit: profitAt(i.value, f.price, f.variableCost, f.fixedCost) }));
}

function RevenueProfit({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  const rows = volumes(f);
  const max = Math.max(1, ...rows.map((r) => r.rev));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 38 }}>
      {rows.map((r, i) => (
        <div key={r.id}>
          <div className="reel-font" style={{ fontSize: 40, fontWeight: 800, marginBottom: 10 }}>{r.label || `${fmtNum(r.value)} units / month`}</div>
          {[
            { k: 'Revenue', v: r.rev, c: COLORS.ink },
            { k: 'Profit', v: r.profit, c: r.profit >= 0 ? COLORS.green : COLORS.red },
          ].map((b, j) => (
            <div key={b.k} style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 10 }}>
              <span className="reel-mono" style={{ width: 150, fontSize: 26, color: COLORS.mute }}>{b.k.toUpperCase()}</span>
              <div style={{ flex: 1, height: 52, background: COLORS.surface }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${(Math.abs(b.v) / max) * 100}%` }} transition={{ delay: 0.3 + i * 0.35 + j * 0.15, duration: 1, ease: EASE }} style={{ height: '100%', background: b.c }} />
              </div>
              <span className="reel-mono" style={{ width: 190, textAlign: 'right', fontSize: 32, fontWeight: 700, color: b.c }}>{inrCompact(Math.round(b.v))}</span>
            </div>
          ))}
        </div>
      ))}
      {!rows.length && <Caption delay={0.2}>Add monthly volumes to compare revenue and profit.</Caption>}
      <span style={{ display: 'none' }}>{ctx.theme.id}</span>
    </div>
  );
}

/* --------- break-even: the hero graph --------------------------------- */

function BreakEvenViz({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  const be = breakEven(f.price, f.variableCost, f.fixedCost);
  const accent = ctx.theme.accent;
  if (!be.valid) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <Big color={COLORS.red} size={170}>NEVER</Big>
        <Caption delay={0.4}>
          At {money(f.price)} price and {money(f.variableCost)} variable cost there is no contribution per unit — you never break even.
        </Caption>
      </div>
    );
  }
  const W = 912;
  const H = 480;
  const xMax = Math.max(be.units * 1.7, be.units + 10, 10);
  const yMax = Math.max(xMax * f.price, f.fixedCost + xMax * f.variableCost) * 1.02;
  const X = (u: number) => (u / xMax) * W;
  const Y = (v: number) => H - (v / yMax) * H;
  const rev = `M ${X(0)} ${Y(0)} L ${X(xMax)} ${Y(xMax * f.price)}`;
  const cost = `M ${X(0)} ${Y(f.fixedCost)} L ${X(xMax)} ${Y(f.fixedCost + xMax * f.variableCost)}`;
  const bx = X(be.units);
  const by = Y(be.units * f.price);
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 30, flexWrap: 'wrap' }}>
        <div>
          <div className="reel-mono" style={{ fontSize: 30, letterSpacing: '0.16em', color: COLORS.mute, marginBottom: 6 }}>BREAK-EVEN</div>
          <Big color={accent} size={190}>
            <Counter to={be.units} seconds={1.8} delay={0.4} />
          </Big>
        </div>
        <div className="reel-font" style={{ fontSize: 40, fontWeight: 700, paddingBottom: 18, lineHeight: 1.1 }}>
          units
          <br />
          <span style={{ color: COLORS.mute, fontWeight: 500, fontSize: 36 }}>every month</span>
        </div>
      </div>
      <svg viewBox={`-10 -30 ${W + 70} ${H + 100}`} style={{ width: '100%', flex: 'none' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (
          <line key={p} x1="0" x2={W} y1={H * p} y2={H * p} stroke={COLORS.line} strokeWidth="2" />
        ))}
        {/* loss / profit zones */}
        <motion.path d={`M 0 ${Y(f.fixedCost)} L ${bx} ${by} L 0 ${Y(0)} Z`} fill={hexA(COLORS.red, 0.14)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} />
        <motion.path d={`M ${bx} ${by} L ${X(xMax)} ${Y(xMax * f.price)} L ${X(xMax)} ${Y(f.fixedCost + xMax * f.variableCost)} Z`} fill={hexA(COLORS.green, 0.16)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} />
        <motion.path d={cost} stroke={COLORS.red} strokeWidth="10" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3, duration: 1.4, ease: EASE }} />
        <motion.path d={rev} stroke={COLORS.green} strokeWidth="10" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 1.4, ease: EASE }} />
        <motion.line x1={bx} x2={bx} y1={by} y2={H} stroke={accent} strokeWidth="4" strokeDasharray="12 12" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.7 }} />
        <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.7, type: 'spring', stiffness: 260, damping: 12 }} style={{ transformOrigin: `${bx}px ${by}px` }}>
          <circle cx={bx} cy={by} r="26" fill={accent} stroke="#101114" strokeWidth="8" />
        </motion.g>
        <text x="8" y={H + 56} fill={COLORS.mute} fontSize="30" className="reel-mono">0 units</text>
        <text x={W} y={H + 56} fill={COLORS.mute} fontSize="30" textAnchor="end" className="reel-mono">{fmtNum(Math.round(xMax))} units</text>
        <text x={W - 8} y={Y(xMax * f.price) - 22} fill={COLORS.green} fontSize="34" fontWeight="800" textAnchor="end" className="reel-font">REVENUE</text>
        <text x={W - 8} y={Y(f.fixedCost + xMax * f.variableCost) + 50} fill={COLORS.red} fontSize="34" fontWeight="800" textAnchor="end" className="reel-font">TOTAL COST</text>
      </svg>
      <Caption delay={1.9} size={34}>
        {money(f.fixedCost)} fixed ÷ ({money(f.price)} − {money(f.variableCost)}) = <b style={{ color: COLORS.ink }}>{be.units} units</b> · {inrCompact(be.revenue)} revenue / month
      </Caption>
    </>
  );
}

/* --------- monthly sales target --------------------------------------- */

function SalesTarget({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  const units = unitsForTarget(f.price, f.variableCost, f.fixedCost, f.targetProfit);
  const accent = ctx.theme.accent;
  if (units === null) return <Caption delay={0.2}>No contribution per unit — this target is unreachable at this price.</Caption>;
  const perDay = units / 30;
  return (
    <>
      <div>
        <div className="reel-mono" style={{ fontSize: 30, letterSpacing: '0.16em', color: COLORS.mute, marginBottom: 6 }}>TO MAKE {inrCompact(f.targetProfit)} / MONTH</div>
        <Big color={accent} size={260}>
          <Counter to={units} seconds={1.8} delay={0.3} />
        </Big>
        <div className="reel-font" style={{ fontSize: 50, fontWeight: 700, marginTop: 8 }}>units to sell every month</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {[
          { k: 'PER DAY', v: perDay.toFixed(perDay < 10 ? 1 : 0), d: 1.2 },
          { k: 'REVENUE NEEDED', v: inrCompact(units * f.price), d: 1.4 },
        ].map((x) => (
          <motion.div key={x.k} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: x.d }} style={{ background: COLORS.surface, padding: '30px 34px', borderTop: `6px solid ${accent}` }}>
            <div className="reel-mono" style={{ fontSize: 26, color: COLORS.mute, letterSpacing: '0.14em' }}>{x.k}</div>
            <div className="reel-condensed" style={{ fontSize: 100, fontWeight: 900, lineHeight: 1.05 }}>{x.v}</div>
          </motion.div>
        ))}
      </div>
      <Caption delay={1.7}>
        ({money(f.fixedCost)} fixed + {money(f.targetProfit)} target) ÷ {money(f.price - f.variableCost)} per unit
      </Caption>
    </>
  );
}

/* --------- profit scenarios -------------------------------------------- */

function Scenarios({ f, ctx }: { f: FinanceData; ctx: SceneCtx }) {
  const rows = volumes(f);
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.profit)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
      {rows.map((r, i) => {
        const col = r.profit >= 0 ? COLORS.green : COLORS.red;
        return (
          <motion.div key={r.id} initial={{ opacity: 0, x: -50 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.3, duration: 0.5, ease: EASE }} style={{ background: COLORS.surface, padding: '28px 32px', borderLeft: `10px solid ${col}` }}>
            <div className="reel-font" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 46, fontWeight: 800 }}>{r.label || 'Scenario'}</span>
              <span className="reel-mono" style={{ fontSize: 30, color: COLORS.mute }}>{fmtNum(r.value)} units</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 14 }}>
              <div style={{ flex: 1, height: 36, background: COLORS.bg }}>
                <motion.div initial={{ width: 0 }} animate={{ width: `${(Math.abs(r.profit) / max) * 100}%` }} transition={{ delay: 0.5 + i * 0.3, duration: 1, ease: EASE }} style={{ height: '100%', background: col }} />
              </div>
              <span className="reel-condensed" style={{ fontSize: 76, fontWeight: 900, color: col, minWidth: 300, textAlign: 'right' }}>
                {r.profit >= 0 ? '+' : ''}
                {inrCompact(Math.round(r.profit))}
              </span>
            </div>
          </motion.div>
        );
      })}
      {!rows.length && <Caption delay={0.2}>Add scenarios (monthly units) to compare profit.</Caption>}
      <span style={{ display: 'none' }}>{ctx.theme.id}</span>
    </div>
  );
}
