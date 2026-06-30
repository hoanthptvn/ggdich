import { Languages, Type, Zap, Eraser } from 'lucide-react';
import { useState, useEffect } from 'react';

interface PopupSidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function PopupSidebar({ activeTab, setActiveTab }: PopupSidebarProps) {
  const tabs = [
    { id: 'translate', icon: <Languages size={20} strokeWidth={2.2} />, title: 'Translate' },
    { id: 'dencode', icon: <Type size={18} strokeWidth={2.2} />, title: 'Dencode' },
  ];

  const w = window as any;
  const [isQuickTranslate, setIsQuickTranslate] = useState(() => {
    return localStorage.getItem('quickTranslate') === 'true';
  });
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    localStorage.setItem('quickTranslate', isQuickTranslate.toString());
    if (w.ipcRenderer) {
      w.ipcRenderer.send('set-quick-translate', isQuickTranslate);
    }
  }, [isQuickTranslate]);

  const handleClearCache = () => {
    if (w.ipcRenderer) {
      w.ipcRenderer.send('clear-translation-cache');
    }
    setIsClearing(true);
    setTimeout(() => setIsClearing(false), 300);
  };

  return (
    <div className="c-sidebar u-flex u-flex-col u-items-center">
      <div className="c-sidebar__top u-flex u-flex-col u-gap-2">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`c-sidebar__item ${activeTab === tab.id ? 'is-active' : ''}`}
            title={tab.title}
          >
            {tab.icon}
          </button>
        ))}
      </div>
      <div className="c-sidebar__bottom u-flex u-flex-col u-gap-2" style={{ marginTop: 'auto' }}>
        <button
          onClick={handleClearCache}
          className={`c-sidebar__item ${isClearing ? 'is-active' : ''}`}
          title="Clear Translation Cache"
          style={isClearing ? { backgroundColor: 'rgba(244, 63, 94, 0.15)' } : {}}
        >
          <Eraser size={18} color={isClearing ? '#f43f5e' : 'currentColor'} strokeWidth={2.2} />
        </button>
        <button
          onClick={() => setIsQuickTranslate(!isQuickTranslate)}
          className={`c-sidebar__item ${isQuickTranslate ? 'is-active' : ''}`}
          title="Quick Translate Mode (Auto-translate on selection)"
          style={isQuickTranslate ? { backgroundColor: 'rgba(234, 179, 8, 0.15)' } : {}}
        >
          <Zap size={18} color={isQuickTranslate ? '#ca8a04' : 'currentColor'} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
