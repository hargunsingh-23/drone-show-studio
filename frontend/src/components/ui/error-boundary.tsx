"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "./button";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  label?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: "" };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Unexpected rendering error.",
    };
  }

  public componentDidCatch(error: Error): void {
    console.error("ErrorBoundary caught:", error);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: "" });
  };

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-sm border border-danger/40 bg-danger/5 p-5 text-sm"
        >
          <div className="flex items-center gap-2 font-medium text-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{this.props.label ?? "Module failed to render"}</span>
          </div>
          <p className="font-mono text-xs text-muted">{this.state.message}</p>
          <Button variant="secondary" size="sm" onClick={this.handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
