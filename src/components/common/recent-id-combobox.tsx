import { Link } from '@tanstack/react-router';
import { ArrowUpRight, ChevronDown, Clock, CornerDownLeft } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

import type { RecentVisitItem } from '@/store/recent-history.store';

interface ComboboxOption {
  kind: 'recent' | 'custom';
  id: string;
  label?: string;
}

interface RecentIdComboboxProps {
  currentId: string;
  displayText?: string;
  items: RecentVisitItem[];
  onSelect: (id: string) => void;
  placeholder: string;
  heading: string;
  emptyText: string;
  browseAllTo: '/station' | '/networks';
  browseAllLabel: string;
  ariaLabel: string;
  chipClassName?: string;
  inputClassName?: string;
}

export const RecentIdCombobox = ({
  currentId,
  displayText,
  items,
  onSelect,
  placeholder,
  heading,
  emptyText,
  browseAllTo,
  browseAllLabel,
  ariaLabel,
  chipClassName,
  inputClassName,
}: RecentIdComboboxProps) => {
  const [open, setOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  // Up to 5 previous visits (excluding the currently viewed ID)
  const previousItems = useMemo(() => {
    const normalizedCurrent = currentId.trim().toLowerCase();
    return items.filter((item) => item.id.trim().toLowerCase() !== normalizedCurrent).slice(0, 5);
  }, [currentId, items]);

  const trimmedQuery = inputValue.trim();

  const filteredRecent = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) return previousItems;
    return previousItems.filter((item) => item.id.toLowerCase().includes(q) || (item.label?.toLowerCase().includes(q) ?? false));
  }, [previousItems, trimmedQuery]);

  const options = useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = filteredRecent.map((item) => ({
      kind: 'recent',
      id: item.id,
      label: item.label,
    }));

    const matchesExact = list.some((opt) => opt.id.toLowerCase() === trimmedQuery.toLowerCase());
    const isCurrent = trimmedQuery.toLowerCase() === currentId.trim().toLowerCase();

    if (trimmedQuery && !matchesExact && !isCurrent) {
      list.unshift({
        kind: 'custom',
        id: trimmedQuery,
      });
    }

    return list;
  }, [currentId, filteredRecent, trimmedQuery]);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex((prev) => {
      if (options.length === 0) return 0;
      return Math.min(prev, options.length - 1);
    });
  }, [options.length]);

  const handleOpen = () => {
    setInputValue('');
    setOpen(true);
  };

  const commitSelection = (rawId: string) => {
    const nextId = rawId.trim();
    setOpen(false);
    setInputValue('');
    if (!nextId) return;
    if (nextId.toLowerCase() === currentId.trim().toLowerCase()) return;
    onSelect(nextId);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab') {
      setOpen(false);
      setInputValue('');
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setInputValue('');
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (options.length > 0) {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (options.length > 0) {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const highlighted = options[activeIndex];
      if (highlighted) {
        commitSelection(highlighted.id);
      } else if (trimmedQuery) {
        commitSelection(trimmedQuery);
      }
    }
  };

  return (
    <Popover
      modal={false}
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setInputValue('');
      }}
    >
      <PopoverAnchor asChild>
        <div ref={anchorRef} className='inline-flex items-center'>
          {open ? (
            <input
              ref={inputRef}
              type='text'
              role='combobox'
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete='list'
              aria-label={ariaLabel}
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className={cn(
                'inline-flex h-6 w-36 rounded border border-ring bg-background px-1.5 py-0.5 font-mono text-xs font-medium text-foreground ring-2 ring-ring/25 outline-none placeholder:font-sans placeholder:font-normal placeholder:text-muted-foreground sm:w-44',
                inputClassName
              )}
            />
          ) : (
            <button
              type='button'
              onClick={handleOpen}
              aria-label={ariaLabel}
              title='Click to switch or type an ID'
              className={cn(
                'group inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-border/80 bg-muted/50 px-1.5 py-0.5 font-mono text-xs font-medium text-foreground transition-colors hover:border-border hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                chipClassName
              )}
            >
              <span className='max-w-40 truncate'>{displayText ?? currentId}</span>
              <ChevronDown className='size-3 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground' />
            </button>
          )}
        </div>
      </PopoverAnchor>

      <PopoverContent
        align='start'
        sideOffset={6}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => {
          if (anchorRef.current?.contains(e.target as Node)) {
            e.preventDefault();
          }
        }}
        onInteractOutside={(e) => {
          if (anchorRef.current?.contains(e.target as Node)) {
            e.preventDefault();
          }
        }}
        className='w-64 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg'
      >
        <div className='flex items-center gap-1.5 px-2 py-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase'>
          <Clock className='size-3 opacity-75' />
          <span>{heading}</span>
        </div>

        <ul id={listId} role='listbox' className='max-h-60 space-y-0.5 overflow-y-auto'>
          {options.length > 0 ? (
            options.map((opt, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <li key={`${opt.kind}-${opt.id}`} role='option' aria-selected={isHighlighted}>
                  <button
                    type='button'
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      // Prevent input blur before selection fires
                      e.preventDefault();
                      commitSelection(opt.id);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                      isHighlighted ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-accent/70'
                    )}
                  >
                    <div className='min-w-0 flex-1'>
                      {opt.kind === 'custom' ? (
                        <div className='flex items-center gap-1.5'>
                          <span className='text-muted-foreground'>Go to</span>
                          <span className='truncate font-mono font-semibold text-foreground'>{opt.id}</span>
                        </div>
                      ) : (
                        <>
                          <p className='truncate font-mono font-semibold text-foreground'>{opt.id}</p>
                          {opt.label && opt.label !== opt.id && <p className='truncate text-[11px] text-muted-foreground'>{opt.label}</p>}
                        </>
                      )}
                    </div>
                    {opt.kind === 'custom' ? (
                      <CornerDownLeft className='size-3.5 shrink-0 text-muted-foreground' />
                    ) : (
                      <ArrowUpRight
                        className={cn('size-3.5 shrink-0 text-muted-foreground transition-opacity', isHighlighted ? 'opacity-100' : 'opacity-40')}
                      />
                    )}
                  </button>
                </li>
              );
            })
          ) : (
            <li className='px-2 py-4 text-center text-[11px] text-muted-foreground'>{emptyText}</li>
          )}
        </ul>

        <div className='mt-1 border-t border-border/70 pt-1'>
          <Link
            to={browseAllTo}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setOpen(false);
              setInputValue('');
            }}
            className='flex items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
          >
            <span>{browseAllLabel}</span>
            <ArrowUpRight className='size-3' />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
};
