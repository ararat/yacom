import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { remarkHeadingIds } from '../lib/tableOfContents';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className }) => {
  const markdown = (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkHeadingIds]}>
      {content}
    </ReactMarkdown>
  );
  return className || !content ? <div className={className}>{markdown}</div> : markdown;
};

export default MarkdownRenderer;
