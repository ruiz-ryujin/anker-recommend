/** 接客ナビのマーク：青の角丸に白い吹き出し（接客）と、中にチェック（決まる）。アイコン・起動画面と同じ形 */
export function AppMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="112" fill="#1262E0" />
      <path d="M150 128h212a46 46 0 0 1 46 46v128a46 46 0 0 1-46 46H246l-78 58v-58h-18a46 46 0 0 1-46-46V174a46 46 0 0 1 46-46z" fill="none" stroke="#fff" strokeWidth="28" strokeLinejoin="round" />
      <path d="M190 240l44 42 90-90" fill="none" stroke="#fff" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
