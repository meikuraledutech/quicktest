import Editor from "@monaco-editor/react";
import { useTheme } from "@/theme/theme";
import "./monaco";

interface Props {
  /** One document per question, each with its own undo history. */
  id: string;
  code: string;
  onChange: (code: string) => void;
}

export function CodeEditor({ id, code, onChange }: Props) {
  const theme = useTheme();
  return (
    <Editor
      path={`${id}.py`}
      language="python"
      value={code}
      onChange={(value) => onChange(value ?? "")}
      theme={`quicktest-${theme}`}
      loading={null}
      options={{
        ariaLabel: "Code",
        automaticLayout: true,
        fontSize: 14,
        lineHeight: 22,
        minimap: { enabled: false },
        padding: { top: 12, bottom: 12 },
        scrollBeyondLastLine: false,
        tabSize: 4,
        overviewRulerLanes: 0,
        renderLineHighlight: "line",
        wordWrap: "on",
      }}
    />
  );
}
