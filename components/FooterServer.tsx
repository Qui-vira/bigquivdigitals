import { getSocialLinks, getSetting } from "@/lib/queries";
import { FooterClient } from "./FooterClient";

export async function FooterServer() {
  // The footer is on every page, so a failed read must never take the page down.
  const setting = (key: string, fallback = "") => getSetting(key).catch(() => fallback);
  const [socialLinks, email, telegramHandle, telegramUrl, calendlyUrl] = await Promise.all([
    getSocialLinks().catch(() => []),
    setting("email", "contact@bigquivdigitals.com"),
    setting("telegram_handle", "@Quivira_Ophir"),
    setting("telegram_url", "https://t.me/Quivira_Ophir"),
    setting("calendly_url", "https://calendly.com/_quivira/one-on-one-meeting"),
  ]);

  return (
    <FooterClient
      socialLinks={socialLinks}
      email={email}
      telegramHandle={telegramHandle}
      telegramUrl={telegramUrl}
      calendlyUrl={calendlyUrl}
    />
  );
}
