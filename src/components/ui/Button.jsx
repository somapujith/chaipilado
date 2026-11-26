import { Link } from 'react-router-dom';

/**
 * <Button>                       -> <button>
 * <Button to="/signup">          -> router <Link>
 * <Button href="https://…">      -> <a>
 * variant: 'primary'(default) | 'dark' | 'white' | 'kulhad' | 'ghost';  size: 'sm' | 'md' | 'lg';  block
 */
export default function Button({ variant = 'primary', size = 'md', block, to, href, className = '', children, type = 'button', ...rest }) {
  const cls = [
    'btn',
    variant !== 'primary' && `btn--${variant}`,
    size !== 'md' && `btn--${size}`,
    block && 'btn--block',
    className,
  ].filter(Boolean).join(' ');
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>;
  if (href) return <a href={href} className={cls} {...rest}>{children}</a>;
  return <button type={type} className={cls} {...rest}>{children}</button>;
}
