import { Component, type ErrorInfo, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "An unexpected error occurred.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("CyberShield UI error boundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#090e20] p-6 text-slate-100">
          <div className="w-full max-w-lg rounded-2xl border border-rose-500/30 bg-[#11172d]/90 p-7 backdrop-blur-md">
            <div className="flex items-center gap-3 text-rose-400">
              <ShieldAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
              <h1 className="text-xl font-semibold">Application Error</h1>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              CyberShield encountered an error while loading your security workspace.
            </p>
            <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950/80 p-3 font-mono text-xs text-rose-300 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-10 rounded-lg bg-gradient-to-r from-[#7546ed] to-[#258bfa] px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Reload CyberShield
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
