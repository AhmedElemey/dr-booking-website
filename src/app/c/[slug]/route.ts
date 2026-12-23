import { getClinic } from "@/lib/api/server";
import { shortLinkResponse } from "@/lib/short-links";

/**
 * A clinic's printed link, `/c/{slug}`: what the QR on the clinic's wall carries. The backend answers the same
 * short link on its own host; this route is what makes the printed URL work on the website's domain, and it lands
 * on the clinic's page in the visitor's language.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  return shortLinkResponse("clinic", slug, request, getClinic);
}
