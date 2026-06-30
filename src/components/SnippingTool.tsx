import { useState, useEffect, useRef } from 'react';

export default function SnippingTool() {
  const [image, setImage] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [currentPos, setCurrentPos] = useState({ x: 0, y: 0 });
  const imageRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // Lắng nghe sự kiện truyền sourceId từ main.ts (WebRTC Mode)
    const handleStartSnipping = async (_e: any, sourceId: string) => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            mandatory: {
              chromeMediaSource: 'desktop',
              chromeMediaSourceId: sourceId,
              minWidth: 1280,
              maxWidth: 4000,
              minHeight: 720,
              maxHeight: 4000
            }
          } as any
        });

        // Tạo thẻ video ảo để lấy khung hình đầu tiên
        const video = document.createElement('video');
        video.style.cssText = 'position:absolute; top:-9999px; left:-9999px;';
        video.muted = true;
        video.autoplay = true;
        document.body.appendChild(video);
        video.srcObject = stream;
        
        // Đợi video sẵn sàng với Timeout bảo vệ (Tránh treo đen màn hình)
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Video load timeout')), 3000);
          video.onloadedmetadata = async () => {
            try {
              await video.play();
              clearTimeout(timeout);
              setTimeout(resolve, 100); // Chờ 100ms để frame được paint lên màn hình
            } catch (err) {
              reject(err);
            }
          };
        });

        // Vẽ video lên canvas để lấy ảnh tĩnh
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          setImage(canvas.toDataURL('image/png'));
          // Báo cho Main Process biết đã chụp xong để hiện cửa sổ lên
          (window as any).ipcRenderer.send('snip-ready');
        }

        // Dọn dẹp
        stream.getTracks().forEach(track => track.stop());
        document.body.removeChild(video);
      } catch (err) {
        console.error('Failed to capture screen stream:', err);
        (window as any).ipcRenderer.send('snip-result', null);
      }
    };
    
    // Nếu chưa có TypeScript cho electron, ép kiểu window
    const unsubscribe = (window as any).ipcRenderer.on('start-snipping', handleStartSnipping);
    
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        (window as any).ipcRenderer.send('snip-result', null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      if (unsubscribe && typeof unsubscribe === 'function') {
        unsubscribe();
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!image) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-black text-white" style={{ fontFamily: 'sans-serif' }}>
        Đang khởi tạo Camera (WebRTC)...
      </div>
    );
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    // Nếu click ra ngoài khi đã vẽ xong, hủy bỏ
    if (hasDrawn) {
      (window as any).ipcRenderer.send('snip-result', null);
      return;
    }
    setIsDrawing(true);
    setHasDrawn(false);
    setStartPos({ x: e.clientX, y: e.clientY });
    setCurrentPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawing) return;
    setCurrentPos({ x: e.clientX, y: e.clientY });
  };

  const handleMouseUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    const width = Math.abs(currentPos.x - startPos.x);
    const height = Math.abs(currentPos.y - startPos.y);

    if (width < 20 || height < 20) {
      // Vùng chọn quá nhỏ (có thể là click nhầm), hủy bỏ
      (window as any).ipcRenderer.send('snip-result', null);
      return;
    }
    
    // Thay vì gửi ảnh đi ngay, ta chuyển sang trạng thái đã vẽ xong để hiện Toolbar
    setHasDrawn(true);
  };

  const handleTranslate = (e: React.MouseEvent) => {
    e.stopPropagation(); // Ngăn sự kiện click ra ngoài
    
    const x = Math.min(startPos.x, currentPos.x);
    const y = Math.min(startPos.y, currentPos.y);
    const width = Math.abs(currentPos.x - startPos.x);
    const height = Math.abs(currentPos.y - startPos.y);

    // Dùng Canvas cắt ảnh theo đúng tọa độ (Crop)
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    
    if (ctx && imageRef.current) {
      const scaleX = imageRef.current.naturalWidth / window.innerWidth;
      const scaleY = imageRef.current.naturalHeight / window.innerHeight;

      ctx.drawImage(
        imageRef.current,
        x * scaleX, y * scaleY, width * scaleX, height * scaleY, // Tọa độ gốc trên ảnh thật
        0, 0, width, height  // Tọa độ vẽ lên Canvas hiển thị
      );
      
      const croppedBase64 = canvas.toDataURL('image/png');
      (window as any).ipcRenderer.send('snip-result', croppedBase64);
    }
  };
  
  const handleCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    (window as any).ipcRenderer.send('snip-result', null);
  };

  const x = Math.min(startPos.x, currentPos.x);
  const y = Math.min(startPos.y, currentPos.y);
  const width = Math.abs(currentPos.x - startPos.x);
  const height = Math.abs(currentPos.y - startPos.y);

  // Tính toán vị trí của Toolbar (hiện ở mép dưới bên phải giống Lightshot)

  return (
    <div 
      className="c-snipping"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <img 
        ref={imageRef} 
        src={image} 
        alt="Screen" 
        className="c-snipping__image" 
      />
      
      {!isDrawing && !hasDrawn ? (
        /* Lớp nền tối mờ khi chưa vẽ */
        <div className="c-snipping__overlay"></div>
      ) : (
        width > 0 && height > 0 && (
          <>
            <div className="c-snipping__overlay-mask" />
            <div 
              className="c-snipping__selection"
              style={{
                left: x,
                top: y,
                width,
                height,
              }}
            >
              <div className="c-snipping__size-badge">
                {width}x{height}
              </div>
              
              {/* Các điểm neo ở góc (Resize handles ảo) */}
              <div className="c-snipping__handle c-snipping__handle--tl"></div>
              <div className="c-snipping__handle c-snipping__handle--tr"></div>
              <div className="c-snipping__handle c-snipping__handle--bl"></div>
              <div className="c-snipping__handle c-snipping__handle--br"></div>

              {hasDrawn && (
                <div 
                  className="c-snipping__toolbar"
                  style={{
                    // Dùng top: 100% để luôn nằm dưới viền chọn.
                    // Nếu quá sát viền dưới màn hình (< 50px), thì đẩy vào bên trong viền chọn (bottom: 5px)
                    top: (y + height) > window.innerHeight - 50 ? 'auto' : 'calc(100% + 5px)',
                    bottom: (y + height) > window.innerHeight - 50 ? '5px' : 'auto',
                    right: (x + width) > window.innerWidth - 80 ? '5px' : '0px'
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                >
                  <button className="c-snipping__btn" onMouseDown={handleCancel} title="Hủy (Escape)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"></line>
                      <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                  </button>
                  <button className="c-snipping__btn c-snipping__btn--translate" onMouseDown={handleTranslate} title="Dịch văn bản">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 8 6 6"/>
                      <path d="m4 14 6-6 2-3"/>
                      <path d="M2 5h12"/>
                      <path d="M7 2h1"/>
                      <path d="m22 22-5-10-5 10"/>
                      <path d="M14 18h6"/>
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </>
        )
      )}
    </div>
  );
}
