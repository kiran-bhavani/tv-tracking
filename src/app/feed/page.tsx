import { redirect } from 'next/navigation';

/**
 * Legacy /feed route — consolidated into /community?tab=activity.
 */
export default function FeedRedirectPage() {
  redirect('/community?tab=activity');
}
