const ParentChooser = ({ isOpen, onSelect, onClose }) => {
  if (!isOpen) return null;

  const options = [
    { id: 'settings', label: 'Settings', icon: 'fa-solid fa-gear' },
    { id: 'catalog', label: 'Catalog', icon: 'fa-solid fa-table' },
    { id: 'control', label: 'Control', icon: 'fa-solid fa-eye' }
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-[210] p-4">
      <div className="bg-gray-900 rounded-xl w-full max-w-xs p-4 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-white text-lg font-semibold">Parent</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none">
            ×
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelect(option.id)}
              className="flex items-center gap-3 px-4 py-3 rounded-lg bg-gray-800 hover:bg-gray-700 text-white text-left"
            >
              <i className={`${option.icon} w-5 text-center`}></i>
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ParentChooser;
