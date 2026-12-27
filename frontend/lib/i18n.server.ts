// Server-only: the visitor's language from the `lang` cookie
import { cookies } from "next/headers";
import { LANG_COOKIE, isLang, translate, type Lang } from "./i18n";

export async function getLang(): Promise<Lang> {
    const value = (await cookies()).get(LANG_COOKIE)?.value;
    return isLang(value) ? value : "en";
}

export async function getT() {
    const lang = await getLang();
    return (text: string) => translate(lang, text);
}
