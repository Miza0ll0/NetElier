import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallPromptContextValue {
  isInstalled: boolean;
  canInstall: boolean;
  isIOS: boolean;
  promptInstall: () => Promise<void>;
}

const InstallPromptContext = createContext<InstallPromptContextValue | null>(null);

export function InstallPromptProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);

  useEffect(() => {
    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const checkInstalled = () => {
      const standalone =
        standaloneQuery.matches ||
        (navigator as { standalone?: boolean }).standalone === true;
      if (standalone) setIsInstalled(true);
    };
    checkInstalled();

    const onStandaloneChange = (event: MediaQueryListEvent) => {
      if (event.matches) setIsInstalled(true);
    };
    standaloneQuery.addEventListener?.('change', onStandaloneChange);

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      standaloneQuery.removeEventListener?.('change', onStandaloneChange);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const isIOS = useMemo(() => {
    const userAgent = window.navigator.userAgent;
    return /iPad|iPhone|iPod/.test(userAgent) && !(window as { MSStream?: unknown }).MSStream;
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
    } catch {
      // L'utilisateur a fermé l'invite ou le navigateur l'a annulée.
    } finally {
      setDeferredPrompt(null);
    }
  };

  const value = useMemo<InstallPromptContextValue>(
    () => ({
      isInstalled,
      canInstall: deferredPrompt !== null,
      isIOS,
      promptInstall,
    }),
    [isInstalled, deferredPrompt, isIOS, promptInstall],
  );

  return <InstallPromptContext.Provider value={value}>{children}</InstallPromptContext.Provider>;
}

export function useInstallPrompt(): InstallPromptContextValue {
  const context = useContext(InstallPromptContext);
  if (!context) throw new Error('useInstallPrompt doit être utilisé dans InstallPromptProvider');
  return context;
}