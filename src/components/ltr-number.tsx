import type { ReactNode } from "react";

/**
 * A number laid out left-to-right inside Arabic text.
 *
 * In an Arabic paragraph the "+" of "+20 100 000 8800" is laid out at the end of the run, so the number read
 * "0088 000 100 20+" (QA item 5). `<bdi dir="ltr">` is the HTML answer: the browser keeps the whole number in one
 * left-to-right run, whatever surrounds it. It is also what survives a translation interpolation, where the invisible
 * isolate characters did not.
 */
export function LtrNumber({ children }: { children: ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}

/**
 * The same element as a next-intl rich-text tag, for a number that sits inside a translated sentence:
 * `t.rich("codeSentTo", { phone, bdi: ltrTag })` with `<bdi>{phone}</bdi>` in the message.
 */
export function ltrTag(chunks: ReactNode) {
  return <bdi dir="ltr">{chunks}</bdi>;
}
