import { useEffect, useState } from 'react';

const items = [
  { id: 'catalog', label: 'Catalog', icon: 'fa-solid fa-table' },
  { id: 'control', label: 'Control', icon: 'fa-solid fa-eye' },
  { id: 'settings', label: 'Settings', icon: 'fa-solid fa-gear' },
  { id: 'add', label: 'Add video', icon: 'fa-solid fa-plus' }
];

const SidePanel = ({ open, active, onToggle, onSelect }) => {
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth >= 768);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!open) return null;

  const choose = (id) => {
    if (window.innerWidth < 768) onToggle(false);
    onSelect(id);
  };

  const panel = (
    <aside className="h-full w-64 bg-neutral-900 text-white flex flex-col border-r border-neutral-800">
      <button
        type="button"
        onClick={() => onToggle(!open)}
        className="m-3 w-10 h-10 rounded-full flex items-center justify-center hover:bg-neutral-800"
        aria-label="Menu"
      >
        <i className="fa-solid fa-bars text-xl"></i>
      </button>
      <nav className="flex flex-col px-2">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => choose(item.id)}
            className={`flex items-center gap-3 px-3 py-3 rounded-lg text-left ${
              active === item.id ? 'bg-neutral-700' : 'hover:bg-neutral-800'
            }`}
          >
            <i className={`${item.icon} w-5 text-center`}></i>
            {item.label}
          </button>
        ))}
      </nav>
      <button
        type="button"
        onClick={() => choose('logout')}
        className="mt-auto mb-4 mx-2 flex items-center gap-3 px-3 py-3 rounded-lg text-left hover:bg-neutral-800"
      >
        Sign out
        <i className="fa-solid fa-arrow-right-from-bracket ml-auto"></i>
      </button>
    </aside>
  );

  if (isDesktop) {
    return <div className="h-full shrink-0">{panel}</div>;
  }

  return (
    <div className="fixed inset-0 z-[80]">
      <button type="button" className="absolute inset-0 bg-black/60" onClick={() => onToggle(false)} aria-label="Close menu"></button>
      <div className="absolute inset-y-0 left-0">{panel}</div>
    </div>
  );
};

export default SidePanel;
