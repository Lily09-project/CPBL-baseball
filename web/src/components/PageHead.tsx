import type { ReactNode } from "react";

/** The page's static name; the conclusion follows in <Answer>. `method` holds the technical terms, one press away. */
export function PageHead({ title, method, children }: { title: string; method?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      {children && <p className="lede">{children}</p>}
      {method && <details className="head-method"><summary>怎麼算的</summary><p>{method}</p></details>}
    </header>
  );
}

/** The page's conclusion as its largest line, computed from the data shown below it. */
export function Answer({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="answer" aria-label="結論" data-testid="page-answer">
      <h2>
        {/* Break a long sentence only after a comma, never inside a word. */}
        {title.split(/(?<=，)/).map((part) => <span key={part}>{part}</span>)}
      </h2>
      {children && <p className="lede">{children}</p>}
    </section>
  );
}
