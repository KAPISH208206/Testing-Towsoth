export interface ContentItem {
  id: string;
  title: string;
  type: string; // Content.category
  subject: string; // Content.subjectName
  uploadDate: string; // Content.createdAt
  status: 'Published' | 'Draft';
  visibility: string;
  url?: string; // real file URL if this content has an uploaded asset
}

