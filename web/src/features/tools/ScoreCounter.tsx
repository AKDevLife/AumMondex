import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useVip } from '../../app/vipState';
import { playFanfare } from '../../app/sound';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Input } from '../../ui/Field';
import { EmptyState } from '../../ui/States';
import { useToast } from '../../ui/Toast';
import s from './ScoreCounter.module.css';

interface Player { key: number; name: string; score: number }
const STEPS = [1, 5, 10];
/** VIP: a color per player (readable with white text). */
const PLAYER_COLORS = ['#2563eb', '#dc2626', '#059669', '#9333ea', '#c2410c', '#0e7490', '#be185d', '#4d7c0f'];

/** "นับคะแนน": add players, tap +/− to keep score. Kept in memory only (nothing stored). */
export function ScoreCounter() {
  const toast = useToast();
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, setName] = useState('');
  const [preset, setPreset] = useState(1);
  const [custom, setCustom] = useState('');
  const customN = Number(custom);
  const customOk = custom.trim() !== '' && Number.isInteger(customN) && customN > 0 && customN <= 100000;
  const step = customOk ? customN : preset;
  const nextKey = useRef(1);
  const nameRef = useRef<HTMLInputElement>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (players.some((p) => p.name === n)) { toast('มีชื่อนี้แล้ว', 'error'); return; }
    setPlayers((ps) => [...ps, { key: nextKey.current++, name: n, score: 0 }]);
    setName('');
    nameRef.current?.focus();
  };
  const bump = (key: number, d: number) => setPlayers((ps) => ps.map((p) => (p.key === key ? { ...p, score: p.score + d } : p)));
  const remove = (key: number) => setPlayers((ps) => ps.filter((p) => p.key !== key));
  const [confirmReset, setConfirmReset] = useState(false);
  const resetScores = () => setPlayers((ps) => ps.map((p) => ({ ...p, score: 0 })));
  const top = players.length > 1 ? Math.max(...players.map((p) => p.score)) : NaN;
  const leaders = players.filter((p) => p.score === top);
  const vip = useVip().has('score');
  // VIP: short fanfare when someone takes the lead alone.
  const soleLeader = leaders.length === 1 && players.length > 1 ? leaders[0]!.key : null;
  const prevLeader = useRef<number | null>(null);
  useEffect(() => {
    if (vip && soleLeader !== null && soleLeader !== prevLeader.current && top > 0) playFanfare();
    prevLeader.current = soleLeader;
  }, [vip, soleLeader, top]);
  const board = useRef<HTMLElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => { const on = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', on); return () => document.removeEventListener('fullscreenchange', on); }, []);
  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void board.current?.requestFullscreen?.(); };

  return (
    <div className={s.wrap}>
      <Card as="section" aria-label="เพิ่มผู้เล่น">
        <form className={s.addRow} onSubmit={add}>
          <Input ref={nameRef} label="ชื่อผู้เล่น" hideLabel placeholder="พิมพ์ชื่อแล้วกดเพิ่ม" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
          <Button type="submit" icon="plus" disabled={!name.trim()}>เพิ่มคน</Button>
        </form>
        <div className={s.steps} role="group" aria-label="บวกลบทีละ">
          <span className={s.stepLabel}>กดทีละ</span>
          {STEPS.map((n) => <button key={n} type="button" className={s.step} aria-pressed={!customOk && preset === n} onClick={() => { setPreset(n); setCustom(''); }}>{n}</button>)}
          <input className={[s.custom, customOk ? s.customOn : ''].join(' ')} type="text" inputMode="numeric" placeholder="กรอกเอง" aria-label="กดทีละ (กรอกเอง)"
            value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^\d]/g, '').slice(0, 6))} />
        </div>
      </Card>

      <section ref={board} className={[s.board, full ? s.full : ''].join(' ')} aria-labelledby="sc-title">
      <Card as="div">
        <div className={s.head}>
          <h2 id="sc-title" className={s.title}>คะแนน</h2>
          <div className={s.headActions}>
            {vip && typeof document !== 'undefined' && document.fullscreenEnabled && <Button size="sm" variant="ghost" onClick={toggleFull}>{full ? 'ออกจากเต็มจอ' : '⛶ เต็มจอ'}</Button>}
            <Button size="sm" variant="danger" icon="reset" onClick={() => setConfirmReset(true)} disabled={!players.some((p) => p.score !== 0)}>รีเซ็ตคะแนน</Button>
          </div>
        </div>
        {!vip && <p className={s.vipHint}>👑 VIP: สีประจำผู้เล่น เสียงตอนขึ้นนำ และโหมดเต็มจอ — <a href="/vip?join=1">ดู VIP</a></p>}
        {!players.length ? <EmptyState icon="🏆" title="เพิ่มชื่อผู้เล่นเพื่อเริ่มนับคะแนน" /> : (
          <ul className={s.list} aria-label="ผู้เล่น">
            {players.map((p, i) => {
              const lead = leaders.length < players.length && leaders.includes(p);
              const color = vip ? { '--player': PLAYER_COLORS[i % PLAYER_COLORS.length] } as CSSProperties : undefined;
              return (
                <li key={p.key} className={[s.row, lead ? s.lead : '', vip ? s.colored : ''].join(' ')} style={color}>
                  <div className={s.who}>
                    <span className={s.name}>{lead && <span aria-label="นำ">👑 </span>}{p.name}</span>
                    <button type="button" className={s.remove} onClick={() => remove(p.key)} aria-label={`ลบ ${p.name}`}>×</button>
                  </div>
                  <div className={s.ctrl}>
                    <button type="button" className={s.minus} onClick={() => bump(p.key, -step)} aria-label={`ลบคะแนน ${p.name}`}>−{step > 1 ? step : ''}</button>
                    <output className={s.score} aria-label={`คะแนน ${p.name}`}>{p.score}</output>
                    <button type="button" className={s.plus} onClick={() => bump(p.key, step)} aria-label={`เพิ่มคะแนน ${p.name}`}>+{step > 1 ? step : ''}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      </section>
      <ConfirmDialog open={confirmReset} title="รีเซ็ตคะแนนทั้งหมด?" confirmLabel="รีเซ็ต" onConfirm={resetScores} onCancel={() => setConfirmReset(false)}>
        คะแนนของผู้เล่นทุกคนจะกลับเป็น 0 (รายชื่อผู้เล่นยังอยู่)
      </ConfirmDialog>
    </div>
  );
}
