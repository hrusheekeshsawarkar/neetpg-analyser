import { DISCLAIMER } from "@/lib/types";

export default function PrivacyPage() {
  return (
    <div className="grid max-w-[65ch] gap-4">
      <h1>Privacy</h1>
      <p>
        If you sign in with Google, we store your account id, email, and display name in
        Supabase Auth / <code>profiles</code> so we can gate pack downloads, similar-question
        search, and watchlists, and measure product usage (downloads, explore events).
      </p>
      <p>
        When you use the study assistant, your messages and the question you are on go to an AI
        provider through OpenRouter to write the answer. We keep a daily count of your requests, not
        the conversation. Typed searches are sent to OpenRouter too, and saved in your search history.
      </p>
      <p>
        We do not sell personal data. Usage events are for product validation only.
      </p>
      <p className="text-sm text-muted">{DISCLAIMER}</p>
    </div>
  );
}
