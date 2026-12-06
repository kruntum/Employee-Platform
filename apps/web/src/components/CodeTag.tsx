import { Tag } from "antd";
import type { ReactNode } from "react";

interface CodeTagProps {
  children: ReactNode;
}

/**
 * Standardized monospace code badge using Ant Design Tag so all badges
 * share identical font size, height, and vertical alignment across the app.
 */
export function CodeTag({ children }: CodeTagProps) {
  return <Tag className="!m-0 font-mono">{children}</Tag>;
}
