import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
  pageName: string;
}

interface State {
  error: Error | null;
}

/**
 * Contains a crash to the page that caused it. Keyed by page in App.tsx,
 * so navigating to another page always starts from a clean state instead
 * of the whole admin panel staying broken until a full reload.
 */
export class PageErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Admin page "${this.props.pageName}" crashed:`, error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="p-6">
        <div role="alert" className="max-w-xl bg-white border border-[#fecaca] p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#b91c1c]">
            <AlertTriangle className="w-4 h-4" />
            <h2 className="text-[14px] font-semibold">This page couldn't be displayed</h2>
          </div>
          <p className="text-[13px] text-[#4b5563]">
            Something went wrong while showing this page. The rest of the admin panel still works — use the sidebar
            to continue, or try this page again.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="px-3 py-1.5 text-[13px] font-medium text-white bg-[#111827] hover:bg-black transition-colors"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
}
