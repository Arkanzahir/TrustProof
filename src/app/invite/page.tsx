import type { Metadata } from "next";
import { InviteAccept } from "./accept";

export const metadata: Metadata = { referrer: "no-referrer" };

export default function InvitePage() {
  return <InviteAccept/>;
}
