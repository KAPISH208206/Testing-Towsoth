import { useState } from 'react';
import type { FacultyPageKey } from '../types/navigation';

export function usePageNavigation(initial: FacultyPageKey = 'dashboard') {
  const [activePage, setActivePage] = useState<FacultyPageKey>(initial);
  const navigateToPage = (page: FacultyPageKey) => setActivePage(page);
  return { activePage, navigateToPage };
}
