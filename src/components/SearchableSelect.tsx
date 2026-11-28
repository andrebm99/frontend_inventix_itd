import { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown, Check, X } from 'lucide-react';

export interface SearchableOption {
  value: string;
  label: string;
  subtitle?: string;
}

interface SearchableSelectProps {
  options: SearchableOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  placeholder?: string;
  allOptionLabel?: string;
  disabled?: boolean;
}

/**
 * Combobox escribible directamente:
 * El select es literalmente un <input> donde el usuario escribe de forma inmediata.
 * Al hacer click o enfocar, si es necesario borra o permite escribir desde cero.
 * Despliega la lista filtrada directamente debajo mientras se escribe.
 */
export function SearchableSelect({
  options,
  selectedValue,
  onSelect,
  placeholder = 'Todas las categorías',
  allOptionLabel = 'Todas las categorías',
  disabled = false,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [textValue, setTextValue] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === selectedValue),
    [options, selectedValue]
  );

  // Sincronizar el texto del input cuando cambia la selección externa o cuando está cerrado
  useEffect(() => {
    if (!isOpen) {
      if (selectedOption) {
        setTextValue(selectedOption.label);
      } else if (selectedValue === 'Todos' || !selectedValue) {
        setTextValue('');
      }
    }
  }, [selectedOption, selectedValue, isOpen]);

  // Filtrar las opciones según el texto que el usuario está escribiendo directamente en el input
  const filteredOptions = useMemo(() => {
    if (!textValue.trim()) return options;
    const q = textValue.toLowerCase().trim();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.subtitle && opt.subtitle.toLowerCase().includes(q))
    );
  }, [options, textValue]);

  // Cerrar al hacer click fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        // Al salir, restaurar el texto de la opción seleccionada si la hay
        if (selectedOption) {
          setTextValue(selectedOption.label);
        } else {
          setTextValue('');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedOption]);

  const handleFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    // Como pidió el usuario: empezar en vacío para escribir directamente y filtrar
    setTextValue('');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTextValue(e.target.value);
    if (!isOpen) setIsOpen(true);
  };

  const handleSelectOption = (optValue: string) => {
    onSelect(optValue);
    setIsOpen(false);
    const chosen = options.find((o) => o.value === optValue);
    if (chosen) {
      setTextValue(chosen.label);
    } else {
      setTextValue('');
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect('Todos');
    setTextValue('');
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const toggleDropdown = () => {
    if (disabled) return;
    if (isOpen) {
      setIsOpen(false);
      if (selectedOption) setTextValue(selectedOption.label);
      else setTextValue('');
    } else {
      inputRef.current?.focus();
    }
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
      }}
    >
      {/* El select ES literalmente el input escribible */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          backgroundColor: '#ffffff',
          border: isOpen ? '1px solid #3b82f6' : '1px solid #cbd5e1',
          borderRadius: '6px',
          boxShadow: isOpen ? '0 0 0 2px rgba(59, 130, 246, 0.15)' : '0 1px 2px rgba(0,0,0,0.03)',
          transition: 'all 0.15s ease',
          paddingRight: '8px',
          minHeight: '38px',
        }}
      >
        <input
          ref={inputRef}
          type="text"
          disabled={disabled}
          value={textValue}
          onFocus={handleFocus}
          onChange={handleChange}
          placeholder={selectedOption ? selectedOption.label : placeholder}
          style={{
            width: '100%',
            height: '36px',
            border: 'none',
            outline: 'none',
            backgroundColor: 'transparent',
            padding: '0.45rem 0.75rem',
            fontSize: '0.875rem',
            color: '#0f172a',
            fontWeight: selectedOption && !isOpen ? 500 : 400,
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
          {(textValue || (selectedValue && selectedValue !== 'Todos')) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Limpiar filtro"
              style={{
                background: 'none',
                border: 'none',
                padding: '2px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                color: '#94a3b8',
              }}
            >
              <X size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={toggleDropdown}
            aria-label="Alternar menú"
            style={{
              background: 'none',
              border: 'none',
              padding: '2px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              color: '#64748b',
            }}
          >
            <ChevronDown
              size={15}
              style={{
                transform: isOpen ? 'rotate(180deg)' : 'none',
                transition: 'transform 0.15s ease',
              }}
            />
          </button>
        </div>
      </div>

      {/* Lista desplegable de opciones directamente debajo del input */}
      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 100,
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)',
            maxHeight: '220px',
            overflowY: 'auto',
            padding: '4px',
          }}
        >
          {/* Opción "Todas las categorías" */}
          {(!textValue || allOptionLabel.toLowerCase().includes(textValue.toLowerCase())) && (
            <div
              role="button"
              tabIndex={0}
              onMouseDown={(e) => {
                e.preventDefault(); // Prevenir blur del input antes de seleccionar
                handleSelectOption('Todos');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.5rem 0.75rem',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '0.85rem',
                backgroundColor: selectedValue === 'Todos' ? '#eff6ff' : 'transparent',
                color: selectedValue === 'Todos' ? '#2563eb' : '#334155',
                fontWeight: selectedValue === 'Todos' ? 600 : 400,
              }}
            >
              <span>{allOptionLabel}</span>
              {selectedValue === 'Todos' && <Check size={14} style={{ color: '#2563eb' }} />}
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div
              style={{
                padding: '0.75rem',
                textAlign: 'center',
                fontSize: '0.8rem',
                color: '#94a3b8',
              }}
            >
              No se encontraron coincidencias
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const isSelected = selectedValue === opt.value;
              return (
                <div
                  key={opt.value}
                  role="button"
                  tabIndex={0}
                  onMouseDown={(e) => {
                    e.preventDefault(); // Prevenir blur del input antes de seleccionar
                    handleSelectOption(opt.value);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                    color: isSelected ? '#2563eb' : '#334155',
                    fontWeight: isSelected ? 600 : 400,
                  }}
                >
                  <div>
                    <div>{opt.label}</div>
                    {opt.subtitle && (
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{opt.subtitle}</div>
                    )}
                  </div>
                  {isSelected && <Check size={14} style={{ color: '#2563eb' }} />}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
