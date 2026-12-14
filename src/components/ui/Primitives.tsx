import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  AtSign,
  BadgeCheck,
  Battery,
  Bell,
  Box,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleDollarSign,
  Coins,
  Copy,
  Eye,
  Feather,
  Flower2,
  Gauge,
  Gift,
  Globe,
  Hand,
  HandCoins,
  Headphones,
  Heart,
  Home,
  Image as ImageIcon,
  Info,
  Layers,
  Lightbulb,
  Link2,
  MapPin,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  PackageCheck,
  Palette,
  PhoneCall,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Ruler,
  ScanLine,
  Search,
  Send,
  Settings,
  Share2,
  Shield,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Store,
  Sun,
  Timer,
  TrendingUp,
  Trophy,
  Upload,
  User,
  Users,
  Video,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { ORDER_SOURCES, ORDER_STATUS_META } from '../../data/seed';
import { useApp, useCopy } from '../../context/AppContext';
import type { OrderStatus, SourceType } from '../../types';
import {
  computeDropdownPosition,
  type DropdownPositionResult,
} from '../../utils/dropdownPosition';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

const ICON_MAP: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  zap: Zap,
  gauge: Gauge,
  timer: Timer,
  feather: Feather,
  palette: Palette,
  ruler: Ruler,
  hand: Hand,
  sun: Sun,
  box: Box,
  shield: Shield,
  home: Home,
  snowflake: Snowflake,
  eye: Eye,
  battery: Battery,
  wallet: Wallet,
  link: Link2,
  instagram: AtSign,
  video: Video,
  message: MessageCircle,
  globe: Globe,
  megaphone: Megaphone,
  users: Users,
  share: Share2,
  phoneCall: PhoneCall,
  badgeCheck: BadgeCheck,
  user: User,
  gift: Gift,
  headphones: Headphones,
  flower2: Flower2,
  coins: Coins,
  trophy: Trophy,
  lightbulb: Lightbulb,
  receipt: Receipt,
  packageCheck: PackageCheck,
  calendar: CalendarDays,
  camera: Camera,
  upload: Upload,
  qr: QrCode,
  scan: ScanLine,
  layers: Layers,
  store: Store,
  shoppingBag: ShoppingBag,
  refresh: RefreshCw,
  trending: TrendingUp,
  mouseClick: MousePointerClick,
  copy: Copy,
  dollar: CircleDollarSign,
  handCoins: HandCoins,
  send: Send,
  settings: Settings,
  rotate: RotateCcw,
  sparkle: Sparkles,
  image: ImageIcon,
  send2: Send,
  bell: Bell,
  info: Info,
  alert: CircleAlert,
  check: CircleCheck,
  heart: Heart,
  pin: MapPin,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  const Component = ICON_MAP[name] ?? Sparkles;
  return <Component className={cn('size-5', className)} strokeWidth={1.7} aria-hidden="true" />;
}

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={cn('reveal', visible && 'reveal-in', className)}
    >
      {children}
    </div>
  );
}

