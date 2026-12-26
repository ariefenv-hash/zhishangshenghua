/** 与原 index.html 内联 SVG 逐值一致的图标组件 */
export function BackIcon() {
  return <svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5" /></svg>;
}
export function SoundIcon({ className = 'ic-on' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z" />
      <path d="M15.5 9c1 1 1.6 2 1.6 3s-.6 2-1.6 3" />
      <path d="M18 6.5c1.8 1.5 2.8 3.4 2.8 5.5s-1 4-2.8 5.5" />
    </svg>
  );
}
export function RotL() {
  return <svg viewBox="0 0 24 24"><path d="M7.5 5.6A7.3 7.3 0 1 1 4.7 12" /><path d="M7.5 2.2v3.6H3.9" /></svg>;
}
export function RotR() {
  return <svg viewBox="0 0 24 24"><path d="M16.5 5.6A7.3 7.3 0 1 0 19.3 12" /><path d="M16.5 2.2v3.6h3.6" /></svg>;
}
export function FlipIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M12 3v18" strokeDasharray="2.5 2.5" />
      <path d="M9.5 7 4 12l5.5 5V7Z" />
      <path d="M14.5 7 20 12l-5.5 5V7Z" fill="currentColor" fillOpacity=".18" />
    </svg>
  );
}
export function HintIcon() {
  return <svg viewBox="0 0 24 24"><path d="M9.5 18h5" /><path d="M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.8.6 1 1.3 1 2.1h5c0-.8.2-1.5 1-2.1A6 6 0 0 0 12 3Z" /></svg>;
}
export function RestartIcon() {
  return <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.9-6.2" /><path d="M17.3 2.6 17.5 6l-3.4.3" /></svg>;
}
export function DeleteIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M4.5 6.5h15" />
      <path d="M9 6.5V4.8c0-.7.6-1.3 1.3-1.3h3.4c.7 0 1.3.6 1.3 1.3v1.7" />
      <path d="M6.5 6.5 7.4 19c.1.9.8 1.5 1.7 1.5h5.8c.9 0 1.6-.6 1.7-1.5l.9-12.5" />
    </svg>
  );
}
export function ClearIcon() {
  return <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" /></svg>;
}
export function ExportIcon() {
  return <svg viewBox="0 0 24 24"><path d="M12 4v11" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M4.5 19.5h15" /></svg>;
}
