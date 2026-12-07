import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineSyncBanner } from './components/OfflineSyncBanner';
import { PublicWeddingSite } from './components/PublicWeddingSite';
import { PlannerDashboard } from './components/planner/PlannerDashboard';
import { WeddingProvider } from './context/WeddingContext';

function resolveRoute(pathname: string): 'wedding' | 'planner' {
  if (pathname.startsWith('/planner')) {
    return 'planner';
  }
  return 'wedding';
}

export default function App() {
  const [route, setRoute] = useState<'wedding' | 'planner'>(() =>
    resolveRoute(window.location.pathname)
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (path: '/wedding' | '/planner') => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(path === '/planner' ? 'planner' : 'wedding');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ErrorBoundary>
      <WeddingProvider>
        {route === 'planner' ? (
          <PlannerDashboard onOpenWeddingSite={() => navigateTo('/wedding')} />
        ) : (
          <PublicWeddingSite onOpenPlanner={() => navigateTo('/planner')} />
        )}
        <OfflineSyncBanner />
      </WeddingProvider>
    </ErrorBoundary>
  );
}
