import { useState, useEffect } from 'react';
import SnippingTool from './components/SnippingTool';
import Popup from './pages/Popup';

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

  return <Popup />;
}
