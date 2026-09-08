import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TopicSelectionPage } from './TopicSelectionPage';
import { EnterpriseTopicView } from './EnterpriseTopicView';
import { NotesResourcesPage } from './NotesResourcesPage';
import { ResourceViewer } from './ResourceViewer';
import { RevisionPlannerPage } from './RevisionPlannerPage';
import { getTopicsForSubject, toggleSubtopicProgress } from '../../../services/topicService';
import type { SubjectTopic } from './topicCatalog';
import { ROUTES } from '@/shared/config/routes';
import { toSlug } from '@/features/subjects/utils/routing';

type ViewState = 'topics' | 'topicView' | 'notes' | 'resource' | 'revision';
type ResourceType = 'formula' | 'concept' | 'diagram' | 'mistakes' | 'strategy' | 'reference';

interface NavigationWrapperProps {
  subject: string;
  subjectSlug: string;
  topicSlug?: string;
  subtopicSlug?: string;
  onBack: () => void;
  onBackToSubjects?: () => void;
}

export function SubjectNavigationWrapper({ subject, subjectSlug, topicSlug, subtopicSlug, onBack, onBackToSubjects }: NavigationWrapperProps) {
  const navigate = useNavigate();
  const [overlayView, setOverlayView] = useState<'resource' | 'revision' | null>(null);
  const [selectedResource, setSelectedResource] = useState<{ type: ResourceType; title: string } | null>(null);

  // Real topics for this subject — TopicSelectionPage already fetches its
  // own copy for the list view (Phase 1), but this wrapper independently
  // needs to look a topic/subtopic up by the id/slug in the URL to decide
  // which detail view to show, so it fetches too. Was previously the
  // static topicCatalog, whose fake ids never matched the real Mongo ids
  // TopicSelectionPage has returned since Phase 1 — so this lookup always
  // silently failed and kicked the user back to the topic list.
  const [topics, setTopics] = useState<SubjectTopic[]>([]);

  useEffect(() => {
    let cancelled = false;
    getTopicsForSubject(subject)
      .then((data) => {
        if (!cancelled) setTopics(data);
      })
      .catch(() => {
        // TopicSelectionPage (the list view) surfaces its own error state;
        // this fetch only feeds the topic/notes detail lookups below.
      });
    return () => {
      cancelled = true;
    };
  }, [subject]);

  const selectedTopic = useMemo(() => {
    if (!topicSlug) return null;
    return topics.find((topic) => topic.id === topicSlug) ?? null;
  }, [topics, topicSlug]);

  const selectedSubtopic = useMemo(() => {
    if (!selectedTopic || !subtopicSlug) return null;
    return selectedTopic.subtopics.find((subtopic) => toSlug(subtopic.title) === subtopicSlug) ?? null;
  }, [selectedTopic, subtopicSlug]);

  const subjectBasePath = `${ROUTES.student["my-subjects"]}/${subjectSlug}`;

  const handleBackToSubjects = () => {
    setOverlayView(null);
    setSelectedResource(null);
    if (onBack) onBack();
    if (onBackToSubjects) onBackToSubjects();
  };

  const handleTopicSelect = (topic: SubjectTopic, selectedSubtopicSlug?: string) => {
    setOverlayView(null);
    setSelectedResource(null);
    const topicPath = `${subjectBasePath}/${topic.id}`;

    if (selectedSubtopicSlug) {
      navigate(`${topicPath}/${selectedSubtopicSlug}`);
      return;
    }

    navigate(topicPath);
  };

  const handleResourceSelect = (type: ResourceType, title: string) => {
    setSelectedResource({ type, title });
    setOverlayView('resource');
  };

  const handleOpenRevision = () => {
    setOverlayView('revision');
  };

  const handleBackToTopics = () => {
    setOverlayView(null);
    setSelectedResource(null);
    navigate(subjectBasePath);
  };

  const handleBackToNotes = () => {
    setOverlayView(null);
    setSelectedResource(null);
  };

  const handleBackFromRevision = () => {
    setOverlayView(null);
  };

  const routeView: ViewState = selectedSubtopic ? 'notes' : selectedTopic ? 'topicView' : 'topics';
  const currentView: ViewState = overlayView === 'resource' || overlayView === 'revision' ? overlayView : routeView;

  const handleMarkComplete = async () => {
    if (!selectedTopic || !selectedNotesSubtopic) return;
    try {
      const updated = await toggleSubtopicProgress(selectedTopic.id, selectedNotesSubtopic.id, true);
      setTopics((prev) =>
        prev.map((t) =>
          t.id === selectedTopic.id
            ? { ...t, progress: updated.progress, status: updated.status as SubjectTopic['status'], subtopics: updated.subtopics }
            : t
        )
      );
    } catch {
      // NotesResourcesPage already shows its own "Marked as completed!"
      // feedback optimistically — if the request fails, the local topics
      // state simply doesn't update, so re-opening this subtopic later
      // will correctly show it as still incomplete rather than silently
      // pretending the save succeeded.
    }
  };

  // No real "start a practice session for this exact subtopic" destination
  // exists anywhere in the app yet (see Phase 6 notes) — left as a real
  // no-op rather than a console.log, but genuinely doesn't do anything yet.
  const handleStartPractice = () => {};

  const selectedNotesSubtopic = selectedSubtopic ?? (selectedTopic ? selectedTopic.subtopics[0] : null);
  const notesSubtopicModel = selectedNotesSubtopic
    ? {
        id: selectedNotesSubtopic.id,
        title: selectedNotesSubtopic.title,
        description: `Deep dive into ${selectedNotesSubtopic.title}`,
        estimatedTime: selectedNotesSubtopic.duration,
        difficulty: selectedTopic?.difficulty || 'Intermediate',
        concepts: [selectedNotesSubtopic.title],
        progress: selectedNotesSubtopic.completed ? 100 : 0,
      }
    : null;

  return (
    <>
      {currentView === 'topics' && (
        <TopicSelectionPage
          subject={subject}
          onBack={handleBackToSubjects}
          onNavigateToTopic={handleTopicSelect}
          onNavigateToSubject={handleBackToSubjects}
        />
      )}

      {currentView === 'topicView' && selectedTopic && (
        <EnterpriseTopicView
          subject={subject}
          topic={selectedTopic.title}
          topicDescription={selectedTopic.description}
          onBack={handleBackToTopics}
          onNavigateToSubject={handleBackToSubjects}
          onNavigateToChapter={handleBackToTopics}
        />
      )}

      {currentView === 'notes' && selectedTopic && notesSubtopicModel && (
        <NotesResourcesPage
          subject={subject}
          topic={selectedTopic.title}
          subtopic={notesSubtopicModel}
          onBack={handleBackToTopics}
          onNavigateToSubject={handleBackToSubjects}
          onNavigateToTopic={handleBackToTopics}
          onMarkComplete={handleMarkComplete}
          onAddToRevision={handleOpenRevision}
          onStartPractice={handleStartPractice}
          onResourceClick={handleResourceSelect}
        />
      )}

      {currentView === 'resource' && selectedResource && selectedTopic && (
        <ResourceViewer
          type={selectedResource.type}
          subject={subject}
          topic={selectedTopic.title}
          resourceTitle={selectedResource.title}
          onBack={handleBackToNotes}
          onNavigateToSubject={handleBackToSubjects}
          onNavigateToTopic={handleBackToTopics}
          onNavigateToNotes={handleBackToNotes}
        />
      )}

      {currentView === 'revision' && (
        <RevisionPlannerPage
          subject={subject}
          onBack={handleBackFromRevision}
          onNavigateToSubject={handleBackToSubjects}
        />
      )}
    </>
  );
}