// components/MultiSelectDropdown.js
// NOTA: Este componente no se utiliza directamente en la implementación actual
// porque optamos por una interfaz más simple con checkboxes dentro del popup.
// Se mantiene por si se necesita en el futuro, pero NO es requerido para la funcionalidad actual.

import { useState, useRef, useEffect } from 'react';

const MultiSelectDropdown = ({ options, selectedValues, onChange, placeholder, label }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = (value) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter(v => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  const handleSelectAll = () => {
    if (selectedValues.length === options.length) {
      onChange([]);
    } else {
      onChange([...options]);
    }
  };

  const getDisplayText = () => {
    if (selectedValues.length === 0) return placeholder || 'Seleccionar...';
    if (selectedValues.length === options.length) return 'Todos seleccionados';
    return `${selectedValues.length} seleccionados`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {label && (
        <label className="block text-gray-300 text-sm font-medium mb-2">
          {label}
        </label>
      )}
      
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-left flex justify-between items-center focus:outline-none focus:border-blue-500"
      >
        <span className="truncate">{getDisplayText()}</span>
        <i className={`fa fa-chevron-${isOpen ? 'up' : 'down'} text-gray-400`}></i>
      </button>

      {isOpen && (
        <div className="absolute z-20 w-full mt-1 bg-gray-800 border border-gray-700 rounded-md shadow-lg max-h-60 overflow-auto">
          <div className="p-2 border-b border-gray-700">
            <label className="flex items-center p-2 hover:bg-gray-700 rounded cursor-pointer">
              <input
                type="checkbox"
                checked={selectedValues.length === options.length && options.length > 0}
                onChange={handleSelectAll}
                className="mr-2"
              />
              <span className="text-white text-sm">Seleccionar todos</span>
            </label>
          </div>
          
          {options.map((option) => (
            <label
              key={option}
              className="flex items-center p-2 hover:bg-gray-700 cursor-pointer border-b border-gray-700 last:border-b-0"
            >
              <input
                type="checkbox"
                checked={selectedValues.includes(option)}
                onChange={() => handleToggle(option)}
                className="mr-2"
              />
              <span className="text-white text-sm">{option}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

export default MultiSelectDropdown;