import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import type { TabId } from '../types/domain';

export interface TabErrorBoundaryProps {
  activeTab: TabId;
  onNavigateHome?: () => void;
  children: React.ReactNode;
}

interface TabErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class TabErrorBoundary extends React.Component<
  TabErrorBoundaryProps,
  TabErrorBoundaryState
> {
  constructor(props: TabErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): TabErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('TabErrorBoundary caught an error:', error, errorInfo);
  }

  componentDidUpdate(prevProps: TabErrorBoundaryProps): void {
    // 탭이 변경되면 에러 상태를 자동으로 초기화하여 복구 기회 제공
    if (prevProps.activeTab !== this.props.activeTab && this.state.hasError) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="tab-error-fallback">
          <div className="tab-error-icon">
            <AlertTriangle size={32} />
          </div>
          <h3 className="tab-error-title">
            화면을 불러오는 중 일시적인 오류가 발생했습니다
          </h3>
          <p className="tab-error-message">
            {this.state.error?.message || '알 수 없는 렌더링 오류가 발생했습니다.'}
          </p>
          <div className="tab-error-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={this.handleReset}
            >
              <RefreshCw size={15} /> 다시 시도
            </button>
            {this.props.onNavigateHome && (
              <button
                type="button"
                className="btn-secondary"
                onClick={this.props.onNavigateHome}
              >
                <Home size={15} /> 메인 시간표로 이동
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
