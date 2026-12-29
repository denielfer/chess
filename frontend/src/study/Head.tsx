import { Icon } from "../shared/Icon";

/** The way back and the name of what is open. In a small window only the arrow of the button is left. */
export const Head = ({ back, title, onBack }: { back: string; title: string; onBack: () => void }) => (
  <header className="sy-head">
    <button className="with-icon" aria-label={back} title={back} onClick={onBack}><Icon name="previous" /><span>{back}</span></button>
    <h2>{title}</h2>
  </header>
);
