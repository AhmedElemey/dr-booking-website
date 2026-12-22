import { getDoctor } from "@/lib/api/server";
import { shortLinkResponse } from "@/lib/short-links";

/**
 * A doctor's printed link, `/d/{slug}`: the doctor's page in the visitor's language, the same page the backend's
 * `/d/{slug}` answers 302 to. A doctor who has been deleted is a 404, not a redirect home.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  return shortLinkResponse("doctor", slug, request, getDoctor);
}
