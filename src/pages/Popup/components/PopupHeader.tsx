import { Minus, Square, X, Type, PenLine } from 'lucide-react';

interface PopupHeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isMaximized: boolean;
  handleHide: () => void;
  toggleMaximize: () => void;
  centerDivRef: React.RefObject<HTMLDivElement | null>;
  rightDivRef: React.RefObject<HTMLDivElement | null>;
}

export default function PopupHeader({
  activeTab,
  setActiveTab,
  isMaximized,
  handleHide,
  toggleMaximize,
  centerDivRef,
  rightDivRef
}: PopupHeaderProps) {

  const mainTabs = [
    { id: 'translate', icon: Type, label: 'Translate' },
    { id: 'edit', icon: PenLine, label: 'Edit' },
  ];

  return (
    <div
      className="c-translator__drag-handle u-flex u-justify-between u-items-center"
      style={{ 
        height: 50, 
        padding: '0 12px', 
        cursor: 'grab', 
        position: 'relative',
        background: 'var(--clr-white)',
        borderTopLeftRadius: '12px',
        borderTopRightRadius: '12px',
        WebkitAppRegion: 'drag' 
      } as any}
    >
      {/* Left: Main Tabs */}
      <div className="u-flex-1 u-flex u-justify-start u-items-center u-gap-1" style={{ WebkitAppRegion: 'no-drag' } as any}>
        {mainTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`c-btn ${isActive ? 'is-active' : ''}`}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                backgroundColor: isActive ? 'var(--clr-blue-50)' : 'transparent',
                color: isActive ? 'var(--clr-blue-600)' : 'var(--clr-gray-500)',
                border: 'none',
                fontWeight: isActive ? 600 : 500,
              }}
            >
              <Icon size={14} />
              <span style={{ marginLeft: '6px' }}>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Center: (Empty for now) */}
      <div ref={centerDivRef} className="u-flex-1 u-flex u-justify-center">
      </div>

      {/* Right: Window Controls */}
      <div
        ref={rightDivRef}
        data-clickable="true"
        className="u-flex-1 u-flex u-justify-end u-items-center"
        style={{ pointerEvents: 'auto', cursor: 'default', gap: '8px', WebkitAppRegion: 'no-drag' } as any}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
      >

        <button
          onClick={handleHide}
          className="c-btn c-btn--icon c-btn--round"
          style={{ padding: '0.4rem', color: 'var(--clr-gray-500)' } as any}
          title="Minimize"
        >
          <Minus size={16} />
        </button>
        <button
          onClick={toggleMaximize}
          className="c-btn c-btn--icon c-btn--round"
          style={{ padding: '0.4rem', borderRadius: '4px', color: 'var(--clr-gray-500)' } as any}
          title={isMaximized ? "Restore" : "Expand"}
        >
          <Square size={14} />
        </button>
        <button
          onClick={handleHide}
          className="c-btn c-btn--icon c-btn--round"
          style={{ padding: '0.4rem', color: 'var(--clr-gray-500)' } as any}
          title="Close"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

