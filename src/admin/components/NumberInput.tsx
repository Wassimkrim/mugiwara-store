import React, { useEffect, useRef, useState } from 'react';

export interface NumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'defaultValue'> {
  value: number | null | undefined;
  onValueChange?: (val: number | null) => void;
  onCommit?: (val: number) => void | Promise<void>;
  allowNull?: boolean;
  allowDecimal?: boolean;
  emptyFallback?: number;
  min?: number;
  max?: number;
}

function normalizeDigits(str: string, allowDecimal: boolean): string {
  // Convert Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits to Western 0-9
  let out = str
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

  if (allowDecimal) {
    out = out.replace(/[,،٫]/g, '.');
    out = out.replace(/[^0-9.]/g, '');
    const firstDot = out.indexOf('.');
    if (firstDot !== -1) {
      out = out.slice(0, firstDot + 1) + out.slice(firstDot + 1).replace(/\./g, '');
    }
  } else {
    out = out.replace(/[^0-9]/g, '');
  }

  // Strip unnecessary leading zeros (e.g. "05" -> "5"), keeping single "0" and "0.x"
  out = out.replace(/^0+(?=\d)/, '');
  return out;
}

function toDisplay(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return String(val);
}

export default function NumberInput({
  value,
  onValueChange,
  onCommit,
  allowNull = false,
  allowDecimal = false,
  emptyFallback = 0,
  min,
  max,
  onBlur,
  onFocus,
  dir = 'ltr',
  inputMode,
  ...rest
}: NumberInputProps) {
  const [raw, setRaw] = useState<string>(() => toDisplay(value));
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (!isFocusedRef.current) {
      setRaw(toDisplay(value));
    }
  }, [value]);

  const clamp = (num: number): number => {
    let next = num;
    if (typeof min === 'number' && next < min) next = min;
    if (typeof max === 'number' && next > max) next = max;
    return next;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = normalizeDigits(e.target.value, allowDecimal);
    setRaw(cleaned);

    if (cleaned === '' || cleaned === '.') {
      onValueChange?.(allowNull ? null : emptyFallback);
      return;
    }

    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed)) {
      onValueChange?.(parsed);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    e.currentTarget.select();
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;

    if (raw === '' || raw === '.') {
      if (allowNull) {
        setRaw('');
        onValueChange?.(null);
      } else {
        const fallback = clamp(emptyFallback);
        setRaw(String(fallback));
        onValueChange?.(fallback);
        void onCommit?.(fallback);
      }
      onBlur?.(e);
      return;
    }

    const parsed = Number(raw);
    if (Number.isNaN(parsed)) {
      if (allowNull) {
        setRaw('');
        onValueChange?.(null);
      } else {
        const fallback = clamp(emptyFallback);
        setRaw(String(fallback));
        onValueChange?.(fallback);
        void onCommit?.(fallback);
      }
    } else {
      const finalVal = clamp(parsed);
      setRaw(String(finalVal));
      onValueChange?.(finalVal);
      void onCommit?.(finalVal);
    }

    onBlur?.(e);
  };

  return (
    <input
      {...rest}
      type="text"
      inputMode={inputMode ?? (allowDecimal ? 'decimal' : 'numeric')}
      dir={dir}
      value={raw}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
    />
  );
}
