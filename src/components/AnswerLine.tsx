/** The page's answer in one sentence, right under its heading (lib/answer-lines.ts). Nothing when no price backs it. */
export default function AnswerLine({ text, className = "mt-1" }: { text: string | null; className?: string }) {
  return text ? (
    <p data-answer="" className={`max-w-3xl text-sm text-fg ${className}`}>
      {text}
    </p>
  ) : null;
}
