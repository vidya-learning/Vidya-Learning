export type Language = 'en' | 'te' | 'hi';
const messages = {
  en: { retry: 'Retry', offline: "You're offline · Showing saved data", loading: 'Loading…' },
  te: { retry: 'మళ్లీ ప్రయత్నించండి', offline: 'ఆఫ్‌లైన్‌లో ఉన్నారు · సేవ్ చేసిన డేటా చూపుతోంది', loading: 'లోడ్ అవుతోంది…' },
  hi: { retry: 'पुनः प्रयास करें', offline: 'आप ऑफ़लाइन हैं · सहेजा गया डेटा दिखाया जा रहा है', loading: 'लोड हो रहा है…' },
} as const;
export function translate(language: Language, key: keyof typeof messages.en): string {
  return messages[language][key];
}
export const supportedLanguages: Language[] = ['en', 'te', 'hi'];
