import { LogoMark, Wordmark } from "./logo";

/**
 * The opening: the mark reveals itself on black, then the screen lifts away.
 * It is pure CSS, so it also plays without JavaScript, and it never blocks a tap
 * (pointer events pass through). A small inline script in the root layout marks the
 * session once it has played, so it is shown once per visit, not on every page.
 */
export function Splash({ pro }: { pro?: boolean }) {
  return (
    <div className="bu-splash" aria-hidden>
      <div className="bu-splash-glow" />
      <LogoMark size={104} animated />
      <Wordmark pro={pro} className="bu-splash-word mt-6 text-[34px]" />
    </div>
  );
}

/** Runs before first paint: skips the splash when it has already played in this tab. */
export const SPLASH_SCRIPT = `try{if(sessionStorage.getItem("bu.splash")){document.documentElement.dataset.splash="seen"}else{sessionStorage.setItem("bu.splash","1")}}catch(e){}`;
