"use client";

import { useEffect, useRef } from "react";
import katex from "katex";

interface KaTeXBlockProps {
  readonly latex: string;
  readonly displayMode?: boolean;
  readonly className?: string;
}

export function KaTeXBlock({
  latex,
  displayMode = false,
  className = "",
}: KaTeXBlockProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    katex.render(latex, el, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  }, [latex, displayMode]);

  return <div ref={containerRef} className={className} />;
}
