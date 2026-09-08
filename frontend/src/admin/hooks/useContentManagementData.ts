import { useMemo, useState } from 'react';
import { useData } from '../contexts/DataContext';
import { getContentFilterConfig } from '../services/management/contentService';

export function useContentManagementData() {
  const data = useData();
  const [selectedTab, setSelectedTab] = useState('all');
  const [activeFilters, setActiveFilters] = useState<Record<string, any>>({});

  const content = data.content;

  // Course dropdown options are real subject names, not hardcoded
  // placeholders.
  const filterConfigs = useMemo(() => {
    const base = getContentFilterConfig();
    return base.map((f) =>
      f.id === 'course'
        ? { ...f, options: Array.from(new Set(data.subjects.map((s) => s.name))).map((name) => ({ value: name, label: name })) }
        : f
    );
  }, [data.subjects]);

  const filteredContent = useMemo(() => {
    return content.filter((item) => {
      if (selectedTab === 'published' && item.status !== 'Published') return false;
      if (selectedTab === 'draft' && item.status !== 'Draft') return false;

      if (activeFilters.course && item.subject !== activeFilters.course) return false;

      if (activeFilters.contentType && activeFilters.contentType.length > 0) {
        if (!activeFilters.contentType.includes(item.type)) return false;
      }

      if (activeFilters.status && item.status !== activeFilters.status) return false;

      if (activeFilters.uploadDate) {
        const today = new Date();
        const uploadDate = new Date(item.uploadDate);
        const daysDiff = Math.floor((today.getTime() - uploadDate.getTime()) / (1000 * 60 * 60 * 24));

        if (activeFilters.uploadDate === 'today' && daysDiff !== 0) return false;
        if (activeFilters.uploadDate === 'week' && daysDiff > 7) return false;
        if (activeFilters.uploadDate === 'month' && daysDiff > 30) return false;
      }

      if (activeFilters.search) {
        const searchTerm = String(activeFilters.search).toLowerCase();
        return item.title.toLowerCase().includes(searchTerm) || item.subject.toLowerCase().includes(searchTerm);
      }

      return true;
    });
  }, [activeFilters, content, selectedTab]);

  const stats = useMemo(() => {
    const total = content.length;
    const published = content.filter((c) => c.status === 'Published').length;
    const draft = content.filter((c) => c.status === 'Draft').length;
    const thisMonth = content.filter((c) => {
      const d = new Date(c.uploadDate);
      const now = new Date();
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }).length;
    return { total, published, draft, thisMonth };
  }, [content]);

  return {
    selectedTab,
    setSelectedTab,
    activeFilters,
    setActiveFilters,
    content,
    filteredContent,
    filterConfigs,
    stats,
    refetch: data.refetch,
  };
}
