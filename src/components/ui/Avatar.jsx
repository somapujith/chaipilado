/**
 * Renders a creator avatar: { kind:'emoji', emoji, bg } | { kind:'image', dataUrl }.
 * `decorative` hides it from assistive tech — use it when the creator's name is already next to the avatar
 * (cards, links), so screen readers don't announce "Priya's avatar Priya …".
 */
export default function Avatar({ avatar, name = '', size = 48, className = '', decorative = false }) {
  const style = { width: size, height: size, fontSize: size * 0.5 };
  const labelled = !decorative && !!name;
  if (avatar?.kind === 'image' && avatar.dataUrl) {
    return (
      <span className={`avatar ${className}`} style={style} aria-hidden={labelled ? undefined : true}>
        <img src={avatar.dataUrl} alt={labelled ? `${name}'s avatar` : ''} width={size} height={size} />
      </span>
    );
  }
  return (
    <span
      className={`avatar ${className}`}
      style={{ ...style, background: avatar?.bg || 'var(--marigold-500)' }}
      role={labelled ? 'img' : undefined}
      aria-label={labelled ? `${name}'s avatar` : undefined}
      aria-hidden={labelled ? undefined : true}
    >
      {avatar?.emoji || (name ? name[0].toUpperCase() : '☕')}
    </span>
  );
}
