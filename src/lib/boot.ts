/** 起動表示（index.html の #boot）を、データが揃ったら静かに外す。最低 360ms は見せる（点滅に見せない） */
export function finishBoot() {
  const el = document.getElementById('boot');
  if (!el || el.dataset.done) return;
  el.dataset.done = '1';
  const wait = Math.max(0, 360 - performance.now());
  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 420);
  }, wait);
}
