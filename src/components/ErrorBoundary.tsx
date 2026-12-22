import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F4] px-6 text-center text-[#171C19]">
          <h1 className="font-display text-3xl font-bold text-[#11241B]">حدث خطأ غير متوقع</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#526058]">
            تعذّر عرض هذه الصفحة مؤقتًا. يرجى إعادة تحميل الصفحة أو العودة إلى الرئيسية.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-[#11241B] px-5 py-2.5 text-sm font-medium text-[#FCF1E5] transition-colors hover:bg-[#173024]"
            >
              إعادة المحاولة
            </button>
            <Link
              to="/"
              onClick={() => this.setState({ hasError: false })}
              className="rounded-md border border-[#D4CCC0] px-5 py-2.5 text-sm font-medium text-[#171C19] transition-colors hover:bg-[#F2EFE9]"
            >
              الرئيسية
            </Link>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
