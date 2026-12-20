import React, { useEffect, useRef, useState } from 'react';
import type { ColorPreset } from '../../shared/colors';

interface ColorPickerProps {
  value: string;
  presets: ColorPreset[];
  title?: string;
  onChange: (hex: string) => void;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
  value,
  presets,
  title = 'Pick color',
  onChange
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="color-picker-wrap" ref={wrapRef}>
      <button
        type="button"
        className="color-trigger"
        title={title}
        aria-label={title}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="color-swatch-dot" style={{ backgroundColor: value }} />
      </button>

      {open && (
        <div className="color-popover">
          <div className="color-grid">
            {presets.map((preset) => (
              <button
                key={preset.hex}
                type="button"
                className={`color-option ${value.toLowerCase() === preset.hex.toLowerCase() ? 'is-selected' : ''}`}
                style={{ backgroundColor: preset.hex }}
                title={preset.name}
                aria-label={preset.name}
                onClick={() => {
                  onChange(preset.hex);
                  setOpen(false);
                }}
              />
            ))}
          </div>
          <label className="color-custom-row">
            <span>Custom</span>
            <input
              type="color"
              className="color-custom-input"
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
          </label>
        </div>
      )}
    </div>
  );
};
