import { ipcRenderer, contextBridge } from 'electron';

contextBridge.exposeInMainWorld('ipcRenderer', {
  on(...args: Parameters<typeof ipcRenderer.on>) {
    const [channel, listener] = args;
    const subscription = (event: any, ...args: any[]) => listener(event, ...args);
    ipcRenderer.on(channel, subscription);
    return () => {
      ipcRenderer.off(channel, subscription);
    };
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args;
    return ipcRenderer.send(channel, ...omit);
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args;
    return ipcRenderer.invoke(channel, ...omit);
  },
});

contextBridge.exposeInMainWorld('api', {
  translateText: (request: any) => ipcRenderer.send('translate-text', request),
  translateImage: (request: any) => ipcRenderer.send('translate-image', request),
  improveTranslation: (request: any) => ipcRenderer.send('improve-translation', request),
  cancelTranslation: (requestId: string) => ipcRenderer.send('cancel-translation', requestId),
  resetProviderHealth: (providerId?: string) => ipcRenderer.invoke('reset-provider-health', providerId),
});
