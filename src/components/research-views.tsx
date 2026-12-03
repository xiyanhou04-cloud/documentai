"use client";
import { useState, type ReactNode } from "react";
 
export default function ResearchViews({ search, answer, controls }: {
  search: ReactNode;
  answer: ReactNode;
  controls?: ReactNode;
}) {
  const [showAnswer, setShowAnswer] = useState(false);
  return (
        <>
          <div className="controls">
            <div className="switch" role="group" aria-label="Research view">
              <button type="button" aria-pressed={!showAnswer}
                onClick={() => setShowAnswer(false)}>Search passages</button>
              <button type="button" aria-pressed={showAnswer}
                onClick={() => setShowAnswer(true)}>Ask the agent</button>
            </div>
            {controls}
          </div>
          <div hidden={showAnswer}>{search}</div>
          <div hidden={!showAnswer}>{answer}</div>
        </>
  );
}
