import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { Markdown } from "@/components/Markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Question } from "@/content/types";
import { nextOpen, openQuestion, useQuestions, useTest } from "@/test/store";
import { showAnswer, showArgs } from "./show";

export function QuestionPanel({ question }: { question: Question }) {
  const questions = useQuestions();
  const index = questions.indexOf(question);
  const previous = useTest((s) => nextOpen(s, question.id, -1));
  const next = useTest((s) => nextOpen(s, question.id, 1));
  return (
    <section aria-label="Question" className="flex h-full flex-col">
      <div key={question.id} className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg leading-tight font-semibold">
            {index + 1}. {question.title}
          </h2>
          <Badge variant="secondary">{question.difficulty}</Badge>
        </div>
        <Markdown>{question.description}</Markdown>
        {question.tests.map((test, i) => (
          <div key={i} className="space-y-1.5">
            <h3 className="text-sm font-semibold">Example {i + 1}</h3>
            <pre className="code-scroll overflow-x-auto bg-muted p-3 font-mono text-xs leading-relaxed whitespace-pre">
              {showArgs(question, test)}
              {"\n"}
              <span className="text-muted-foreground">{question.printed ? "prints\n" : "returns "}</span>
              {showAnswer(question, test.expected)}
            </pre>
          </div>
        ))}
      </div>
      <div className="flex justify-between border-t p-2">
        <Button variant="ghost" disabled={!previous} onClick={() => previous && openQuestion(previous.id)}>
          <CaretLeftIcon /> Previous
        </Button>
        <Button variant="ghost" disabled={!next} onClick={() => next && openQuestion(next.id)}>
          Next <CaretRightIcon />
        </Button>
      </div>
    </section>
  );
}
