// Shared "hands full" choice for every world that uses the shared engine (Mesk, garden; owner directive 14 Dec, section 10).
// When the teacher holds an item and the child touches another one, nothing is replaced or lost silently:
// the child chooses to put the held item down, to put it in the bag (only where the bag is visible
// and complete), or to cancel. Ownership stays the engine's: this only calls w.placeAt / w.putInBag / w.tap, the same calls the child UI makes.
const inBox = (x, y, b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
const nameOf = (i, names) => (names && names[i.id]) || String(i.name || '').replace(/\s*\(TEMP\)\s*/g, '').trim() || 'الغرض';

export function itemAt(w, x, y) {
  const room = w.state.room;
  return [...w.items.values()].find((i) => i.visible && i.room === room && !['carried', 'bag'].includes(i.where.kind) && i.box && inBox(x, y, i.box)) || null;
}

export function createHandsSwap({ w, host, bagOption = () => false, names = null, tell = () => {} }) {
  const box = document.createElement('div');
  box.dir = 'rtl'; box.hidden = true; box.dataset.role = 'hands-swap';
  box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:10000;background:#2d2346;color:#fff;border:2px solid #e9def5;border-radius:14px;padding:12px 14px;font:18px system-ui,sans-serif;max-width:92vw;box-shadow:0 6px 24px rgba(0,0,0,.45);text-align:center';
  const q = document.createElement('div'); q.style.cssText = 'margin-bottom:10px;line-height:1.5';
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center';
  const btn = (role) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.choice = role; b.style.cssText = 'min-height:52px;padding:6px 16px;border-radius:10px;border:2px solid #e9def5;background:#584176;color:#fff;font:inherit;touch-action:manipulation'; return b; };
  const bDown = btn('down'), bBag = btn('bag'), bNo = btn('cancel'); bNo.textContent = 'إلغاء';
  row.append(bDown, bBag, bNo); box.append(q, row); (host || document.body).appendChild(box);
  let pending = null, floor = null, putting = false;
  const log = (window.__handsSwapLog = window.__handsSwapLog || []);
  const close = () => { box.hidden = true; pending = null; floor = null; putting = false; bNo.disabled = false; };
  const idle = () => !window.__bagAnim && !w.state.busy && !w.state.pending && !w.teacher?.state.moving && (!w.state.elev || w.state.elev.phase === 'idle');
  const same = p => p && w.state.room === p.room && (w.state.held?.id ?? w.state.carried?.[0]) === p.held;
  w.on?.('room', close);
  w.on?.('item', e => { if (floor && e.id === floor.held && e.placed === 'floor') { close(); tell('وُضع الغرض. المس الغرض الآخر لالتقاطه.'); } });
  bDown.onclick = () => {
    const p = pending; close(); if (!same(p) || !idle() || w.supportsFloorPlacement !== true) return;
    floor = p; box.hidden = false; bDown.hidden = bBag.hidden = true;
    q.textContent = 'المس مكانًا فارغًا على الأرض، ثم المس الغرض الآخر.'; tell(q.textContent);
  };
  bBag.onclick = () => {
    const p = pending; close(); if (!same(p) || !idle() || !bagOption()) return;
    const r = w.putInBag(); log.push(['bag', !!r?.ok, r?.reason]);
    tell(r?.ok ? 'المس الغرض الآخر بعد وضع الغرض في الحقيبة.' : 'تعذر وضع الغرض في الحقيبة.');
  };
  bNo.onclick = () => { if (putting) return; log.push(['cancel']); close(); tell('بقي الغرض في يد المعلم.'); };
  return {
    el: box,
    isOpen: () => !!pending && !box.hidden,
    isChoosingFloor: () => !!floor,
    // Returns true when the touch was a "hands full" touch on another item: the choice is shown and the caller must not tap the world.
    offer(x, y) {
      if (floor) {
        const p = floor;
        if (!same(p) && !putting) { close(); return true; }
        if (putting || !idle()) return true;
        putting = bNo.disabled = true;
        const failed = () => { putting = bNo.disabled = false; tell('اختر مكانًا فارغًا على الأرض.'); };
        const r = w.placeAt(x, y, result => { if (floor === p && !result?.ok) failed(); }, { floorOnly: true });
        log.push(['floor', !!r?.ok, r?.reason]);
        if (!r?.ok) failed();
        return true;
      }
      const held = w.state.carried && w.state.carried[0]; if (!held) return false;
      const it = itemAt(w, x, y); if (!it || it.id === held) return false;
      if (!idle()) return true;
      const h = w.items.get(held); pending = { id: it.id, held, room: w.state.room };
      q.textContent = 'المعلم يحمل «' + nameOf(h, names) + '». ماذا نفعل ليلتقط «' + nameOf(it, names) + '»؟';
      bDown.hidden = w.supportsFloorPlacement !== true;
      bDown.textContent = 'ضع «' + nameOf(h, names) + '» على الأرض';
      const bagOk = !!bagOption(); bBag.hidden = !bagOk; if (bagOk) bBag.textContent = 'ضع «' + nameOf(h, names) + '» في الحقيبة';
      box.hidden = false; log.push(['offer', held, it.id, bagOk]); return true;
    },
    close,
  };
}
