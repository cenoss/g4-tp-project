import { createElement } from 'react';
import {
  AlertTriangle, ChevronDown, FileWarning, Inbox, Info, Leaf, Loader2, SearchX, ShieldCheck, Table2,
} from 'lucide-react';
import { cx } from '../lib/cx.js';
import { useI18n } from '../lib/i18n.jsx';

/** 3.1 Button: primary (one per region), secondary (default), ghost (dense rows, toolbars), link (in-flow text). */
export function Button({ variant = 'secondary', size = 'md', iconOnly = false, busy = false, as, className, children, ...rest }) {
  const props = {
    ...(as ? {} : { type: 'button' }),
    className: cx('btn', `btn-${size}`, `btn-${variant}`, iconOnly && 'btn-icon', busy && 'is-busy', className),
    'aria-busy': busy || undefined,
    ...rest,
  };
  return createElement(as ?? 'button', props, busy ? <Loader2 size={14} className="spin" aria-hidden /> : null, children);
}

/** 3.2 ToggleButton: a Button with aria-pressed; the On state is quiet (no ink fill). */
export function ToggleButton({ pressed, size = 'sm', className, children, ...rest }) {
  return <Button size={size} className={cx('btn-toggle', className)} aria-pressed={!!pressed} {...rest}>{children}</Button>;
}

/** 3.3 FilterChip: pill, ink fill when On. The only ink-filled toggle. */
export function FilterChip({ pressed, signal, count, className, children, ...rest }) {
  return (
    <button type="button" className={cx('chip', signal && `sig-${signal}`, className)} aria-pressed={!!pressed} {...rest}>
      {signal && <span className="sig-dot" aria-hidden />}
      {children}
      {count != null && <span className="count tnum">{count}</span>}
    </button>
  );
}

/** 3.4 SegmentedControl: one mode out of a set; the selected segment is raised. */
export function Segmented({ options, value, onChange, label, size = 'md', icon: Icon, className }) {
  return (
    <div className={cx('segmented', size === 'sm' && 'sm', className)} role="group" aria-label={label}>
      {Icon && <Icon size={14} className="segmented-icon" aria-hidden />}
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} aria-label={o.ariaLabel} title={o.title} onClick={() => onChange(o.value)}>
          {o.icon}{o.label}
        </button>
      ))}
    </div>
  );
}

const TAG_CLASS = { neutral: '', strong: 'tag-strong', id: 'tag-id', new: 'tag-new', warn: 'tag-warn', draft: 'tag-draft', good: 'tag-good', danger: 'tag-danger' };

/** 3.7 Tag: a static label. Never pill-shaped, never ink-filled, never pressable. */
export function Tag({ variant = 'neutral', sm = false, wrap = false, className, children, ...rest }) {
  return <span className={cx('tag', TAG_CLASS[variant], sm && 'sm', wrap && 'tag-wrap', className)} {...rest}>{children}</span>;
}

/** 3.11 Card. `accent` is a verdict key: a 4 px top bar in its colour (dashed for "none"). */
export function Card({ as: As = 'section', variant = 'default', accent, className, children, ...rest }) {
  const v = accent === undefined ? null : accent ?? 'none';
  return (
    <As
      className={cx(
        variant === 'default' && 'card', variant === 'inset' && 'card-inset', variant === 'tile' && 'card-tile', variant === 'interactive' && 'card card-link',
        v && v !== 'none' && `accent v-${v}`, v === 'none' && 'accent-dashed v-none', className,
      )}
      {...rest}
    >
      {children}
    </As>
  );
}

/** 3.12 Heading: nautical or plain title, with the plain-language subtitle inside the heading element. */
export function Heading({ level = 2, title, sub, className, ...rest }) {
  const H = `h${level}`;
  const size = { 1: 'text-pagetitle text-ink', 2: 'text-section text-ink', 3: 'text-card text-ink', 4: 'text-label font-semibold text-ink-2' }[level];
  return (
    <H className={cx(size, className)} {...rest}>
      <span>{title}</span>
      {sub && <span className="heading-sub">{sub}</span>}
    </H>
  );
}

/** PageHeader / SectionHeader / CardHeader: heading + description on the left, meta and actions right. */
export function Header({ level = 2, title, sub, desc, meta, action, className, id, tag }) {
  return (
    <header className={cx('flex flex-wrap items-start gap-x-3 gap-y-2', level === 1 ? 'mb-1' : 'mb-3', className)}>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          {tag}
          <Heading level={level} title={title} sub={sub} id={id} />
        </div>
        {desc && <p className={cx('desc mt-1.5 max-w-[72ch]', level === 1 ? 'text-body text-ink-2' : 'text-meta text-muted')}>{desc}</p>}
      </div>
      {(meta || action) && <div className="flex flex-wrap items-center gap-2">{meta}{action}</div>}
    </header>
  );
}

const STATE_ICON = { error: FileWarning, empty: Inbox, filtered: SearchX, quiet: Leaf, insufficient: Table2 };

/** 3.14 State: loading (static skeleton), error, empty, filtered, quiet, insufficient. `size="sm"` is an inline line. */
export function State({ kind = 'empty', size = 'md', children, action, role }) {
  const { t } = useI18n();
  const Icon = STATE_ICON[kind];
  if (kind === 'loading') {
    return (
      <div className="flex flex-col gap-3" role="status">
        <div className="skel h-4 w-2/3" /><div className="skel h-3.5 w-full" /><div className="skel h-3.5 w-5/6" /><div className="skel h-3.5 w-3/4" />
        <span className="sr-only">{children ?? t('loading')}</span>
      </div>
    );
  }
  if (size === 'sm') {
    return <p className={cx('state-sm inline-flex items-center gap-1.5', kind === 'quiet' && 'text-ink-2')}>{kind === 'quiet' && <Leaf size={16} className="text-good" aria-hidden />}{children}</p>;
  }
  return (
    <div className={cx('state', kind)} role={role}>
      {Icon && <Icon size={18} className={kind === 'error' ? 'text-danger' : 'text-muted'} aria-hidden />}
      <p>{children}</p>
      {action}
    </div>
  );
}

/** 3.13 Alert: integrity issues and rule breaches. Announced when it appears. */
export function Alert({ children }) {
  return <p className="alert" role="alert"><AlertTriangle size={16} aria-hidden /><span>{children}</span></p>;
}

/** 3.13 Notice: page banner, e.g. sample data. */
export function Notice({ children }) {
  return <div className="notice" role="note"><Info size={16} aria-hidden /><span>{children}</span></div>;
}

/** 3.13 Disclaimer: outside-view and one-reviewer notes. */
export function Disclaimer({ first = false, children }) {
  return <p className={cx('disclaimer', first && 'disclaimer-first')}><ShieldCheck size={14} aria-hidden />{children}</p>;
}

/** 3.13 Callout: an inline status in ink (a rating change is news, not a caution). */
export function Callout({ icon: Icon, children }) {
  return <span className="callout">{Icon && <Icon size={14} aria-hidden />}{children}</span>;
}

/** 3.19 Disclosure (HyperUI Details). */
export function Disclosure({ summary, children, className }) {
  return (
    <details className={cx('disclosure', className)}>
      <summary>{summary}<ChevronDown size={16} aria-hidden /></summary>
      <div className="disclosure-body">{children}</div>
    </details>
  );
}
