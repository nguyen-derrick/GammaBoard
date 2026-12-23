import type { ReactNode } from "react";

/* Shared frame for Derrick Nguyen's tools: header, intro, how it works, tools
   used and footer. The same file is used in every app. */

const SITE = "https://derricknguyen.vercel.app/";
const LINKEDIN = "https://www.linkedin.com/in/nguyen-derrick/";
const out = { target: "_blank", rel: "noopener noreferrer" };

/** `children` is the app's own navigation, using class "s-nav". */
export function AppHeader({ name, home, icon, children, theme }: { name: string; home: ReactNode; icon: ReactNode; children?: ReactNode; theme: ReactNode }) {
  return (
    <header className="s-head">
      <div className="s-wrap">
        <span className="s-mark" aria-hidden="true">{icon}</span>
        <span className="s-id">
          <span className="s-name" data-app={name}>{home}</span>
          <a className="s-by" href={SITE} {...out}>by Derrick Nguyen</a>
        </span>
        {children}
        {theme}
      </div>
    </header>
  );
}

export function Intro({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="s-intro">
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      {actions && <div className="s-actions">{actions}</div>}
    </section>
  );
}

/** One group of skills or tools: heading, list and an optional sentence. */
export type SkillGroup = [title: string, items: string[], note?: string];

export function AboutTool({ steps, skills }: { steps: [string, string][]; skills: SkillGroup[] }) {
  return (
    <section className="s-about" aria-label="About This Tool">
      <div>
        <h2>How It Works</h2>
        <ol className="s-steps">
          {steps.map(([title, text]) => <li key={title}><span><b>{title}.</b> {text}</span></li>)}
        </ol>
      </div>
      <div>
        <h2>Skills and Tools</h2>
        <div className="s-groups">
          {skills.map(([title, items, note]) => (
            <div className="s-group" key={title}>
              <h3>{title}</h3>
              {note && <p>{note}</p>}
              <ul className="s-tags">{items.map((item) => <li key={item}>{item}</li>)}</ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AppFooter({ note, code }: { note: string; code: string }) {
  return (
    <footer className="s-wrap">
      <div className="s-foot" style={{ borderTop: "1px solid var(--s-edge)" }}>
        <span>{note}</span>
        <nav aria-label="Derrick Nguyen">
          <a href={SITE} {...out}>More by Derrick Nguyen</a>
          <a href={code} {...out}>View Code</a>
          <a href={LINKEDIN} {...out}>LinkedIn</a>
        </nav>
      </div>
    </footer>
  );
}
