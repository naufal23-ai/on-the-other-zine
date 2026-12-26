import { CONTACT_EMAIL } from "@/lib/site";

/** Alamat pengelola dari NEXT_PUBLIC_CONTACT_EMAIL. Tanpa itu, dikatakan apa adanya. */
export function KontakPengelola() {
  return CONTACT_EMAIL ? (
    <>
      Tulis ke{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
        {CONTACT_EMAIL}
      </a>
      .
    </>
  ) : (
    <>Alamat email pengelola belum dipasang di situs ini.</>
  );
}