type ButtonVariant = 'primary' | 'ghost' | 'soft' | 'dark' | 'bare';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  block?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  block,
  className,
  children,
  ...rest
}: ButtonProps) {
  const sizeCls: Record<ButtonSize, string> = {
    sm: 'text-[0.8rem] px-3.5 py-2 gap-1.5',
    md: 'text-sm px-5 py-2.5 gap-2',
    lg: 'text-base px-6 py-3.5 gap-2.5',
  };
  const varCls: Record<ButtonVariant, string> = {
    primary: 'btn btn-primary',
    ghost: 'btn btn-ghost',
    soft: 'btn bg-lilac-soft text-orchid-deep hover:bg-lilac/50 border border-lilac/60',
    dark: 'btn bg-plum text-cream hover:bg-orchid-deep',
    bare: 'btn text-plum hover:text-orchid-deep',
  };

  return (
    <button
      className={cn(varCls[variant], sizeCls[size], block && 'w-full', 'cursor-pointer', className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export function CopyButton({
  text,
  label = 'نسخ',
  done = 'تم النسخ',
  size = 'sm',
  variant = 'ghost',
  className,
}: {
  text: string;
  label?: string;
  done?: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
}) {
  const { copy, copied } = useCopy();
  const isCopied = copied === text;

  return (
    <Button
      size={size}
      variant={isCopied ? 'soft' : variant}
      className={className}
      onClick={() => copy(text, isCopied ? undefined : 'تم النسخ إلى الحافظة')}
      icon={isCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
    >
      {isCopied ? done : label}
    </Button>
  );
}

export function Badge({
  children,
  tone = 'plum',
  className,
}: {
  children: React.ReactNode;
  tone?: 'plum' | 'ok' | 'gold' | 'warn' | 'neutral';
  className?: string;
}) {
  const toneCls: Record<'plum' | 'ok' | 'gold' | 'warn' | 'neutral', string> = {
    plum: 'bg-lilac-soft text-orchid-deep border-lilac/60',
    ok: 'bg-[#dff3e7] text-[#1f6b45] border-[#9bd7b6]/70',
    gold: 'bg-[#faf0d8] text-[#8a6616] border-[#e6cf95]',
    warn: 'bg-[#fbe4e9] text-[#a84a5f] border-[#eaa9b7]',
    neutral: 'bg-shell text-mist border-sand',
  };
  return <span className={cn('chip', toneCls[tone], className)}>{children}</span>;
}

export function Card({
  children,
  className,
  pad = true,
  hover = false,
  id,
}: {
  children: React.ReactNode;
  className?: string;
  pad?: boolean;
  hover?: boolean;
  id?: string;
}) {
  return (
    <div
      id={id}
      className={cn(
        'card',
        pad && 'p-4 sm:p-5',
        hover &&
          'transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] hover:border-lilac',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = 'cream',
  delta,
  onClick,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: string;
  tone?: 'cream' | 'plum' | 'sand' | 'gold';
  delta?: number;
  onClick?: () => void;
}) {
  const toneCls = {
    cream: 'bg-gradient-to-br from-white to-shell text-ink',
    plum: 'panel-dark text-cream',
    sand: 'bg-gradient-to-br from-sand/80 to-shell text-ink',
    gold: 'bg-gradient-to-br from-[#f7e9d2] to-shell text-ink',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative overflow-hidden rounded-xl2 border p-4 text-right transition duration-300',
        toneCls[tone],
        tone === 'plum' ? 'border-white/10' : 'border-sand',
        onClick && 'cursor-pointer hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'text-[0.78rem] font-medium leading-tight',
            tone === 'plum' ? 'text-cream/70' : 'text-mist',
          )}
        >
          {label}
        </span>
        <span
          className={cn(
            'grid size-9 place-items-center rounded-full transition group-hover:scale-110',
            tone === 'plum' ? 'bg-white/12 text-lilac' : 'bg-lilac-soft text-orchid-deep',
          )}
        >
          <Icon name={icon} className="size-[18px]" />
        </span>
      </div>
      <div className={cn('mt-2 font-display text-[1.45rem] leading-none tabular-nums', tone === 'plum' && 'text-cream')}>
        {value}
      </div>
      <div className="mt-2 flex items-center gap-2">
        {typeof delta === 'number' && (
          <span
            className={cn(
              'chip',
              delta >= 0 ? 'bg-[#dff3e7] text-[#1f6b45]' : 'bg-[#fbe4e9] text-[#a84a5f]',
            )}
          >
            <ArrowUpRight className={cn('size-3.5', delta < 0 && 'rotate-90')} />
            {Math.abs(delta)}٪
          </span>
        )}
        {hint && (
          <span className={cn('text-[0.7rem]', tone === 'plum' ? 'text-cream/60' : 'text-mist/80')}>
            {hint}
          </span>
        )}
      </div>
    </button>
  );
}

export function SectionHeading({
  overline,
  title,
  desc,
  action,
  className,
}: {
  overline?: string;
  title: string;
  desc?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="max-w-2xl">
        {overline && (
          <div className="mb-1.5 flex items-center gap-2 text-[0.7rem] font-semibold tracking-widest text-orchid">
            <span className="h-px w-6 bg-lilac" />
            {overline}
          </div>
        )}
        <h2 className="text-[1.5rem] leading-tight sm:text-[1.85rem]">{title}</h2>
        {desc && <p className="mt-1.5 text-[0.9rem] leading-relaxed text-mist">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ status, size = 'sm' }: { status: OrderStatus; size?: 'sm' | 'md' }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <span
      className={cn(
        'chip ring-1',
        meta.bg,
        meta.text,
        meta.ring,
        size === 'md' && 'px-3 py-1.5 text-[0.8rem]',
      )}
    >
      <span className="size-1.5 rounded-full" style={{ background: meta.dot }} />
      {meta.label}
    </span>
  );
}

export function SourceBadge({
  type,
  label,
  code,
}: {
  type: SourceType;
  label?: string;
  code?: string;
}) {
  const meta = ORDER_SOURCES[type];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-sand bg-white/80 px-2.5 py-1 text-[0.72rem] font-medium text-plum">
      <Icon name={meta.icon} className="size-3.5 text-orchid" />
      {meta.label}
      {code && <span className="mark text-[0.62rem] text-mist">{code}</span>}
      {label && <span className="hidden text-mist sm:inline">— {label}</span>}
    </span>
  );
}

export function Avatar({
  src,
  name,
  size = 40,
  ring = false,
}: {
  src?: string;
  name: string;
  size?: number;
  ring?: boolean;
}) {
  return (
    <span
      className={cn(
        'relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-lilac-soft to-sand font-display text-orchid-deep',
        ring && 'ring-2 ring-lilac ring-offset-2 ring-offset-cream',
      )}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {src ? (
        <img src={src} alt={name} loading="lazy" className="size-full object-cover" />
      ) : (
        name.trim().charAt(0)
      )}
    </span>
  );
}

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 flex items-center gap-1.5 text-[0.82rem] font-medium text-plum">
        {label}
        {required && <span className="text-orchid">*</span>}
        {hint && <span className="text-[0.7rem] font-normal text-mist/80">({hint})</span>}
      </span>
      {children}
      {error && (
        <span className="mt-1 flex items-center gap-1 text-[0.72rem] font-medium text-[#a84a5f]">
          <CircleAlert className="size-3.5" />
          {error}
        </span>
      )}
    </label>
  );
}

export function Input({
  error,
  className,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { error?: boolean }) {
  return <input className={cn('field', error && 'field-err', className)} {...rest} />;
}

interface ParsedSelectOption {
  value: string;
  label: string;
  disabled: boolean;
}

function extractNodeText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function collectSelectOptions(children: React.ReactNode): ParsedSelectOption[] {
  const list: ParsedSelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement<Record<string, unknown>>(child)) return;
    if (child.type === 'option') {
      const label = extractNodeText(child.props.children as React.ReactNode).trim();
      const rawValue = child.props.value;
      const value = rawValue !== undefined ? String(rawValue) : label;
      list.push({
        value,
        label: label || value,
        disabled: Boolean(child.props.disabled),
      });
    } else if (child.props?.children) {
      list.push(...collectSelectOptions(child.props.children as React.ReactNode));
    }
  });
  return list;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 767px)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isMobile;
}

