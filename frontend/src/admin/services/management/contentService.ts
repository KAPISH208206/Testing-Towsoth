import type { FilterConfig } from '../../components/filters/FilterBar';

// getContentItems removed — content is now real data fetched via
// DataContext (see useContentManagementData.ts), not a hardcoded array.
// This file now only holds genuinely static UI config.

export const getContentFilterConfig = (): FilterConfig[] => [
  {
    id: 'course',
    label: 'Subject',
    type: 'dropdown',
    options: [], // populated dynamically from real subjects in the hook
  },
  {
    id: 'contentType',
    label: 'Content Type',
    type: 'multiselect',
    options: [
      { value: 'video', label: 'Video' },
      { value: 'note', label: 'Notes' },
      { value: 'topic_video', label: 'Topic Video' },
      { value: 'topic_note', label: 'Topic Notes' },
      { value: 'formula', label: 'Formula Sheet' },
      { value: 'diagram', label: 'Diagram' },
    ],
  },
  {
    id: 'status',
    label: 'Status',
    type: 'toggle',
    options: [
      { value: 'Draft', label: 'Draft' },
      { value: 'Published', label: 'Published' },
    ],
  },
  {
    id: 'uploadDate',
    label: 'Upload Date',
    type: 'daterange',
    options: [
      { value: 'today', label: 'Today' },
      { value: 'week', label: 'This Week' },
      { value: 'month', label: 'This Month' },
    ],
  },
  {
    id: 'search',
    label: 'Search',
    type: 'search',
    placeholder: 'Search by title or subject...',
  },
];
