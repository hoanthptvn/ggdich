import { useState, useEffect } from 'react';
import SnippingTool from './components/SnippingTool';
import Popup from './pages/Popup';
import MiniPopup from './pages/MiniPopup';

export default function App() {
  const [route, setRoute] = useState(window.location.hash);

  useEffect(() => {
    const onHashChange = () => setRoute(window.location.hash);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (route.includes('snip')) {
    return <SnippingTool />;
  }

  if (route.includes('mini-popup')) {
    return <MiniPopup />;
  }

  return <Popup />;
}
