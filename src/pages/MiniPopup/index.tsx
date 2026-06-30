import { useEffect, useState, useRef } from 'react';
import './index.css';
import { Volume2, Languages } from 'lucide-react';

export default function MiniPopup() {
  const [text, setText] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const w = window as any;
    if (!w.ipcRenderer) return;

    const handleData = (_e: any, data: string) => {
      setText(data);
    };

    w.ipcRenderer.on('mini-popup-data', handleData);
    return () => {
      w.ipcRenderer.off('mini-popup-data', handleData);
    };
  }, []);

  const handleTranslate = () => {
    const w = window as any;
    if (w.ipcRenderer) {
      w.ipcRenderer.send('translate-mini-popup', text);
    }
  };

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const handleSpeak = () => {
    if (!text) return;
    
    if (isPlaying) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }

    const isVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
    const lang = isVietnamese ? 'vi' : 'en';
    const audioUrl = `https://translate.googleapis.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text.substring(0, 200))}&tl=${lang}&client=tw-ob`;
    
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    
    const audio = audioRef.current;
    audio.src = audioUrl;
    
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => {
      console.warn('Google TTS failed, falling back to OS TTS');
      fallbackToOsTts(isVietnamese);
    };
    
    setIsPlaying(true);
    audio.play().catch(() => {
      console.error('Audio play failed, falling back to OS TTS');
      fallbackToOsTts(isVietnamese);
    });
  };

  const fallbackToOsTts = (isVietnamese: boolean) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = isVietnamese ? 'vi-VN' : 'en-US';
    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = () => setIsPlaying(false);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="mini-popup-container">
      <button 
        className="mini-btn" 
        onClick={handleTranslate} 
        title="Translate"
      >
        <Languages size={15} strokeWidth={2.5} />
      </button>
      
      <div className="mini-divider"></div>
      
      <button 
        className={`mini-btn ${isPlaying ? 'playing' : ''}`} 
        onClick={handleSpeak} 
        title="Listen"
      >
        <Volume2 size={15} strokeWidth={2.5} />
      </button>
    </div>
  );
}
