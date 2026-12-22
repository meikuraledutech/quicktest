import ReactMarkdown, { type Components } from "react-markdown";

const components: Components = {
  // Only the text: following a link would take the student out of the test.
  a: ({ children }) => <>{children}</>,
  h1: ({ children }) => <h2 className="text-base font-semibold">{children}</h2>,
  h2: ({ children }) => <h3 className="mt-5 text-sm font-semibold first:mt-0">{children}</h3>,
  p: ({ children }) => <p>{children}</p>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
  code: ({ children }) => <code className="bg-muted px-1 py-0.5 font-mono text-[0.9em]">{children}</code>,
  pre: ({ children }) => (
    // Scrolls, never wraps: a wrapped line looks like two lines of Python. See .code-scroll in index.css.
    <pre className="code-scroll overflow-x-auto bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-xs">
      {children}
    </pre>
  ),
};

export function Markdown({ children }: { children: string }) {
  return (
    <div className="space-y-2.5 text-sm leading-relaxed">
      <ReactMarkdown components={components}>{children}</ReactMarkdown>
    </div>
  );
}