export function Select({
  error,
  className,
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  id,
  name,
  'aria-label': ariaLabel,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  const isMobile = useIsMobileViewport();
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<DropdownPositionResult | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const options = useMemo(() => collectSelectOptions(children), [children]);
  const stringValue = value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : undefined;
  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === stringValue) ?? options[0] ?? null,
    [options, stringValue],
  );

  const updateMenuPosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const vv = window.visualViewport;
    const vpWidth = vv?.width ?? window.innerWidth;
    const vpHeight = vv?.height ?? window.innerHeight;
    const offsetLeft = vv?.offsetLeft ?? 0;
    const offsetTop = vv?.offsetTop ?? 0;
    const isRtl =
      window.getComputedStyle(el).direction === 'rtl' ||
      document.documentElement.dir === 'rtl';

    setMenuPos(
      computeDropdownPosition({
        triggerRect: rect,
        viewport: {
          width: vpWidth,
          height: vpHeight,
          offsetLeft,
          offsetTop,
          layoutHeight: window.innerHeight,
        },
        optionsCount: options.length,
        rtl: isRtl,
      }),
    );
  }, [options.length]);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      updateMenuPosition();
      raf2 = window.requestAnimationFrame(updateMenuPosition);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onViewportChange = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updateMenuPosition();
    };

    window.addEventListener('resize', onViewportChange, { passive: true });
    window.addEventListener('scroll', onViewportChange, { capture: true, passive: true });
    window.visualViewport?.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('scroll', onViewportChange);
    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
      window.visualViewport?.removeEventListener('scroll', onViewportChange);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, updateMenuPosition]);

  useEffect(() => {
    if (!open || !menuRef.current || !selectedOption) return;
    const container = menuRef.current;
    const activeItem = container.querySelector<HTMLElement>('[data-selected="true"]');
    if (!activeItem) return;
    const itemTop = activeItem.offsetTop;
    const itemBottom = itemTop + activeItem.offsetHeight;
    if (itemTop < container.scrollTop) {
      container.scrollTop = Math.max(0, itemTop - 6);
    } else if (itemBottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = itemBottom - container.clientHeight + 6;
    }
  }, [open, selectedOption]);

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  if (!isMobile) {
    return (
      <div className="relative max-w-full">
        <select
          id={id}
          name={name}
          value={value}
          defaultValue={defaultValue}
          onChange={onChange}
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn('field appearance-none pl-9', error && 'field-err', className)}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-orchid" />
      </div>
    );
  }

  const handleSelectOption = (nextValue: string) => {
    setOpen(false);
    if (onChange) {
      onChange({
        target: { value: nextValue, name: name ?? '' },
        currentTarget: { value: nextValue, name: name ?? '' },
      } as React.ChangeEvent<HTMLSelectElement>);
    }
  };

  return (
    <div className="relative w-full min-w-0 max-w-full">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (disabled) return;
          setOpen((prev) => !prev);
        }}
        className={cn(
          'field flex min-w-0 max-w-full cursor-pointer items-center justify-between gap-2 pl-9 text-right disabled:cursor-not-allowed disabled:opacity-60',
          error && 'field-err',
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate text-right">
          {selectedOption?.label || 'اختاري...'}
        </span>
      </button>
      <ChevronDown
        className={cn(
          'pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-orchid transition-transform duration-200',
          open && 'rotate-180',
        )}
      />

      {open &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
            <div
              className="fixed inset-0 z-[119] bg-transparent"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
            />
            <div
              ref={menuRef}
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              style={{
                left: menuPos.left,
                width: menuPos.width,
                maxHeight: menuPos.maxHeight,
                ...(menuPos.placement === 'top'
                  ? { bottom: menuPos.bottom }
                  : { top: menuPos.top }),
              }}
              className={cn(
                'fixed z-[120] overflow-y-auto overflow-x-hidden rounded-xl border border-sand bg-cream/98 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur-xl',
                menuPos.placement === 'top' ? 'origin-bottom' : 'origin-top',
              )}
            >
              {options.map((opt, idx) => {
                const isSelected = selectedOption?.value === opt.value;
                return (
                  <button
                    key={`${opt.value}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-selected={isSelected ? 'true' : undefined}
                    disabled={opt.disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (opt.disabled) return;
                      handleSelectOption(opt.value);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-right text-[0.84rem] transition disabled:cursor-not-allowed disabled:opacity-45',
                      isSelected
                        ? 'bg-lilac-soft font-semibold text-orchid-deep'
                        : 'text-plum hover:bg-shell active:bg-shell',
                    )}
                  >
                    <span className="min-w-0 flex-1 break-words text-right leading-snug">
                      {opt.label}
                    </span>
                    {isSelected && <Check className="size-4 shrink-0 text-orchid-deep" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export function Textarea({
  error,
  className,
  ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return <textarea className={cn('field min-h-24 resize-y', error && 'field-err', className)} {...rest} />;
}

export function FilterTabs({
  value,
  onChange,
  options,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string; count?: number }>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'no-bar flex gap-1.5 overflow-x-auto rounded-full border border-sand bg-white/70 p-1.5',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[0.78rem] font-semibold whitespace-nowrap transition',
            value === option.value
              ? 'bg-gradient-to-l from-orchid-deep to-orchid text-white shadow-[0_8px_18px_-10px_rgba(86,61,120,.9)]'
              : 'text-mist hover:bg-shell hover:text-plum',
          )}
        >
          {option.label}
          {typeof option.count === 'number' && (
            <span
              className={cn(
                'mr-1.5 tabular-nums',
                value === option.value ? 'text-white/75' : 'text-mist/70',
              )}
            >
              {option.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({
  value,
  tone = 'orchid',
  height = 10,
  label,
}: {
  value: number;
  tone?: 'orchid' | 'gold' | 'green';
  height?: number;
  label?: string;
}) {
  const fills = {
    orchid: 'from-orchid-deep via-orchid to-lilac',
    gold: 'from-[#a2791f] via-[#c8a97e] to-[#e6cf95]',
    green: 'from-[#1f6b45] via-[#2f7d68] to-[#9bd7b6]',
  };

  return (
    <div className="w-full">
      <div
        className="relative w-full overflow-hidden rounded-full bg-sand/70 ring-1 ring-inset ring-sand-deep/40"
        style={{ height }}
      >
        <div
          className={cn(
            'h-full rounded-full bg-gradient-to-l transition-[width] duration-700 ease-out',
            fills[tone],
          )}
          style={{ width: `${Math.min(100, Math.max(2, value))}%` }}
        />
      </div>
      {label && <p className="mt-1.5 text-[0.72rem] text-mist">{label}</p>}
    </div>
  );
}

export function EmptyState({
  text,
  icon = 'layers',
  action,
}: {
  text: string;
  icon?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl2 border border-dashed border-sand-deep bg-white/50 px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-shell text-orchid">
        <Icon name={icon} className="size-6" />
      </span>
      <p className="text-[0.85rem] text-mist">{text}</p>
      {action}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-plum/40 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'pop relative flex max-h-[90dvh] w-full max-w-full flex-col overflow-hidden rounded-t-xl3 border border-sand bg-cream shadow-[var(--shadow-lift)] sm:max-h-[88vh] sm:rounded-xl2',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="z-10 flex shrink-0 items-start justify-between gap-3 border-b border-sand/80 bg-cream/95 px-4 py-3.5 backdrop-blur sm:gap-4 sm:px-5 sm:py-4">
          <div className="min-w-0 flex-1">
            <h3 className="break-words text-base leading-tight sm:text-lg">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 break-words text-[0.76rem] text-mist sm:text-[0.78rem]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="shrink-0 cursor-pointer rounded-full border border-sand bg-white p-2 text-mist transition hover:rotate-90 hover:text-orchid"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-5">
          {children}
        </div>
        {footer && (
          <div className="z-10 max-h-[34dvh] shrink-0 overflow-y-auto border-t border-sand/80 bg-cream/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:max-h-none sm:overflow-visible sm:px-5 sm:py-3 sm:pb-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ToastStack() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-[100] flex w-[min(92vw,26rem)] max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-col gap-2 sm:bottom-6">
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            'rise pointer-events-auto flex max-w-full items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-[0.8rem] font-medium shadow-[var(--shadow-lift)] backdrop-blur sm:rounded-full',
            item.kind === 'warn'
              ? 'border-[#eaa9b7] bg-[#fbe4e9]/95 text-[#8d3c50]'
              : item.kind === 'info'
                ? 'border-lilac bg-white/95 text-plum'
                : 'border-[#9bd7b6] bg-[#dff3e7]/95 text-[#1f6b45]',
          )}
        >
          <Icon
            name={item.kind === 'warn' ? 'alert' : item.kind === 'info' ? 'info' : 'check'}
            className="size-4 shrink-0"
          />
          <span className="min-w-0 break-words">{item.text}</span>
        </div>
      ))}
    </div>
  );
}

export function KeyValueRow({
  k,
  v,
  tone,
}: {
  k: string;
  v: React.ReactNode;
  tone?: 'dark';
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-sand/80 py-2 last:border-0">
      <span className={cn('text-[0.78rem]', tone === 'dark' ? 'text-cream/60' : 'text-mist')}>
        {k}
      </span>
      <span
        className={cn(
          'text-[0.85rem] font-semibold tabular-nums',
          tone === 'dark' ? 'text-cream' : 'text-plum',
        )}
      >
        {v}
      </span>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'بحث',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative flex-1">
      <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mist" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="field pr-9"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-mist hover:bg-shell"
          aria-label="مسح"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function Accordion({
  items,
  defaultOpenIndex = 0,
}: {
  items: Array<{ q: string; a: string }>;
  defaultOpenIndex?: number | null;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(defaultOpenIndex);

  return (
    <div className="divide-y divide-sand/80">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="flex w-full cursor-pointer items-center justify-between gap-3 py-3.5 text-right"
            >
              <span className="text-[0.88rem] font-semibold text-plum">{item.q}</span>
              <ChevronDown
                className={cn(
                  'size-4 shrink-0 text-orchid transition-transform duration-300',
                  isOpen && 'rotate-180',
                )}
              />
            </button>
            <div
              className={cn(
                'grid transition-all duration-300',
                isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
              )}
            >
              <div className="overflow-hidden">
                <p className="pb-4 text-[0.82rem] leading-relaxed text-mist">{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
